"""Quick local benchmark for faster-whisper on the generated samples.

Usage: python scripts/probe_whisper.py MODEL_DIR COMPUTE_TYPE AUDIO...
Set WHISPER_DEVICE=cuda to try GPU inference (default: cpu).
"""
import os
import sys
import time

from faster_whisper import WhisperModel


def main() -> None:
    model_dir, compute_type = sys.argv[1], sys.argv[2]
    files = sys.argv[3:]
    device = os.environ.get("WHISPER_DEVICE", "cpu")
    print("ctranslate2 cuda devices:", end=" ", flush=True)
    try:
        import ctranslate2

        print(ctranslate2.get_cuda_device_count())
    except Exception as error:  # pragma: no cover - diagnostics only
        print("error", repr(error))
    started = time.perf_counter()
    model = WhisperModel(model_dir, device=device, compute_type=compute_type, cpu_threads=8)
    print(f"load {device}/{compute_type}: {time.perf_counter() - started:.2f}s", flush=True)
    for file in files:
        started = time.perf_counter()
        segments, info = model.transcribe(
            file,
            language="uk",
            beam_size=5,
            vad_filter=True,
            condition_on_previous_text=False,
            temperature=0.0,
        )
        text = "".join(segment.text for segment in segments).strip()
        print(f"--- {file}\nlang={info.language} p={info.language_probability:.3f} audio={info.duration:.2f}s elapsed={time.perf_counter() - started:.2f}s\n{text}", flush=True)


if __name__ == "__main__":
    main()
