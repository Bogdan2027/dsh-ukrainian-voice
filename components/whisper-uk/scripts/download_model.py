"""Download the pinned CTranslate2 Whisper model into the plugin's data folder.

Usage: python scripts/download_model.py [repo-id] [target-dir]
Requires network access to huggingface.co. Nothing is uploaded; this is only a
model download. At runtime the plugin runs fully offline against these files.
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_REPO = "mobiuslabsgmbh/faster-whisper-large-v3-turbo"
ALLOW = ["config.json", "model.bin", "preprocessor_config.json", "tokenizer.json", "vocabulary.json"]


def main() -> None:
    from huggingface_hub import snapshot_download

    repo = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_REPO
    target = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "data" / "models" / "whisper-large-v3-turbo"
    target.mkdir(parents=True, exist_ok=True)
    path = snapshot_download(repo_id=repo, local_dir=str(target), allow_patterns=ALLOW)
    print("Downloaded model to", path)


if __name__ == "__main__":
    main()
