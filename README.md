# DSH Ukrainian Voice

**Local Ukrainian speech input and Ukrainian interface for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness).**

English | [Українська](README.uk.md)

An independent, community-made open-source add-on. It is **not** an official DeepSeek product, is not affiliated with DeepSeek, and is not endorsed by the DeepSeek Harness team.

**Status:** v0.1.0 source preview, tested on Windows 11 x64 with DSH Desktop 0.3.0-rc.4, Intel Core i7-9700K, 32 GB RAM and an NVIDIA GeForce RTX 2080 8 GB. DSH is in developer preview and its plugin APIs can change.

## What it does

1. **Local Ukrainian voice input.** Adds a `whisper-uk-local` speech recognizer to the official DSH **Voice input** bundle. It runs the multilingual `large-v3-turbo` Whisper model locally through faster-whisper and CTranslate2. Audio is processed on the local computer and is not sent to DeepSeek or any other cloud service.
2. **Ukrainian interface.** Includes the unmodified community package `dsh-locale-pack` 0.11.1, which registers Ukrainian (and 22 other languages) for the DSH web/desktop interface. No external network calls are made by the locale pack at runtime.

The result: in DSH you can click the composer microphone, speak Ukrainian, press **Stop**, and get editable Ukrainian text in the draft. Menus, buttons, settings, and the composer show in Ukrainian after switching the language.

## Highlights

- Works with the existing official microphone button, recording toolbar, Stop/Cancel and draft workflow. No new composer UI is injected.
- Runs on the GPU with CUDA 12 libraries: `cuda`/`float16`, about 0.25–0.7 s for short warm phrases on the test machine.
- Has a CPU fallback (`cpu`/`int8`) if the GPU model cannot be loaded; about 5–6 s per short phrase in local tests.
- Loads the model once in a long-lived Python worker, reuses it across recordings, and releases the worker after 10 minutes idle.
- Cancelling a recording aborts a pending request, terminates the Python worker, and cleans up the temporary WAV. The next attempt starts a fresh worker.
- Writes temporary recordings and diagnostics only to the OS temp folder (`%TEMP%\dsh-whisper-uk\`); recording files are removed after each attempt.
- Includes English, Ukrainian, and Russian metadata for the plugin entry, an original icon, reproducible setup scripts, and third-party license notices.

## Verification

All tests below were run on the machine described above. The synthetic voice samples were generated with `edge-tts` (female and male Ukrainian voices); they are not recordings of a human speaker. Whisper used `language=uk`, beam size 5, and voice activity detection.

| Synthetic phrase | Audio length | GPU `cuda`/`float16` | CPU `cpu`/`int8` | Recognized text
|---|---:|---:|---:|---|
| Weather / long mixed phrase (`ostap-phrase.wav`) | 10.73 s | 2.82 s first call including model load | 5.7 s warm; 9.5 s first call incl. load | nearly verbatim; a period after one clause was omitted |
| Greeting / voice-input phrase (`polina-phrase.wav`) | 9.36 s | 0.31 s warm | 5.4 s | one word error: «введення» → «видання» |
| Short command (`short-phrase.wav`) | 4.10 s | 0.25 s warm | 5.1 s | exact |

- **Live DSH Host check:** `speechToText.transcribe()` inside the running DSH host returned the expected transcript for the 10.7 s synthetic WAV. The first call took about 3.1 s including model load. The provider list showed `sensevoice-local`, `deepseek-asr`, and `whisper-uk-local`; the saved selection was explicit `whisper-uk-local` with language `uk`.
- **Live microphone check:** a manual dictation session in DSH contained six Ukrainian numbers (`1, 2, 20, 48, 56, 99`) and several Ukrainian place and person names; all of them were rendered correctly in the resulting message. Raw recordings were not retained.
- **Cancellation check:** aborting during model load rejected with `AbortError` in about 50 ms, stopped the Python process, and a following recording succeeded with a fresh worker.

Quality is good but not perfect: Whisper occasionally skips punctuation or confuses phonetically similar words. These results are self-reported on one hardware/software configuration and are not a guarantee for other voices, microphones, or languages.

## Requirements

- Windows x64 (tested) with DeepSeek Harness Desktop **0.3.0-rc.4** installed. Other platforms and DSH versions are untested.
- The official **Voice input** bundle enabled in DSH.
- The Python 3.12 runtime bundled with DSH, used by the setup script to create the plugin's virtual environment.
- Internet access **during setup only**, to reach PyPI and Hugging Face. Recognition itself needs no network connection.
- Disk space: model weights ≈ 1.55 GB; Python environment with CUDA 12 libraries ≈ 2.3 GB. An NVIDIA GPU is optional thanks to the CPU fallback.

The source archive does **not** ship the Python environment, CUDA libraries, model weights, or test audio. They are downloaded/created by the setup script.

## Installation from the source archive

1. Extract the archive into a permanent folder, for example `C:\DSH-Ukrainian-Voice\`.
2. From PowerShell, prepare the engine:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\components\whisper-uk\scripts\setup-engine.ps1
   ```

   The script creates `components\whisper-uk\runtime\venv`, installs `runtime\requirements.txt` with pip, and downloads `mobiuslabsgmbh/faster-whisper-large-v3-turbo` into `components\whisper-uk\data\models\whisper-large-v3-turbo`.

3. Add **both** of these folders as local DSH plugins: `components\whisper-uk` and `components\dsh-locale-pack`. Use the DSH plugin manager ("Add plugin" / local directory), or with the DSH CLI:

   ```powershell
   dsh plugin --profile desktop add link:<absolute-path-to-folder>
   ```

4. Keep the official Voice input bundle enabled. In its settings choose the recognizer **Whisper Ukrainian (local)** and language **Ukrainian**. On a normal DSH start the plugin selects them automatically; immediately after a hot install you might need to pick them in the settings.
5. Open **Settings → General → Language** and choose **Українська**. If you edit the profile patch manually, set `preference: uk` for the `locale` entry.

To dictate: click the microphone icon in the composer, allow microphone access, speak, and press **Stop**. The recognized text is inserted into the draft for review; it is not sent automatically. Pressing Cancel or Escape discards the recording. The word "stop" is not a voice command.

For details, settings, and troubleshooting see the [whisper-uk component README](components/whisper-uk/README.md) and the [locale pack README](components/dsh-locale-pack/README.md). The Ukrainian version of this file is [README.uk.md](README.uk.md).

## How it works

```text
DSH composer microphone
        │  official Voice input bundle records canonical 16 kHz mono WAV
        ▼
speechToText service (DSH)
        │  saved selection: whisper-uk-local / language uk
        ▼
components/whisper-uk/index.js  (DSH Host plugin)
        │  temp WAV, JSON-lines stdin/stdout
        ▼
runtime/worker.py  (long-lived Python process)
        │  faster-whisper → CTranslate2 → Whisper large-v3-turbo
        ▼
Transcript { text, audioSeconds, inferenceSeconds } → DSH draft
```

The UI strings come from `components/dsh-locale-pack`: its compiled client bundle registers a `uk` language definition and dictionaries for 90 namespaces through the public `ctx.locale` API. The Whisper plugin registers its provider through the public experimental `speechToText` service. No files inside the installed DeepSeek Harness application are modified.

## Privacy

- Recordings are processed by a local Python worker on the host machine. The Whisper plugin sends no audio or transcript to DeepSeek or any third-party service.
- The plugin temporarily stores the WAV passed by DSH in `%TEMP%\dsh-whisper-uk\recordings\` and deletes it after the attempt.
- `%TEMP%\dsh-whisper-uk\plugin.log` records timestamps, duration, processing time, language, and model path. It does not record audio or transcript text.
- `scripts/setup-engine.ps1` downloads packages from PyPI and the model from Hugging Face. `scripts/make_test_wavs.py` optionally uses Microsoft Edge's online TTS via the `edge-tts` package only to synthesize test sentences; it is not part of the runtime.

## Known limitations

- This is a v0.1.0 preview on a single tested configuration, not a polished cross-platform installer. The DSH plugin interface and the `speechToText` service are experimental; DSH itself warns about breaking changes in the developer preview.
- Recognition is near-real-time only after the model is loaded. The first recording after a DSH launch or after the idle timeout takes a few seconds while the model loads. Cold GPU start was roughly 2.8–3.4 s in tests.
- Whisper can omit punctuation, mishear similar-sounding words, or hallucinate on silence/noise. Always review the draft. GPU inference failure after load requires switching to CPU manually in `cordis.patch.yml`.
- The Ukrainian interface translation is machine-generated by the upstream locale pack, covers DSH 0.3.0-rc.3 keys, and is running here on rc.4. New strings can remain English; some wording may be awkward or untranslated. The native Electron menu (`Application`, `Edit`) is outside the locale system and stays English.
- The locale pack also registers languages other than Ukrainian; the UI shows the language you select.

## License and third-party notices

- Original DSH Ukrainian Voice code and documentation: **MIT**, Copyright (c) 2026 Bogdan Mykhailiv — see [LICENSE](LICENSE).
- `components/dsh-locale-pack/` is an unmodified third-party MIT work, Copyright (c) 2026 dsh-locale-pack contributors — its own [LICENSE](components/dsh-locale-pack/LICENSE) and the upstream project <https://github.com/sayho-pm/dsh-locale-pack> apply.
- The Whisper model is a separate work with its own license (MIT per its Hugging Face model card). Python packages have their own MIT/BSD/Apache/MPL licenses; NVIDIA CUDA packages are proprietary and are not covered by our MIT license.
- See [NOTICE.md](NOTICE.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), plus `third_party/runtime-packages.json` and `third_party/runtime-licenses/` for the full notices and license texts. DeepSeek Harness itself is not included and is distributed under its own MIT license.

This is not legal advice. Before commercial redistribution together with binary dependencies, review their licenses independently.

## Feedback and contributing

Issues and suggestions are welcome in this repository. For the Ukrainian interface itself, fixes to the translation are best sent to the upstream [dsh-locale-pack project](https://github.com/sayho-pm/dsh-locale-pack). For DSH-wide feedback, use the official [DeepSeek Harness Discussions](https://github.com/deepseek-ai/deepseek-harness/discussions). See [CONTRIBUTING.md](CONTRIBUTING.md).

This product is independent. DeepSeek, DeepSeek Harness, DSH, Whisper, NVIDIA, and other names are trademarks of their respective owners and are used only to describe compatibility.
