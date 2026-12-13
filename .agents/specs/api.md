# API — справочник эндпоинтов

База: `/api` (прод: `https://kamamoto.ru/api`, dev: `http://localhost:3000/api`).
Источник истины — `back/src/routes/*.ts`. Если меняешь роуты, обнови этот файл.

## Общие правила

- **Авторизация**: `requireAuth` защищает `GET /users/`, `/exhibits/`, `/maps/`, `/ceramic-styles/`, `/potters/`, `/meibutsu/`. `optionalAuth` на общих списках `/exhibitions/`, `/partners/`, `/categories/`, `/terms/`, `/japanese-exhibitions/`, `/japanese-societies/` выбирает ответ по наличию валидного JWT. Неверный или просроченный токен на этих запросах → 401. Списки опубликованных статей и отдельные опубликованные статьи остаются публичными. `POST`/`PATCH`/`DELETE` требуют `Authorization: Bearer <jwt>`. Отказ авторизации → `401 { message: 'Необходима авторизация' }`.
- **Ошибки** всегда приходят в виде `{ message: string }`. 400 — ошибка валидации (celebrate или Mongoose), 404, 409 — дубликат уникального поля, 500 — `DEFAULT_MESSAGE`.
- **Лишние поля в body** → 400 (Joi `keys()` запрещает неизвестные ключи). Там, где у роута нет валидатора body, в модель уходит всё подряд, но Mongoose отбрасывает поля, которых нет в схеме.
- Неизвестный путь под `/api` → `404 { message: 'Страница не найдена' }`. `GET` на любой путь вне `/api` и `/static` — не API: бэк отдаёт HTML страницы сайта — со статусом 404, если такой страницы или записи нет (см. [back/AGENTS.md](../../back/AGENTS.md#html-страниц-и-мета-теги)).
- `_id` из ответов обычно вырезается. Исключения: партнёры, маркеры (`GET /maps/`) и ответы `create*`, где отправляется созданный документ целиком.

## Авторизация и формат файлов

JWT проверяется на бэкенде при каждом административном запросе, адрес `/admin` сам по себе прав не даёт.

| Эндпоинт | Без токена | С валидным токеном |
|---|---|---|
| `GET /ceramic-styles/`, `/potters/`, `/meibutsu/`, `/exhibits/` | 401 | все записи, сырые имена файлов |
| `GET /categories/`, `/terms/` | публичные записи, URL файлов | те же записи, сырые имена файлов |
| `GET /japanese-exhibitions/`, `/japanese-societies/` | только `showArticle: true`, URL | все записи, сырые имена файлов |
| `GET /partners/` | только активные, URL | все записи, сырые имена файлов |
| `GET /letters/`, `/files/` | только активные, URL | все записи, сырые имена файлов |
| `GET /exhibitions/` | публичный формат, у неактивных только карточка | все записи, сырые имена файлов |

На `optionalAuth` неверный токен возвращает 401, а не публичный ответ. На фронте административные запросы передают `token`, публичные — без него; 401 сбрасывает вход в смонтированной админке. Полный текст статьи гончара не включается во вложенный объект в лоте. Файлы `/static/` остаются публичными.

---

## Auth

| Метод | Путь | Body | Ответ |
|---|---|---|---|
| POST | `/signin` | `{ email, password }` (Joi: email, строка) | `{ token }` — JWT `{ _id }`, живёт 7 дней |
| GET | `/users/` | — (нужен Bearer) | `{ answer: 'Token checked!' }` |

Регистрации нет: пользователь создаётся вручную в БД (пароль — bcrypt-хэш).

## Exhibits — лоты `/exhibits`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `requireAuth` | **все** лоты, включая неактивные, сырые имена файлов, сортировка по `id`. Без токена → 401. `category: {title,name}`, `style: {title,name}`, `potter: {id,name}` |
| GET | `/:id` | `id` число ≥ 0 | один **активный** лот (неактивный → 404). Картинки → URL; `complectation` → массив `title`; `style` с `description, mapImage (URL), showArticle`; `potter` только `id, name, japaneseName, lifeDates, photo (URL), info, isLNT, showArticle`, без `article` |
| POST | `/` | `exhibitValidator` | 201, созданный лот (populate как в GET /) |
| PATCH | `/:id` | `exhibitValidator` (без проверки params) | 200, обновлённый лот |
| DELETE | `/:id` | `id` число | удалённый документ |

Body лота: `category`, `style`, `potter` передаются **строками** (`category.name`, `style.name`, `potter.id`). Бэк ищет по ним ObjectId: категорию и стиль — по `name`, гончара — по `id`.
Перед POST/PATCH все три записи должны существовать: иначе 400 с сообщением о категории, стиле или гончаре; запись лота не выполняется. Схема требует все три связи и не подставляет ObjectId по умолчанию. Это относится и к неактивным лотам.

При чтении старых повреждённых данных `GET /exhibits/` возвращает `category`, `style`, `potter` как `null`, если связь отсутствует или не разрешается. В публичном `GET /exhibits/:id` отсутствующие `style` и `potter` тоже нормализованы в `null`: активная карточка остаётся доступной, соответствующие разделы не рисуются; неактивная по-прежнему даёт 404. Админка показывает пустой выбор и позволяет восстановить связь. Попытка включить лот с незаполненной связью показывает ошибку, без записи.
Обязательные поля Joi: `id` (0–9999), `name` (≥ 10 символов), `category`, `images[]`, `thumbnail`, `style`, `description` (можно `''`), `potter`, `complectation[]`, `preservation` (можно `''`). Числовые размеры принимают число, `''` или `null`.

## Categories `/categories`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `optionalAuth` | `[{ name, title, thumbnail }]`: без токена URL, с токеном имена файлов |
| GET | `/:name` | — | карточки активных лотов категории: `[{ link: '<id>', title, thumbnail: URL }]`. Если категории нет → 404 |
| POST | `/` | `categoryValidator`: `name` `[a-z]+`, `title` `[а-я]+`, `thumbnail` `*.jpg/webp` (все обязательны) | 201, созданная категория. `name` занят → 409 |
| PATCH | `/:name` | `categoryUpdateValidator`: params `name` + тот же body, что у POST | обновлённая категория без `_id`. Админка `name` не меняет: это адрес страницы и папка с og |
| DELETE | `/:name` | `categoryDeleteValidator` (params `name`) | `{ name }`. Если на категорию ссылается хотя бы один лот → 409 |

## Ceramic styles `/ceramic-styles`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `requireAuth` | все стили (без `_id`), включая черновики, сырые имена файлов, сортировка по `title` |
| GET | `/articles` | — | `[{ name, title, thumbnail: URL }]` для `showArticle: true` |
| GET | `/:style` | — | `{ title, name, article }`, локальные слайды → URL. Нет стиля или `showArticle: false` → 404 **с пустым телом** |
| POST | `/` | `ceramicStyleValidator` | 201, стиль без `_id` |
| PATCH | `/:name` | `ceramicStyleUpdateValidator`: params + непустой body | обновлённый стиль, плюс чистка удалённых слайдов с диска |
| DELETE | `/:name` | — | `{ name }` (+ `_id`); 409, если стиль используется хотя бы одним лотом (включая неактивные); неизвестный → 404 |

`name` — `[a-z-]+`, служебное имя `articles` запрещено в body POST/PATCH без учёта регистра. `title` — кириллица (включая ё), дефисы и одиночные пробелы между словами; начальные и конечные пробелы не принимаются. `thumbnail` — `*.jpg/webp`, `mapImage` — `*.svg`, оба поля могут быть пустыми. POST требует `name` и `title`; PATCH допускает частичное обновление, но требует хотя бы одно известное поле и проверяет каждое переданное значение.

`article` при передаче — массив блоков `{ content: string, slides?: [...] }`; `content` обязателен, допускает пустую строку. Каждый слайд — `{ filename: string, source?: string, caption?: string }`, `filename` обязателен. Пустые строки в полях слайда допустимы для черновика, внешние URL не преобразуются валидатором. Объект вместо массива, неверные типы и неизвестные поля (включая вложенные) → 400 до записи и чистки файлов. HTML не санитизируется этим валидатором. Общая схема — `articleSchema.ts`, используется также для гончаров.

## Potters `/potters`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `requireAuth` | все гончары, включая черновики, сырые имена, сортировка по `name` |
| GET | `/lnt` | — | `[{ thumbnail: URL фото, title: name, link: '/lnt-potters/<id>' }]` для `showArticle && isLNT` |
| GET | `/:id` | `id` строка | только `{ id, name, article }` (`PotterArticle`), локальные слайды → URL, внешние и пустые имена не меняются. Выбирается только `showArticle: true`; черновик, отсутствие отметки публикации и неизвестный гончар → 404 `{ message }`. Биография, фото и флаги в ответ не включаются |
| POST | `/` | `potterValidator` (`id`, `name` ≥ 6) | 201 |
| PATCH | `/:id` | `potterIdValidator` + `potterUpdateValidator`: непустой body | 200, плюс чистка слайдов |
| DELETE | `/:id` | `id` | удалённый документ; 409, если гончар указан хотя бы у одного лота (включая неактивные); неизвестный → 404 |

Идентификатор `lnt` запрещён в body POST/PATCH без учёта регистра: Express сопоставляет служебный маршрут так же. POST требует `id` и `name` (≥ 6 символов); PATCH допускает частичное обновление, но проверяет все переданные поля. Структура `article` — по общей схеме выше. Идентификаторы не обрезаются и не меняют регистр: исторические ключи с конечными пробелами сохраняются. В params зарезервированные значения не запрещены, чтобы можно было исправить или удалить историческую запись; служебные GET сохраняют прежний смысл.

## Meibutsu — вещи с именем `/meibutsu`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `requireAuth` | все записи, включая черновики, сырые имена файлов (для админки), сортировка по `name` |
| GET | `/articles` | — | `[{ id, name, photo: URL }]` для `showArticle: true` (карточки списка `/meibutsu/`) |
| GET | `/:id` | `id` строка | полный документ, `photo` и слайды → URL. `showArticle: false` или нет записи → 404 **с пустым телом** |
| POST | `/` | `meibutsuValidator` | 201, созданная запись без `_id` |
| PATCH | `/:id` | `meibutsuIdValidator` (body не валидируется) | 200, плюс чистка удалённых слайдов и заменённого фото с диска |
| DELETE | `/:id` | `id` строка | удалённый документ |

`id` — `[a-z0-9-]+` (адрес статьи `/meibutsu/<id>` и папка в `static/meibutsu/<id>/`), `name` — русское название (≥ 3 символов, unique), `photo` — `*.jpg/webp` или `''`, `info` — HTML, `showArticle` — публикация статьи.
Запись с `id: 'articles'` открыть нельзя (перекрыта статическим роутом).

## Japanese exhibitions — японские выставки `/japanese-exhibitions`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `optionalAuth` | с JWT — все записи с сырыми именами картинок; без — только `showArticle: true`, `image` → URL |
| POST | `/` | `japaneseOrganisationValidator` | 201, созданная запись без `_id` |
| PATCH | `/:id` | `japaneseOrganisationValidator` | 200, запись без `_id`; заменённая картинка удаляется с диска |
| DELETE | `/:id` | `japaneseOrganisationValidator` (params) | 200, удалённая запись без `_id`, картинка удаляется с диска |

Поля: `id` — `[a-z0-9-]+` (unique, он же якорь на странице: ссылки между разделами вида `/japanese-societies#<id>`), `title` — простой текст, `kanji`, `image` — `*.jpg/webp` или `''` (лежит в `static/japanese-exhibitions/`), `description` — HTML, `showArticle`.

## Japanese societies — японские керамические сообщества `/japanese-societies`

Устроено идентично `/japanese-exhibitions`: на бэке один общий код (`types/japaneseOrganisation.ts`, `models/japaneseOrganisation.ts`, `controllers/japaneseOrganisations.ts`, `routes/japaneseOrganisations.ts`, сообщения `ERROR_MESSAGES.JAPANESE_ORGANISATION`), различаются только модель (коллекция) и папка с картинками — `static/japanese-societies/`. На фронте общий тип `JapaneseOrganisation`, `api.usefulArticles.*` и компоненты админки `admin/JapaneseOrganisations/` (тип и API на фронте тоже `JapaneseOrganisation` / `api.japaneseOrganisations`).

## Search — поиск `/search`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `searchValidator` (`q` 1–200 символов, `limit` 1–50, по умолчанию 20) | `{ items, query }`; единый список по убыванию релевантности |

`type` в ответе: `article` (стили, гончары, вещи с именем), `term` (словарь), `organisation` (выставки и сообщества — ссылка `/<раздел>#<id>`). Ищут только записи с `showArticle: true` (кроме словаря). 503 — недоступен mongot или индекс. Индексы и их пересборка — в [mongo/search/README.md](../../mongo/search/README.md).

## Exhibitions — выставки `/exhibitions`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `optionalAuth` | с токеном — все выставки (без `_id`) с сырыми именами файлов (админка). Без токена (сайт) — тоже все: активные целиком, `photos`/`poster` → URL; неактивные только с полями карточки `{ id, year, dates, city, place, name, isActive }` — на сайте они видны в списке карточкой без ссылки |
| GET | `/:id` | `id` > 0 | активная выставка, `photos`/`poster` → URL. Неактивная → 404 (админка этот эндпоинт не использует) |
| POST | `/` | `exhibitionValidator` | 201 |
| PATCH | `/:id` | `exhibitionValidator` | обновлённая выставка |
| DELETE | `/:id` | `id` > 0 | число `id` |

Обязательные поля: `id` > 0, `year` > 2020, `dates` (≥ 5 символов), `city`, `address`, `place`, `name`, `description` (можно `''`), `isActive`. `link` — URL или `''`.

## Terms — словарь `/terms`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `optionalAuth` | `[{ letter, terms: Term[] }]`, сортировка по-русски и по букве, и по названию; без токена картинки → URL, с JWT — сырые имена |
| POST | `/` | `termValidator` | 201 |
| PATCH | `/:id` | `termIdValidator` + `termValidator` | 200, обновлённый термин |
| DELETE | `/:id` | `termIdValidator` | удалённый документ |

`id` — `[a-z0-9-]+`, `image` — `*.jpg/webp` или `''`, обязательны `title`, `definition`, `letter`.
PATCH удаляет с диска прежнюю картинку, если `image` сменился или стал `''`, DELETE — картинку удалённого термина. В обоих случаях файл остаётся, если на него ссылается другой термин.

## Maps — маркеры карты `/maps`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `requireAuth` | все маркеры, включая неактивные, с `_id` (для админки). Без токена → 401 |
| GET | `/groups` | — | `[{ groupName, markers: [{ geocode, title, kanji, romaji, info, image }] }]`, только активные |
| POST | `/` | `markerCreateValidator` | 201 |
| PATCH | `/:_id` | `markerUpdateValidator` (в body **обязателен** `_id`) | обновлённый маркер |
| DELETE | `/:_id` | `_id` hex | `{ _id }` |

`geocode` — `[lat, lng]`. `groupName` — один из `MARKER_GROUP_NAMES`. `image` — имя файла; URL `/static/map/<image>` собирает **фронт** (`MapMarker.tsx`), а не бэк.

## Partners `/partners`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | `optionalAuth` | `[{ _id, isActive, link, title, logo }]`. С токеном — все партнёры, `logo` — сырое имя (админка); без токена — только `isActive: true`, `logo` → URL (сайт) |
| POST | `/` | `partnerCreateValidator` (`title`, `link` URL, `logo`, `isActive`) | 201 |
| PATCH | `/:_id` | `partnerUpdateValidator` (в body обязателен `_id`) | обновлённый партнёр |
| DELETE | `/:_id` | `_id` hex | `{ _id }` |

## Letters — благодарственные письма `/letters`

| Метод | Путь | Ответ |
|---|---|---|
| GET | `/` | `optionalAuth`: без JWT только активные письма, `name` и `thumbnail` → URL `/static/letters/...`; с JWT все письма и сырые имена файлов |
| POST | `/` | JWT, body `{ id, name, thumbnail, description, isActive }`; 201, созданное письмо |
| PATCH | `/:id` | JWT, тот же body; числовой целый `id` ≥ 0 в пути; 200, обновлённое письмо. Поиск по `id` из пути, неизвестный → 404 |
| DELETE | `/:id` | JWT, целый `id` ≥ 0; 200 `{ id }`; неизвестный → 404 |

## Files — файлы `/files`

Собственный роутер и модель `file` (коллекция `files`); базовые поля и методы такие же, как у `/letters`, но у файлов обязательно поле `section`: `downloads` или `documents`. В POST/PATCH нужно передавать его вместе с `id`, `name`, `thumbnail`, `description`, `isActive`. Схема писем не меняется.

`GET /files/?section=downloads` и `?section=documents` возвращают только выбранный раздел, без query — оба; неизвестный раздел → 400. Без JWT — только активные записи с URL, с JWT — все записи с именами файлов. Сортировка по числовому `id`. `name` и непустой `thumbnail` превращаются в `/static/files/<имя>`. Для документов допустим `thumbnail: ''`: фронт показывает иконку DOCX из своего спрайта, URL пустого превью не собирается. У скачиваемых изображений превью обязательно.

Страницы `/downloads` и `/documents` читают этот API; описания и ссылки больше не заданы во фронте. Сами скачиваемые материалы лежат в `static/files/`, иконки остаются в ассетах фронтенда. Старые `/files/<имя>` перенаправляются бэкендом на `/static/files/<имя>` с 301.

Перенос семи исходных материалов в локальную БД — `mongo/migrations/files-from-front.js` и JSON-манифест рядом; порядок, бэкап и сухой прогон описаны в `mongo/migrations/README.md`. Скрипт проверяет SHA-256 файлов и не перезаписывает существующие документы. Изменения файлов не затрагивают письма.

В формах писем указываются имена уже размещённых файлов. Создание, редактирование и удаление записи не загружает и не удаляет сами файлы на диске.

## Complectation — варианты комплектации `/complectation`

| Метод | Путь | Валидатор | Ответ |
|---|---|---|---|
| GET | `/` | — | `[{ name, title }]` |
| POST | `/` | `{ name, title }` | 201 `{ name, title }` |
| PATCH | `/:name` | ключ из params + body `{ name, title }` | 200, обновлённая запись. Поиск по исходному имени в пути; новое имя берётся из body |
| DELETE | `/:name` | `complectationNameValidator` проверяет params, body не нужен | 200 `{ name }` |

Неизвестный ключ → 404, конфликт нового имени → 409. Если комплектация используется в лотах (включая неактивные), переименование ключа и удаление запрещены (409): лоты хранят ключ строкой. `title` менять можно. Форма сохраняет исходный ключ отдельно от редактируемого `name`; создание и сохранение работают через submit без перезагрузки страницы.

## Statistics `/statistics`

`GET /` → `{ exhibits, exhibitions, categories, partners, letters }` (`estimatedDocumentCount`).

## Uploads `/uploads`

`POST /slides/:target/:key`, multipart, поле `files` (до 30 файлов по 20 МБ, image/jpeg|png|webp|avif|gif).
`target` ∈ `SLIDES_TARGETS` (`ceramic-styles`, `meibutsu`, `potters`), `key` — `[\w-]+`.
Ответ 201: `[{ filename, url }]`. `filename` уже транслитерирован и уникален в папке, в статью записывается именно он.

`POST /gallery/:target/:key`, multipart, поле `files` (лимиты и форматы — как у слайдов) — фото записи в её папку.
`target` ∈ `GALLERY_TARGETS` (`back/src/utils/gallery.ts`): `exhibits` → `/static/exhibits/<key>/`, `exhibits-additional` → `/static/exhibits/<key>/additional/`; `key` — номер лота (1–4 цифры).
Ответ 201: `[{ filename, url }]`. Имена фронт дописывает в `images` / `additionalImages` и сохраняет запись отдельным запросом. Файлы, убранные из записи, с диска не удаляются (в той же папке тхумб и `og.jpg`).

`POST /images/:target` и `POST /images/:target/:key`, multipart, одно поле `file` (20 МБ) — одиночная картинка записи в `/static/<папка раздела>/<файл>` или, для разделов с `hasKey`, в `/static/<папка раздела>/<key>/<файл>` (`key` — `[\w-]+`; лишний или недостающий `key` → 400).
`target` ∈ `IMAGE_TARGETS` (`back/src/utils/images.ts`):
- `dictionary` — без `key`, jpeg|webp (как в `termValidator`), фронт шлёт имя = `id` термина;
- `ceramic-styles` — `key` = `name` стиля, jpeg|webp|svg (тхумб — jpg/webp, карта — svg; поле↔формат проверяет `ceramicStyleValidator`), фронт шлёт имя = `name` стиля → `bizen.webp`, `bizen.svg`. Заменённые тхумб и карту `PATCH /ceramic-styles/:name` удаляет с диска (если имя стиля не менялось);
- `meibutsu` — `key` = `id` вещи, jpeg|webp (фото вещи, как в `meibutsuValidator`), фронт шлёт имя = `id`. Заменённое фото `PATCH /meibutsu/:id` удаляет с диска (если id не менялся);
- `japanese-exhibitions` и `japanese-societies` — без `key`, jpeg|webp (как в `japaneseOrganisationValidator`), картинки лежат в `static/<раздел>/`. Заменённую/удалённую картинку чистят PATCH и DELETE записи.

Имя файла в multipart — желаемое имя. Ответ 201: `{ filename, url }`, запись в БД фронт сохраняет отдельным запросом.

`/og/:target/:key` — og-картинка записи `/static/<папка раздела>/<key>/og.jpg|og.webp`. В БД её нет, `getOgImage` (`utils/ogImage.ts`) находит файл по имени, jpg приоритетнее.
`target` ∈ `OG_TARGETS` (сейчас только `ceramic-styles`, key = `name` стиля), `key` — `[\w-]+`.
- `GET` (публичный) → `{ filename, url }` или `null`; в `url` версия `?v=<mtime>`.
- `POST`, multipart, поле `file` (jpeg|webp, 20 МБ) → 201 `{ filename, url }`. Файл **перезаписывается** (`og.<ext>`), og другого формата удаляется.
- `DELETE` → `null`, удаляет og.jpg и og.webp.

Для обоих эндпоинтов расширение файла берётся из MIME-типа, а не из имени (`x.html` с `image/jpeg` сохранится как `x.jpg`). Существующие файлы не перезаписываются, к имени добавляется `-1`, `-2`…
