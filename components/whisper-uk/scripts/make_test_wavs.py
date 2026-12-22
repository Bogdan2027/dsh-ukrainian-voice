"""Generate Ukrainian synthetic speech and canonical WAV test inputs (dev only).

Requires edge-tts in the plugin venv (test-only). Output goes to data/tests.
Usage: python scripts/make_test_wavs.py [--keep-mp3]
"""
from __future__ import annotations

import asyncio
import os
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "tests"

SAMPLES = [
    ("ostap-phrase", "uk-UA-OstapNeural", "Тестування розпізнавання мови. Сьогодні гарна погода, і ми перевіряємо, наскільки точно локальна модель розуміє українську мову."),
    ("polina-phrase", "uk-UA-PolinaNeural", "Привіт! Це перевірка голосового введення українською. Будь ласка, запиши це речення без помилок."),
    ("short-phrase", "uk-UA-OstapNeural", "Увімкни голосове введення українською мовою."),
]


async def synthesize(name: str, voice: str, text: str) -> Path:
    import edge_tts

    mp3 = OUT / f"{name}.mp3"
    if not mp3.exists():
        await edge_tts.Communicate(text, voice, rate="-5%").save(str(mp3))
    return mp3


def mp3_to_canonical_wav(mp3: Path) -> Path:
    """Decode any input to 16 kHz mono signed 16-bit PCM WAV, as DSH requires."""
    import av

    wav = mp3.with_suffix(".wav")
    with av.open(str(mp3)) as container:
        stream = container.streams.audio[0]
        resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
        frames = []
        for frame in container.decode(stream):
            frames.extend(resampler.resample(frame))
        frames.extend(resampler.resample(None))
    pcm = b"".join(bytes(frame.planes[0])[: frame.samples * 2] for frame in frames)
    with wave.open(str(wav), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(16000)
        out.writeframes(pcm)
    return wav


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, voice, text in SAMPLES:
        mp3 = await synthesize(name, voice, text)
        wav = mp3_to_canonical_wav(mp3)
        print(f"{name}: {wav} ({wav.stat().st_size} bytes)")


if __name__ == "__main__":
    asyncio.run(main())
