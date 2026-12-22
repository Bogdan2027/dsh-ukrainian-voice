# Verification notes

These checks were run on 2026-12-22 on the development machine. They are self-reported evidence, not a third-party audit.

## Environment

- Microsoft Windows 11 Pro x64
- DeepSeek Harness Desktop 0.3.0-rc.4 (`@deepseek-ai/dsh-client-locale` and the voice input bundle of the same version)
- Intel Core i7-9700K (8 threads), 32 GB RAM, NVIDIA GeForce RTX 2080 8 GB
- Python 3.12.14 (DSH bundled runtime) in a plugin-local venv
- faster-whisper 1.2.1, ctranslate2 4.9.4, PyAV 16.1.0, onnxruntime 1.32.0
- Model `mobiuslabsgmbh/faster-whisper-large-v3-turbo` (≈1.55 GB) from Hugging Face, local copy

## Synthetic speech

Test sentences were synthesized with `edge-tts` 7.4.2 using Ukrainian voices `uk-UA-OstapNeural` and `uk-UA-PolinaNeural`. Canonical WAV inputs were 16 kHz mono PCM16. Real-microphone acoustics and human speech variation are not represented.

Engine runs with `language=uk`, `beam_size=5`, VAD enabled, `condition_on_previous_text=False`, `temperature=0.0`:

| Sample | Duration | Device | First/next call | Text |
|---|---:|---|---|---|
| `ostap-phrase.wav` | 10.728 s | cuda/float16 | 2.82 s total cold including load | «Тестування розпізнавання мови Сьогодні гарна погода, і ми перевіряємо, наскільки точно локальна модель розуміє українську мову.» (a period after «мови» is missing) |
| `polina-phrase.wav` | 9.36 s | cuda/float16 | 0.31 s warm | «Привіт. Це перевірка голосового видання українською. Будь ласка, запиши це речення без помилок.» («введення» was misrecognized as «видання») |
| `short-phrase.wav` | 4.104 s | cuda/float16 | 0.25 s warm | «Увімкни голосове введення українською мовою.» |
| `ostap-phrase.wav` | 10.728 s | cpu/int8 | 5.7 s warm; 9.5 s cold | same text as GPU above |
| `polina-phrase.wav` | 9.36 s | cpu/int8 | 5.4 s warm | same one-word error as GPU above |
| `short-phrase.wav` | 4.104 s | cpu/int8 | 5.1 s warm | exact |

Additional warm GPU calls for the long phrase were 0.33 s and 0.67 s across repeated runs.

## Live DSH Host invocation

A temporary development-only bundle inside the running DSH Host inspected `ctx.speechToText.snapshot()` and called `ctx.speechToText.resolve({ audio })` followed by `ctx.speechToText.transcribe(spec, signal)` on `ostap-phrase.wav`.

- providers: `sensevoice-local` (standby), `deepseek-asr` (ready), `whisper-uk-local` (ready);
- saved selection: explicit `whisper-uk-local`, language `uk`;
- resolved provider: `whisper-uk-local`, language `uk`, 343,340 audio bytes;
- outcome: `ok`, text as in the table above, `audioSeconds: 10.728`, `inferenceSeconds: 3.08`.

The temporary bundle and its output were removed after the check. The main plugin's own log recorded the same transcription: `10.7s in 3.1s language=uk`.

## Live microphone

The user performed manual dictation in DSH after the plugin and locale were installed. One submitted message contained the numbers 1, 2, 20, 48, 56, 99 and the names Львів, Богдан, Наталя, Київ, Україна; they appeared correctly in the message. Another long free-form dictation was coherent Ukrainian with no Russian word mixing. The plugin log recorded successful transcriptions from the live host (for example, 45.8 s audio in 1.2 s warm, 18.9 s in 0.7 s, 17.0 s in 0.6 s). Audio is not retained by the plugin.

## Cancellation and lifecycle

- Aborting 50 ms into a cold transcription rejected with `AbortError` after 52 ms, released the worker process, and a subsequent transcription succeeded using a fresh worker.
- After test processes exited or were disposed, no Python worker processes remained.
- After adding license files, the installed DSH plugin row was recomposed successfully (`application: applied`, no warnings).

## Localization

- The locale preference in the DSH desktop profile was changed from `ru` to `uk`.
- A screenshot after the switch showed Ukrainian sidebar and composer text, including «Новий сеанс», «Плагіни», «Завдання автоматизації», «Робочі області», «Ви увійшли в DeepSeek», «Використання комп’ютера 1», and the Ukrainian composer placeholder.
- Known untranslated strings in the upstream pack's `uk` dictionary included `common.edit` = `Edit` and `settings.models.editProvider` = `Edit {provider}` at the time of review. English fallback is expected for keys added after the pack's rc.3 baseline.

## What was not verified

- No testing on Linux, macOS, Windows ARM64, non-NVIDIA GPUs, other DSH versions, or other Python versions.
- No external security audit, no load testing with multiple simultaneous recordings, no long-duration accuracy benchmark, no human-reviewed corpus evaluation.
- No public GitHub publication or third-party endorsement at the time this source preview was assembled.
