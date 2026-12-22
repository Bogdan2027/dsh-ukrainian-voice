"""Long-lived local speech recognition worker for the DSH Whisper plugin.

Protocol: one JSON object per line on stdin/stdout. Logging goes to stderr only.
The model is loaded once per worker process and reused for every recording.

Requests:
  {"type": "transcribe", "id": 1, "file": "C:/.../recording.wav", "language": "uk"}
  {"type": "shutdown"}
Responses:
  {"type": "ready", "loadSeconds": 3.2, "device": "cpu", "computeType": "int8"}
  {"id": 1, "ok": true, "text": "...", "language": "uk",
   "languageProbability": 0.99, "duration": 9.4, "elapsedSeconds": 6.1}
  {"id": 1, "ok": false, "error": "..."}
"""
from __future__ import annotations

import argparse
import gc
import json
import os
import sys
import time
import traceback
from pathlib import Path
from typing import Any

LOG_PREFIX = "[whisper-uk-worker]"
_DLL_DIRECTORY_HANDLES: list[Any] = []


def log(message: str) -> None:
    print(f"{LOG_PREFIX} {message}", file=sys.stderr, flush=True)


def emit(payload: dict[str, Any]) -> None:
    # ASCII escaping keeps the protocol safe even if a host forgot to enable UTF-8.
    sys.stdout.write(json.dumps(payload, ensure_ascii=True) + "\n")
    sys.stdout.flush()


def configure_cuda_dll_directories() -> None:
    """Expose the pip-installed cuBLAS/cuDNN/nvrtc DLLs to CTranslate2 on Windows."""
    if os.name != "nt":
        return
    nvidia_dir = Path(sys.prefix) / "Lib" / "site-packages" / "nvidia"
    for package in ("cublas", "cudnn", "cuda_nvrtc"):
        binary_dir = nvidia_dir / package / "bin"
        if not binary_dir.is_dir():
            continue
        try:
            # Keep the handles alive for the lifetime of the worker.
            _DLL_DIRECTORY_HANDLES.append(os.add_dll_directory(str(binary_dir)))
        except Exception as error:
            log(f"could not register DLL directory {binary_dir}: {error}")
        os.environ["PATH"] = str(binary_dir) + os.pathsep + os.environ.get("PATH", "")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model-dir", required=True)
    parser.add_argument("--device", default="cpu")
    parser.add_argument("--compute-type", default="int8")
    parser.add_argument("--cpu-threads", type=int, default=8)
    parser.add_argument("--beam-size", type=int, default=5)
    parser.add_argument("--no-vad", action="store_true")
    parser.add_argument("--allow-cpu-fallback", action="store_true")
    return parser


def main() -> int:
    args = build_parser().parse_args()

    # Python on Windows defaults to the ANSI code page for pipes. Force UTF-8 so
    # Ukrainian requests (language codes are ASCII, but paths are not) survive.
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass

    if not os.path.isdir(args.model_dir):
        emit({"type": "fatal", "error": f"Model directory not found: {args.model_dir}"})
        return 2

    configure_cuda_dll_directories()
    try:
        from faster_whisper import WhisperModel
    except Exception as error:
        log(traceback.format_exc())
        emit({"type": "fatal", "error": f"Cannot import faster-whisper: {type(error).__name__}: {error}"})
        return 2

    started = time.perf_counter()
    actual_device, actual_compute_type = args.device, args.compute_type
    try:
        model = WhisperModel(
            args.model_dir,
            device=args.device,
            compute_type=args.compute_type,
            cpu_threads=args.cpu_threads,
            local_files_only=True,
        )
    except Exception as error:
        log(traceback.format_exc())
        if args.device != "cpu" and args.allow_cpu_fallback:
            log(f"{args.device}/{args.compute_type} load failed; falling back to cpu/int8: {error}")
            started = time.perf_counter()
            actual_device, actual_compute_type = "cpu", "int8"
            try:
                model = WhisperModel(
                    args.model_dir,
                    device="cpu",
                    compute_type="int8",
                    cpu_threads=args.cpu_threads,
                    local_files_only=True,
                )
            except Exception as fallback_error:
                log(traceback.format_exc())
                emit({"type": "fatal", "error": f"Cannot load Whisper model (GPU and CPU fallback failed): {type(fallback_error).__name__}: {fallback_error}"})
                return 2
        else:
            emit({"type": "fatal", "error": f"Cannot load Whisper model: {type(error).__name__}: {error}"})
            return 2
    load_seconds = time.perf_counter() - started
    log(f"model ready in {load_seconds:.2f}s device={actual_device} compute={actual_compute_type}")
    emit({"type": "ready", "loadSeconds": round(load_seconds, 3), "device": actual_device, "computeType": actual_compute_type})

    for raw_line in sys.stdin:
        raw_line = raw_line.strip()
        if not raw_line:
            continue
        try:
            request = json.loads(raw_line)
        except Exception as error:
            log(f"ignored malformed request: {error}")
            continue

        kind = request.get("type", "transcribe")
        if kind == "shutdown":
            break
        if kind == "ping":
            emit({"type": "pong"})
            continue

        request_id = request.get("id")
        if not isinstance(request.get("file"), str):
            emit({"id": request_id, "ok": False, "error": "Request has no input file"})
            continue

        language = request.get("language") or "auto"
        if not isinstance(language, str):
            language = "auto"
        language = language.lower()
        whisper_language = None if language in ("auto", "") else language

        started = time.perf_counter()
        try:
            segments, info = model.transcribe(
                request["file"],
                language=whisper_language,
                beam_size=args.beam_size,
                vad_filter=not args.no_vad,
                condition_on_previous_text=False,
                temperature=0.0,
            )
            text = "".join(segment.text for segment in segments).strip()
            # Drop the leading space Whisper often attaches to the first segment
            # and collapse any accidental runs of whitespace between segments.
            text = " ".join(text.split())
            result: dict[str, Any] = {
                "id": request_id,
                "ok": True,
                "text": text,
                "language": info.language,
                "languageProbability": round(float(info.language_probability), 4),
                "duration": round(float(info.duration), 3),
                "elapsedSeconds": round(time.perf_counter() - started, 3),
            }
            emit(result)
            log(
                f"transcribed {result['duration']:.1f}s in {result['elapsedSeconds']:.1f}s "
                f"(language={result['language']} p={result['languageProbability']:.2f}, chars={len(text)})"
            )
        except Exception as error:
            log(traceback.format_exc())
            emit({"id": request_id, "ok": False, "error": f"{type(error).__name__}: {error}"})
            # Reclaim memory only after an unexpected failure; normal requests
            # keep the loaded model for the next recording.
            gc.collect()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
