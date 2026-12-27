"""Bộ chạy VieNeu Rust và trọng số riêng, không thay cache của các engine khác."""
from __future__ import annotations

from functools import lru_cache
import hashlib
import os
import platform
import shutil
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

from apps import model_catalog as mc, rust_manifest as manifest
from apps.runtime_paths import app_root, _is_writable, https_context

ARCHIVE = f"https://github.com/vuisme/VieNeu-TTS-Rust/releases/download/{manifest.VERSION}/vieneu-windows-x86_64.zip"
ARCHIVE_BYTES = 13_517_678
FOLDERS = {
    mc.V3_REPO: "vieneu-tts-v3-turbo",
    mc.NANO_REPO: "vieneu-tts-v3-nano",
    mc.CODEC_REPO_TORCH: "moss-audio-tokenizer-nano",
}


def supported():
    return sys.platform == "win32" and platform.machine().lower() in ("amd64", "x86_64")


@lru_cache(maxsize=1)
def home():
    parent = app_root() / "addons"
    if not _is_writable(parent):
        parent = Path(os.getenv("LOCALAPPDATA") or Path.home()) / "CitVoiceStudio" / "addons"
    return parent / "vieneu-rust" / manifest.VERSION


def files(spec):
    root = home() / "models"
    for src in spec.sources:
        for name in src.allow_patterns:
            size, digest = manifest.FILES[src.repo][name]
            yield root / FOLDERS[src.repo] / name, src, name, size, digest


def matches(path, digest):
    if not path.is_file():
        return False
    hasher = hashlib.sha256()
    with path.open("rb") as f:
        while block := f.read(1024**2):
            hasher.update(block)
    return hasher.hexdigest() == digest


def runtime_ok(root):
    return all(matches(root / p, sha) for p, sha in manifest.RUNTIME.items())


@lru_cache(maxsize=32)
def _checked(path, digest, size, mtime_ns):
    # Settings làm mới định kỳ. Chỉ đọc lại tệp khi kích thước hoặc mtime đổi.
    return matches(path, digest)


def _valid_runtime_file(path, digest):
    info = path.stat()
    return _checked(path, digest, info.st_size, info.st_mtime_ns)


def ready(spec):
    root = home()
    try:
        return (supported() and all(_valid_runtime_file(root / p, sha) for p, sha in manifest.RUNTIME.items())
                and (root / "models/sea_g2p.bin").is_file()
                and (spec.id != mc.RUST_NANO or (root / "assets/voices_v3_nano.json").is_file())
                and all(path.stat().st_size == size for path, _, _, size, _ in files(spec)))
    except OSError:
        return False


def _transfer(url, dest, size, digest, tick, local=None):
    """Dùng file .part và chỉ công bố dữ liệu sau khi kiểm tra SHA-256."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.is_file() and dest.stat().st_size == size and matches(dest, digest):
        tick(size)
        return
    partial = dest.with_suffix(dest.suffix + ".part")
    if local and matches(local, digest):
        shutil.copyfile(local, partial)
        tick(size)
    else:
        start = partial.stat().st_size if partial.is_file() else 0
        if start >= size:
            start = 0
        request = urllib.request.Request(url, headers={"Range": f"bytes={start}-"} if start else {})
        with urllib.request.urlopen(request, timeout=60, context=https_context()) as response:
            if response.status != 206:
                start = 0
            tick(start)
            with partial.open("ab" if start else "wb") as f:
                while chunk := response.read(512 * 1024):
                    if f.tell() + len(chunk) > size:
                        raise ValueError(f"Sai kích thước tệp {dest.name}")
                    f.write(chunk)
                    tick(f.tell())
    if partial.stat().st_size != size or not matches(partial, digest):
        partial.unlink(missing_ok=True)
        raise ValueError(f"Tệp {dest.name} bị thiếu hoặc sai mã SHA-256. Hãy tải lại.")
    partial.replace(dest)


def install(spec, progress):
    if not supported():
        raise RuntimeError("VieNeu Rust cần Windows x64.")
    import sea_g2p
    from huggingface_hub import try_to_load_from_cache
    from vieneu import __file__ as vieneu_file

    root = home()
    root.mkdir(parents=True, exist_ok=True)
    need_runtime = not runtime_ok(root)
    total = spec.approx_bytes + (ARCHIVE_BYTES if need_runtime else 0)
    done = 0
    required = sum(size for path, _, _, size, _ in files(spec) if not path.is_file())
    if shutil.disk_usage(root).free < required + 160 * 1024**2:
        raise RuntimeError("Không đủ dung lượng để cài VieNeu Rust.")
    if need_runtime:
        archive = root / "runtime.zip"
        _transfer(ARCHIVE, archive, ARCHIVE_BYTES, manifest.ARCHIVE_SHA256,
                  lambda n: progress(n, total, "VieNeu-TTS-Rust " + manifest.VERSION))
        with tempfile.TemporaryDirectory(dir=root) as temp, zipfile.ZipFile(archive) as z:
            for member in z.infolist():
                name = member.filename.replace("\\", "/")
                if name not in manifest.RUNTIME:
                    continue
                target = Path(temp) / name
                target.parent.mkdir(parents=True, exist_ok=True)
                with z.open(member) as src, target.open("wb") as out:
                    shutil.copyfileobj(src, out)
            if not runtime_ok(Path(temp)):
                raise RuntimeError("Gói VieNeu Rust không đúng phiên bản.")
            for name, sha in manifest.RUNTIME.items():
                dest = root / name
                if not matches(dest, sha):
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    (Path(temp) / name).replace(dest)
        archive.unlink(missing_ok=True)
        done += ARCHIVE_BYTES

    assets = [(Path(sea_g2p.__file__).parent / "sea_g2p.bin", root / "models/sea_g2p.bin")]
    if spec.id == mc.RUST_NANO:
        assets.append((Path(vieneu_file).parent / "assets/voices_v3_nano.json", root / "assets/voices_v3_nano.json"))
    for source, target in assets:
        if not target.is_file() or target.stat().st_size != source.stat().st_size:
            target.parent.mkdir(parents=True, exist_ok=True)
            tmp = target.with_suffix(".tmp")
            shutil.copyfile(source, tmp)
            tmp.replace(target)
    for dest, src, name, size, digest in files(spec):
        progress(done, total, name)
        cached = try_to_load_from_cache(src.repo, name, revision=src.revision)
        _transfer(f"https://huggingface.co/{src.repo}/resolve/{src.revision}/{name}",
                  dest, size, digest, lambda n: progress(done + n, total, name),
                  Path(cached) if isinstance(cached, str) else None)
        done += size


def uninstall(spec):
    """Chỉ xoá trọng số riêng. Giữ engine, giọng và tệp dùng chung với bản khác."""
    keep = {p for mid in mc.RUST_VARIANTS if mid != spec.id and ready(mc.get(mid))
            for p, *_ in files(mc.get(mid))}
    root = home().resolve()
    for path, *_ in files(spec):
        if not path.resolve().is_relative_to(root):
            raise ValueError("Đường dẫn mô hình Rust không hợp lệ.")
        if path not in keep:
            path.unlink(missing_ok=True)
            path.with_suffix(path.suffix + ".part").unlink(missing_ok=True)
