"""Adapter VieNeu-TTS-Rust. Mỗi engine sở hữu một worker JSON Lines trên CPU."""
from __future__ import annotations

import base64
from contextlib import contextmanager
import json
import os
from pathlib import Path
import subprocess
import tempfile
import textwrap
import threading
from uuid import uuid4

import numpy as np
import soundfile as sf

from apps import model_catalog as mc, rust_installer, ui_prefs
from apps.gpu_installer import _external_dll_search

_FLAGS = getattr(subprocess, "CREATE_NO_WINDOW", 0)
_TIMEOUT = 180
# Chừa chỗ cho dấu câu. Không cắt từ, trừ chuỗi đơn lẻ dài hơn giới hạn.
_SPLIT = textwrap.TextWrapper(width=580, break_on_hyphens=False, replace_whitespace=False)


class RustTTS:
    def __init__(self, spec):
        self.home = rust_installer.home()
        if not rust_installer.ready(spec) or not rust_installer.runtime_ok(self.home):
            raise RuntimeError("Thiếu hoặc sai phiên bản VieNeu Rust. Hãy tải lại trong Cài đặt.")
        self.variant = mc.RUST_VARIANTS[spec.id]
        self.sample_rate = spec.sample_rate
        self.nano = self.variant == "nano"
        file = "voices_v3_nano.json" if self.nano else "voices_v3_turbo.json"
        voices = json.loads((self.home / "assets" / file).read_text(encoding="utf-8"))
        self._preset_voices = voices["presets"]
        self._default_voice = voices["default_voice"]
        self._lock = threading.Lock()
        self._proc = None
        self._idle = None
        self._closed = False

    def _command(self, action):
        return [str(self.home / "vieneu.exe"), action, "--home", str(self.home),
                "--model", self.variant, "--cpu"]

    def _spawn(self, cmd, stdin=subprocess.DEVNULL):
        if self._closed:
            raise RuntimeError("Mô hình Rust đã được thay đổi.")
        env = {k: v for k, v in os.environ.items()
               if not k.startswith("VIENEU_") and k != "ORT_DYLIB_PATH"}
        with _external_dll_search():
            return subprocess.Popen(cmd, cwd=self.home, env=env, creationflags=_FLAGS,
                                    stdin=stdin, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)

    def _worker(self, idle):
        if self._proc is None or self._proc.poll() is not None or idle != self._idle:
            self._stop()
            self._proc = self._spawn(
                self._command("worker") + ["--idle-timeout", str(idle)], stdin=subprocess.PIPE,
            )
            self._idle = idle
        return self._proc

    def _stop(self):
        proc, self._proc = self._proc, None
        if proc is not None:
            if proc.poll() is None:
                proc.kill()
            proc.wait()
            proc.stdin.close()
            proc.stdout.close()

    def close(self):
        # Không chặn event loop khi luồng WAV đang chờ gửi chunk tiếp theo.
        self._closed = True
        if self._lock.acquire(blocking=False):
            try:
                self._stop()
            finally:
                self._lock.release()

    @contextmanager
    def _session(self, *, blocking=True):
        if not self._lock.acquire(blocking=blocking):
            raise RuntimeError("VieNeu Rust đang đọc. Hãy thử lại khi đọc xong.")
        try:
            if self._closed:
                raise RuntimeError("Mô hình Rust đã được thay đổi.")
            yield
        finally:
            self._lock.release()
            if self._closed:
                self.close()

    def _events(self, request, idle):
        """Một yêu cầu tại một thời điểm. Bỏ worker nếu luồng bị ngắt giữa chừng."""
        proc = self._worker(idle)
        complete = False
        timer = threading.Timer(_TIMEOUT, proc.kill)
        timer.daemon = True
        timer.start()
        try:
            proc.stdin.write((json.dumps(request, ensure_ascii=False) + "\n").encode("utf-8"))
            proc.stdin.flush()
            for line in proc.stdout:
                event = json.loads(line)
                if event.get("event") == "error":
                    raise RuntimeError(f"VieNeu Rust: {event.get('message', 'Lỗi xử lý')}")
                if event.get("id") != request["id"]:
                    continue
                if event["event"] == "complete":
                    complete = True
                    return
                if event["event"] == "loaded" and event["sampleRate"] != self.sample_rate:
                    raise RuntimeError("Tần số lấy mẫu của VieNeu Rust không khớp.")
                yield event
            raise RuntimeError("VieNeu Rust đã dừng hoặc quá thời gian xử lý. Hãy thử lại.")
        finally:
            timer.cancel()
            if not complete or self._closed:
                self._stop()

    def list_preset_voices(self):
        return list(self._preset_voices)

    def _profile(self, name, directory, filename):
        """Chuyển giọng CIT sang hồ sơ Rust tạm, không nhận đường dẫn từ máy khách."""
        data = self._preset_voices[name]
        profile = {
            "format": 1, "name": name, "model": self.variant, "created_at": "",
            "speaker_emb": data["speaker_emb"], "codes": data.get("codes"),
            "nano_style": data.get("style") if self.nano else None,
            "raw_ref_emb": data.get("raw_ref_emb"),
        }
        path = directory / filename
        path.write_text(json.dumps(profile), encoding="utf-8")
        return str(path)

    def _generate(self, text, voice, seed, temperature, stream):
        voice = voice or self._default_voice
        if voice not in self._preset_voices:
            raise ValueError("Không có giọng này trong VieNeu Rust.")
        prefs = ui_prefs.load()
        options = {"temperature": temperature}
        if seed is not None:
            options["seed"] = int(seed) % (2**32)
        if not self.nano:
            options.update(prosody=prefs.get("rustProsody", "auto"),
                           emotion=prefs.get("rustEmotion", "neutral"),
                           emotionStrength=prefs.get("rustStrength", 1))
        for part in _SPLIT.wrap(text.strip()):
            with self._session(), tempfile.TemporaryDirectory(prefix="cit-rust-") as tmp:
                directory = Path(tmp)
                request = {"id": uuid4().hex, "directory": tmp, "scenes": [{"narration": part}],
                           "options": options.copy(), "stream": stream}
                if self._preset_voices[voice].get("is_custom"):
                    request["voiceProfile"] = self._profile(voice, directory, "voice.json")
                else:
                    request["voice"] = voice
                ref = prefs.get("rustEmotionRef")
                if not self.nano and ref in self._preset_voices:
                    request["options"]["emotionRef"] = self._profile(ref, directory, "emotion.json")
                    request["options"]["emotionRefWeight"] = prefs.get("rustRefWeight", "auto")
                streamed = False
                for event in self._events(request, prefs.get("rustIdle", 20)):
                    if stream and event["event"] == "audio":
                        pcm = base64.b64decode(event["pcm"], validate=True)
                        streamed = True
                        yield np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768.0
                if not streamed:
                    audio, rate = sf.read(directory / "scene-0.wav", dtype="float32")
                    if rate != self.sample_rate or audio.ndim != 1 or not audio.size:
                        raise RuntimeError("Dữ liệu âm thanh từ VieNeu Rust không hợp lệ.")
            if not streamed:
                yield audio

    def infer(self, text, voice=None, seed=None, temperature=0.8, **kwargs):
        parts = list(self._generate(text, voice, seed, temperature, False))
        return np.concatenate(parts) if parts else np.zeros(0, dtype=np.float32)

    def infer_stream(self, text, voice=None, seed=None, temperature=0.8, **kwargs):
        yield from self._generate(text, voice, seed, temperature, True)

    def load_extra_voices(self, path):
        if not path.is_file():
            return 0
        custom = json.loads(path.read_text(encoding="utf-8"))["presets"]
        count = 0
        for name, data in custom.items():
            if name not in self._preset_voices and data.get("speaker_emb"):
                self._preset_voices[name] = {**data, "is_custom": True}
                count += 1
        return count

    def _save_change(self, path, name, entry):
        # Đọc lại để không ghi mất giọng cũ trùng tên với một preset mới.
        path = Path(path)
        data = (json.loads(path.read_text(encoding="utf-8")) if path.is_file()
                else {"default_voice": self._default_voice, "presets": {}})
        if entry is None:
            data["presets"].pop(name)
        else:
            data["presets"][name] = entry
        path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=path.parent)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False)
            os.replace(tmp, path)
        finally:
            Path(tmp).unlink(missing_ok=True)

    def add_voice(self, name, ref_audio, *, denoise=True, save=False, save_path=None, authorization=None):
        with self._session(blocking=False), tempfile.TemporaryDirectory(prefix="cit-clone-") as tmp:
            if name in self._preset_voices:
                raise ValueError("Tên giọng đã tồn tại.")
            path = Path(tmp) / "profile.json"
            cmd = self._command("clone") + ["--ref", str(Path(ref_audio).resolve()), "--save-voice", str(path)]
            if not denoise:
                cmd.append("--no-denoise")
            self._stop()
            with self._spawn(cmd) as proc:
                try:
                    proc.communicate(timeout=_TIMEOUT)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.communicate()
                    raise RuntimeError("VieNeu Rust quá thời gian tạo giọng.") from None
            if proc.returncode or not path.exists():
                raise RuntimeError("VieNeu Rust không tạo được giọng. Hãy thử một đoạn mẫu rõ tiếng.")
            profile = json.loads(path.read_text(encoding="utf-8"))
            entry = {
                "is_custom": True, "authorization": authorization, "description": "Giọng nhân bản",
                "speaker_emb": profile["speaker_emb"], "raw_ref_emb": profile.get("raw_ref_emb"),
                "codes": profile.get("codes"), "style": profile.get("nano_style") if self.nano else "tu_nhien",
            }
            if save:
                self._save_change(save_path, name, entry)
            self._preset_voices[name] = entry
            return name

    def remove_voice(self, name, *, save=False, save_path=None):
        with self._session(blocking=False):
            if not self._preset_voices[name].get("is_custom"):
                raise ValueError("Không thể xoá giọng có sẵn.")
            if save:
                self._save_change(save_path, name, None)
            del self._preset_voices[name]
