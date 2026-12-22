# Changelog

All notable changes to DSH Ukrainian Voice are documented in this file.

## [0.1.0] — 2026-12-22

First public source preview.

### Added

- DSH Host plugin `@local/dsh-whisper-uk` registering the local `whisper-uk-local` provider for the official Voice input bundle.
- Local faster-whisper/CTranslate2 worker for Whisper large-v3-turbo, with CUDA 12 `float16` inference on the test GPU and `int8` CPU fallback on model-load failure.
- Lazy model loading in a long-lived Python worker, idle shutdown after 10 minutes, cancellation of pending work, temporary-WAV cleanup.
- Reproducible setup: pinned Python requirements, model download script, synthetic Ukrainian test-audio generator, engine/worker/provider/cancellation checks.
- Original plugin icon and `en` / `uk` / `ru` metadata for the plugin entry.
- Bundled unmodified `dsh-locale-pack` 0.11.1 under its own MIT license for Ukrainian interface localization.
- English and Ukrainian README files, NOTICE, THIRD_PARTY_NOTICES, machine-readable `product.json`, and the third-party runtime license collection.

### Verified

- Synthetic Ukrainian phrases: digits, names and a longer weather sentence transcribed with high accuracy; a few punctuation/word-level errors remain.
- Live DSH Host `speechToText.transcribe()` call returned the expected transcript; warm short phrases took roughly 0.25–0.7 s on RTX 2080.
- Manual live microphone dictation with numbers and Ukrainian names succeeded.

### Known limitations

- Tested only on Windows 11 x64 with DSH Desktop 0.3.0-rc.4, Python 3.12 (bundled with DSH), Intel Core i7-9700K, 32 GB RAM and NVIDIA RTX 2080 8 GB.
- DSH plugin APIs are experimental and may change.
- The bundled locale pack is a machine translation prepared for DSH 0.3.0-rc.3; newer DSH strings may fall back to English, and the native Electron menu is not localized.
- This is a source preview, not a one-click installer. The model and Python environment are downloaded during setup.
