# Contributing to DSH Ukrainian Voice

Thanks for considering a contribution!

## Where to report things

- **Bug in the Whisper plugin or packaging:** open an issue in this repository with your DSH version, Windows version, GPU/CPU, and the relevant lines from `%TEMP%\dsh-whisper-uk\plugin.log`. Please do not attach private recordings or transcripts.
- **Ukrainian wording in the interface:** the UI dictionaries live in the third-party [dsh-locale-pack](https://github.com/sayho-pm/dsh-locale-pack) project. Please send translation fixes there (to `locale/uk/`). Our bundled copy is intentionally unmodified upstream 0.11.1.
- **Whisper recognition quality:** useful reports include the phrase you said, the recognized text, whether the mic was close/far, and the measured duration/processing time. Do not post sensitive content.
- **DSH platform feedback or feature requests:** use the official [DeepSeek Harness Discussions](https://github.com/deepseek-ai/deepseek-harness/discussions).

## Pull requests

Small focused changes are welcome: documentation fixes, Windows setup-script robustness, tests that do not require a real microphone, and quality/performance improvements that keep audio local.

By contributing you agree that your original contribution is provided under the MIT license in [LICENSE](LICENSE). Do not copy code with an incompatible license. Do not add new third-party binaries or model weights without adding their license notices to `THIRD_PARTY_NOTICES.md` and `third_party/`.

## Development notes

- The plugin entry point is `components/whisper-uk/index.js`; the Python worker is `components/whisper-uk/runtime/worker.py`.
- To test without DSH, run the commands listed in `components/whisper-uk/README.md` using the bundled Python or its venv and any recent Node.js (the project was tested with Node 24).
- `dsh-locale-pack` must remain unmodified in this repository so its MIT license and upstream attribution stay intact.
- The project is independent of DeepSeek. Please do not imply official endorsement in issues, posts, or product listings.

