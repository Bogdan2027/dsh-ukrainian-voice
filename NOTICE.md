# DSH Ukrainian Voice — повідомлення про авторство й ліцензії

**Продукт:** DSH Ukrainian Voice  
**Версія:** 0.1.0  
**Ліцензія оригінальної частини:** MIT  
**Правовласник оригінальної частини:** Bogdan Mykhailiv

Цей проєкт — незалежне доповнення для DeepSeek Harness (DSH). Він не є офіційним продуктом DeepSeek і не схвалений власниками DSH. Назви DeepSeek, DeepSeek Harness, DSH, Whisper, NVIDIA та інші належать їхнім власникам.

## Що належить до оригінальної частини продукту

Ліцензія MIT у файлі [LICENSE](LICENSE) поширюється на створені нами оригінальні матеріали:

- код Host-плагіна `@local/dsh-whisper-uk`: `components/whisper-uk/index.js`, `components/whisper-uk/lib/whisper-worker-client.js`, `components/whisper-uk/runtime/worker.py`;
- оригінальні скрипти збірки й перевірки в `components/whisper-uk/scripts/`, `components/whisper-uk/runtime/requirements.txt` та `components/whisper-uk/cordis.patch.yml`;
- оригінальний значок `components/whisper-uk/icon.svg`, локалізації інтерфейсу плагіна в `components/whisper-uk/locale/` і документацію плагіна;
- документацію продукту: `README.md`, `LICENSE`, `NOTICE.md`, `THIRD_PARTY_NOTICES.md`, `product.json`.

Цю частину можна використовувати, змінювати, поширювати й продавати за умов MIT: потрібно зберегти повідомлення про авторські права та текст ліцензії. Програмне забезпечення надається «як є», без гарантій.

## Сторонні компоненти в пакеті

- **`dsh-locale-pack` 0.11.1** — українська (та інші) локалізація інтерфейсу DSH. Це окремий твір спільноти, ліцензований MIT; авторські права належать `dsh-locale-pack contributors`, а не нам. Компонент лежить у `components/dsh-locale-pack/` незміненим разом зі своїм [LICENSE](components/dsh-locale-pack/LICENSE). Посилання: <https://github.com/sayho-pm/dsh-locale-pack>.
- **Модель `mobiuslabsgmbh/faster-whisper-large-v3-turbo`** і **бібліотеки розпізнавання** — не наші твори й не входять до вихідного архіву продукту. Модель завантажується окремо; за даними картки моделі на Hugging Face її ліцензія — MIT. Бібліотеки встановлюються з PyPI згідно з `runtime/requirements.txt` під власними ліцензіями; серед них є пропрієтарні бібліотеки NVIDIA для CUDA. Деталі — у [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- **DeepSeek Harness і офіційний пакет Voice input** — зовнішні продукти, які користувач має встановити окремо. Вони не включені до цього продукту й не переліцензовуються нами.

## Що не покриває ліцензія MIT

Ліцензія не надає прав на:

- вихідний код, торговельні марки чи іншу інтелектуальну власність DeepSeek, DSH, OpenAI, NVIDIA або інших третіх сторін;
- модель Whisper чи бібліотеки з їхніми власними ліцензіями;
- тексти, створені користувачами у своїх сеансах DSH, або відповіді моделі.

Перед комерційним розповсюдженням разом з бінарними залежностями (зокрема NVIDIA CUDA) слід окремо перевірити їхні ліцензійні умови. Цей документ не є юридичною консультацією.
