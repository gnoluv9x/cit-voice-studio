"""VieNeu Rust – offline tests, no installed runtime or network necessary."""
import base64
import hashlib
import io
import json
from pathlib import Path
from unittest.mock import Mock

import numpy as np
import pytest

from apps import model_catalog as mc, model_downloader as md
from apps import rust_installer as installer, ui_prefs
from apps.rust_engine import RustTTS


@pytest.fixture
def root(tmp_path, monkeypatch):
    monkeypatch.setattr(installer, "home", lambda: tmp_path)
    monkeypatch.setattr(ui_prefs, "settings_path", lambda: tmp_path / "prefs.json")
    return tmp_path


@pytest.mark.parametrize("mid", mc.RUST_VARIANTS)
def test_catalog_is_pinned_and_requires_windows(root, monkeypatch, mid):
    spec = mc.get(mid)
    items = list(installer.files(spec))
    assert sum(i[3] for i in items) == spec.approx_bytes > 0
    assert all(len(src.revision) == 40 and len(digest) == 64
               for _, src, _, _, digest in items)
    assert all(path.is_relative_to(root) for path, *_ in items)
    assert not mc.is_downloaded(spec)
    for supported in (True, False):
        monkeypatch.setattr(installer, "supported", lambda: supported)
        assert mc.compatible(spec, has_torch=False, has_cuda=False)[0] is supported


def test_download_checks_hash_and_resumes(root, monkeypatch):
    data = b"voice test"
    sha = hashlib.sha256(data).hexdigest()
    dst = root / "file.onnx"
    part = root / "file.onnx.part"
    part.write_bytes(data[:2])
    response = io.BytesIO(data[2:])
    response.status = 206
    request = Mock(return_value=response)
    monkeypatch.setattr(installer.urllib.request, "urlopen", request)
    monkeypatch.setattr(installer, "https_context", lambda: None)
    progress = []
    installer._transfer("https://example.test", dst, len(data), sha, progress.append)
    assert request.call_args.args[0].get_header("Range") == "bytes=2-"
    assert dst.read_bytes() == data and not part.exists()
    assert progress == [2, len(data)]
    response = io.BytesIO(b"X" * len(data))
    response.status = 200
    request.return_value = response
    with pytest.raises(ValueError, match="SHA-256"):
        installer._transfer("https://example.test", dst, len(data), "0" * 64, progress.append)
    assert dst.read_bytes() == data and not part.exists()


def test_remove_only_private_weights(root, monkeypatch):
    monkeypatch.setattr(installer, "ready", lambda spec: spec.id == mc.RUST_BASE)
    q8 = {p for p, *_ in installer.files(mc.get(mc.RUST_Q8))}
    base = {p for p, *_ in installer.files(mc.get(mc.RUST_BASE))}
    assert q8 & base and q8 - base
    for path in q8 | base | {root / "voices.json"}:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.touch()
    installer.uninstall(mc.get(mc.RUST_Q8))
    assert all(p.exists() for p in base)
    assert all(not p.exists() for p in q8 - base)
    assert (root / "voices.json").exists()


@pytest.mark.parametrize("cancel", [True, False])
def test_apply_only_after_success(monkeypatch, cancel):
    def install(spec, progress):
        if cancel:
            md._cancel.set()
        progress(15, 20, "vieneu.exe")

    monkeypatch.setattr(installer, "install", install)
    applied = []
    try:
        md._chay(mc.get(mc.RUST_Q8), True, applied.append)
        assert md.get_state()["state"] == ("cancelled" if cancel else "ready")
        assert applied == ([] if cancel else [mc.RUST_Q8])
    finally:
        md._cancel.clear()
        md._reset_state()


@pytest.fixture
def engine(root, monkeypatch):
    monkeypatch.setattr(installer, "ready", lambda _: True)
    monkeypatch.setattr(installer, "runtime_ok", lambda _: True)
    (root / "assets").mkdir()
    for model in ("turbo", "nano"):
        (root / "assets" / f"voices_v3_{model}.json").write_text(
            json.dumps({"presets": {"An": {"speaker_emb": [1]}}, "default_voice": "An"}))
    return RustTTS(mc.get(mc.RUST_Q8))


def test_prefs_and_voice_profiles(engine, root, monkeypatch):
    ui_prefs.update({"rustStrength": 9, "rustIdle": True, "rustEmotion": "file.wav"})
    assert ui_prefs.load() == {}
    ui_prefs.update({"rustStrength": 1.5, "rustEmotion": "vui", "rustProsody": "expressive",
                     "rustEmotionRef": "An", "rustRefWeight": .25, "rustIdle": 60})
    voice_file = root / "voices.json"
    custom = {"is_custom": True, "speaker_emb": [2], "authorization": {"version": 1}}
    engine._save_change(voice_file, "My voice", custom)
    assert engine.load_extra_voices(voice_file) == 1
    dirs = []

    def events(req, idle):
        assert idle == 60
        assert len(req["scenes"][0]["narration"]) <= 600
        assert req["options"]["seed"] == 11
        if "voiceProfile" in req:
            assert json.loads(Path(req["voiceProfile"]).read_text())["speaker_emb"] == [2]
            assert Path(req["options"]["emotionRef"]).is_file()
            assert req["options"]["emotionStrength"] == 1.5
            assert req["options"]["emotion"] == "vui"
        else:
            assert "emotion" not in req["options"] and "prosody" not in req["options"]
        dirs.append(Path(req["directory"]))
        yield {"event": "audio", "pcm": base64.b64encode(b"\x00\x40")}

    monkeypatch.setattr(engine, "_events", events)
    chunks = list(engine.infer_stream("xin chào " * 120, voice="My voice", seed=11))
    assert len(chunks) == 2 and all(x[0] == .5 for x in chunks)
    nano = RustTTS(mc.get(mc.RUST_NANO))
    monkeypatch.setattr(nano, "_events", events)
    assert len(list(nano.infer_stream("test", seed=11))) == 1
    assert not any(d.exists() for d in dirs)
    with pytest.raises(ValueError):
        engine.remove_voice("An")
    engine.remove_voice("My voice", save=True, save_path=voice_file)
    assert json.loads(voice_file.read_text())["presets"] == {}


def test_worker_disconnect_restarts_and_close_releases_stream(engine, monkeypatch):
    proc = Mock(stdin=io.BytesIO(), stdout=io.BytesIO(b'{"event":"unloaded"}\n'))
    proc.poll.return_value = None
    spawn = Mock(return_value=proc)
    monkeypatch.setattr(engine, "_spawn", spawn)
    with pytest.raises(RuntimeError, match="dừng"):
        list(engine._events({"id": "one"}, 20))
    proc.kill.assert_called_once()
    assert engine._proc is None
    second = Mock(stdin=io.BytesIO(), stdout=io.BytesIO(
        b'{"event":"audio","id":"two","pcm":"AIA="}\n{"event":"complete","id":"two"}\n'))
    second.poll.return_value = None
    spawn.return_value = second
    with engine._session():
        stream = engine._events({"id": "two"}, 20)
        assert next(stream)["event"] == "audio"
        engine.close()
        stream.close()
    assert engine._proc is None and spawn.call_count == 2
    second.kill.assert_called_once()
    with pytest.raises(RuntimeError):
        engine.infer("test")


def test_worker_outputs_wav_once(engine, monkeypatch):
    import soundfile as sf

    def events(req, idle):
        assert req["stream"] is False and req["voice"] == "An"
        sf.write(Path(req["directory"]) / "scene-0.wav", [.25, -.5], engine.sample_rate)
        return iter(())

    monkeypatch.setattr(engine, "_events", events)
    np.testing.assert_allclose(engine.infer("Xin chào."), [.25, -.5])
