# Сторонні компоненти та їхні ліцензії

DSH Ukrainian Voice 0.1.0 містить оригінальний код під MIT (див. [LICENSE](LICENSE)), а також використовує або включає сторонні твори. Їхні ліцензії залишаються чинними; оригінальна ліцензія продукту не змінює їх і не поширюється на них.

## 1. Компоненти, включені до вихідного архіву

| Компонент | Версія | Ліцензія | Правовласник / джерело |
|---|---:|---|---|
| `dsh-locale-pack` | 0.11.1 | MIT | Copyright (c) 2026 dsh-locale-pack contributors; <https://github.com/sayho-pm/dsh-locale-pack> |
| `@local/dsh-whisper-uk` (компонент цього продукту) | 0.1.0 | MIT | Copyright (c) 2026 Bogdan Mykhailiv |

`components/dsh-locale-pack/` — незмінений випуск v0.11.1 зі сторінки релізів GitHub. Повний текст ліцензії лежить у [components/dsh-locale-pack/LICENSE](components/dsh-locale-pack/LICENSE). Цей пакет додає до інтерфейсу DSH 23 словники, зокрема український; його український переклад машинний, а частина рядків може лишатися англійською або російською. Повний текст ліцензії нашого компонента — [components/whisper-uk/LICENSE](components/whisper-uk/LICENSE).

## 2. Модель (завантажується окремо, немає в архіві)

| Компонент | Ліцензія | Джерело |
|---|---|---|
| `mobiuslabsgmbh/faster-whisper-large-v3-turbo` | MIT (метадані картки моделі Hugging Face) | <https://huggingface.co/mobiuslabsgmbh/faster-whisper-large-v3-turbo> |

Станом на 2026-12-22 API Hugging Face повернув для цієї моделі `license: mit` і ревізію `0a363e9161cbc7ed1431c9597a8ceaf0c4f78fcf`. Модель не створена учасниками DSH Ukrainian Voice. Її ваги завантажуються скриптом підготовки окремо від продукту. Ліцензія MIT не означає, що автори моделі схвалюють цей продукт.

## 3. Python-середовище (встановлюється окремо з PyPI)

Основні залежності середовища `components/whisper-uk/runtime/requirements.txt`:

| Пакет | Версія | Ліцензія за метаданими пакета |
|---|---:|---|
| `faster-whisper` | 1.2.1 | MIT |
| `ctranslate2` | 4.9.4 | MIT |
| `av` (PyAV) | 16.1.0 | BSD-3-Clause |
| `onnxruntime` | 1.32.0 | MIT |
| `huggingface_hub` | 2.8.0 | Apache-2.0 |
| `tokenizers` | 0.23.3 | Apache-2.0 |
| `numpy` | 2.5.5 | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0 |
| `nvidia-cublas-cu12` | 12.9.2.10 | LicenseRef-NVIDIA-Proprietary |
| `nvidia-cudnn-cu12` | 9.29.0.40 | LicenseRef-NVIDIA-Proprietary |
| `nvidia-cuda-nvrtc-cu12` | 12.9.86 | LicenseRef-NVIDIA-Proprietary |

Також pip встановлює транзитивні залежності (aiohttp, anyio, certifi, filelock, fsspec, PyYAML, protobuf, tqdm та інші) під їхніми ліцензіями. Точний перелік 38 встановлених розповсюджень із полями ліцензій з їхніх метаданих збережено в [third_party/runtime-packages.json](third_party/runtime-packages.json).

Повні тексти ліцензій, знайдені в install-метаданих цих пакетів, зібрано в [third_party/runtime-licenses/](third_party/runtime-licenses/). Для трьох пакетів (`ctranslate2`, `tokenizers`, `tqdm`), які не містили файлу ліцензії в metadata, тексти взято з їхніх офіційних репозиторіїв (OpenNMT/CTranslate2, huggingface/tokenizers, tqdm/tqdm).

**NVIDIA:** бібліотеки CUDA/cuDNN є пропрієтарними компонентами NVIDIA і мають власні умови використання та розповсюдження. Вони не покриті MIT-ліцензією цього продукту. Вихідний архів продукту не містить цих бібліотек — їх встановлює pip під час підготовки середовища. Перед публікацією архіву разом із готовим середовищем або моделлю слід окремо перевірити умови їх розповсюдження.

**Лише для розробки/тестування:** у середовищі також є `edge-tts` 7.4.2 — він використовувався тільки для синтезу тестових аудіофраз і не потрібен для роботи розпізнавача. Його ліцензія та інші метадані включені до `runtime-packages.json`; до runtime-залежностей продукту він не входить.

## 4. Зовнішні продукти, які не розповсюджуються в архіві

- **DeepSeek Harness (DSH)** 0.3.0-rc.4 та офіційний бандл **Voice input** — окремі продукти, які користувач установлює самостійно. Умови їх використання визначаються їхніми правовласниками.
- **Windows, NVIDIA CUDA, драйвери, Electron, Python** та інше системне програмне забезпечення — не входять до продукту; діють їхні ліцензії.

## 5. Торговельні марки

DeepSeek, DeepSeek Harness, DSH, Whisper, NVIDIA, Windows та інші назви згадані лише для опису сумісності. Жодне з прав на ці торговельні марки не надається цією ліцензією. DSH Ukrainian Voice — незалежний проєкт, не пов'язаний із власниками DSH і не схвалений ними.
