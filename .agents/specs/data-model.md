# Модель данных

MongoDB 8. База `DB_NAME`, аутентификация через `authSource=admin`. Имя коллекции — имя модели во множественном числе (Mongoose).
Схемы: `back/src/models/*.ts`, у всех схем `versionKey: false`. Каскадных удалений и проверок ссылочной целостности **нет**.

## Сущности и ключи

| Сущность | Модель → коллекция | Публичный ключ | Где на фронте | Файлы в `static/` |
|---|---|---|---|---|
| Лот (экспонат) | `exhibit` → `exhibits` | `id: number` (unique, 0–9999) | `/collection/<category>/<id>` | `exhibits/<id>/<images[]>`, `exhibits/<id>/<thumbnail>`, `exhibits/<id>/additional/<additionalImages[]>`, `exhibits/<id>/og.jpg` |
| Категория | `category` → `categories` | `name` (unique) | `/collection/<name>/` | `categories/<thumbnail>`, `categories/<name>/og.jpg` |
| Стиль керамики | `style` → `styles` | `name` (unique, `[a-z-]+`) | `/ceramic-styles/<name>` | `ceramic-styles/<name>/<thumbnail>`, `.../<mapImage>.svg`, `.../slides/*`, `.../og.jpg` или `og.webp` (не в БД, `/uploads/og`) |
| Гончар | `potter` → `potters` | `id: string` (unique, латиница) | `/lnt-potters/<id>` | `potters/<id>/<photo>`, `potters/<id>/slides/*`, `potters/<id>/og.jpg` |
| Вещь с именем | `meibutsu` → `meibutsus` | `id: string` (unique, `[a-z0-9-]+`) | `/meibutsu/<id>` | `meibutsu/<id>/<photo>`, `meibutsu/<id>/slides/*`, `meibutsu/<id>/og.jpg` |
| Японская выставка | `japaneseExhibition` → `japaneseexhibitions` (модель в `models/japaneseOrganisation.ts`) | `id: string` (unique, `[a-z0-9-]+`) | `/japanese-exhibitions` (якоря) | `japanese-exhibitions/<image>` |
| Японское сообщество | `japaneseSociety` → `japanesesocieties` (модель в `models/japaneseOrganisation.ts`) | `id: string` (unique, `[a-z0-9-]+`) | `/japanese-societies` (якоря) | `japanese-societies/<image>` |
| Выставка | `exhibition` → `exhibitions` | `id: number` (unique, > 0) | `/exhibitions/<id>` | `exhibitions/<id>/<photos[]>`, `exhibitions/<id>/<poster>`, `exhibitions/<id>/og.jpg` |
| Термин словаря | `term` → `terms` | `id: string` (`[a-z0-9-]+`) | `/dictionary` (якоря) | `dictionary/<image>` |
| Маркер карты | `marker` → `markers` | `_id` | `/map` | `map/<image>` |
| Партнёр | `partner` → `partners` | `_id` | главная / блоки | `partners/<logo>` |
| Благодарственное письмо | `letter` → `letters` | `id: number` | `/thanksletters` | `letters/<name>.pdf`, `letters/<thumbnail>` |
| Файл API | `file` → `files` | `id: number` | `/downloads`, `/documents` (поле `section`) | `files/<name>`, `files/<thumbnail>` при непустом превью |
| Вариант комплектации | `complectation` → `complectations` | `name` (unique) | в карточке лота | — |
| Пользователь админки | `user` → `users` | `email` (unique) | `/admin/login` | — |
| Декоративный приём (WIP) | `feature` → `features` | `name` | не подключено | `features/<name>/...` (план) |

`og.jpg` во всех папках — необязательная картинка превью для соцсетей (1200×630), в БД не хранится; его ищет `getOgImage` (`back/src/utils/ogImage.ts`). Для страниц без записи в БД — `static/pages/<страница>/og.jpg`.

## Лот (`exhibit`) — поля

| Поле | Тип | Примечание |
|---|---|---|
| `id` | number | номер лота, он же папка с фото |
| `name` | string | Joi: ≥ 10 символов |
| `age` | string? | эпоха/возраст, произвольный текст |
| `category` | ObjectId → category | обязательная связь, без дефолта; API проверяет `name` до записи |
| `style` | ObjectId → style | обязательная связь, без дефолта; API проверяет `name` до записи |
| `potter` | ObjectId → potter | обязательная связь, без дефолта; API проверяет `id` до записи. Старые документы могут не иметь поля: при чтении возвращается `null`, исправлять через форму лота |
| `images`, `additionalImages` | string[] | имена файлов |
| `thumbnail` | string | default `thumb.jpg` |
| `description`, `additionalDescription` | string (HTML) | default «Описание в процессе создания» |
| `price` | number ≥ 0 | **выдаётся публично** через `GET /exhibits/` |
| `weight`, `height`, `length`, `width`, `diameter`, `footDiameter`, `volume`, `weightOfSet` | number? | |
| `complectation` | string[] | значения `complectation.name` (**не** ObjectId). В `GET /exhibits/:id` заменяются на `title` |
| `preservation` | string | состояние |
| `season` | `'весна' \| 'лето' \| 'осень' \| 'зима'` | в схеме — просто String |
| `isActive` | boolean | default false. Неактивный лот не показывается на сайте, но есть в `GET /exhibits/` |

## Статьи (общая структура для `style`, `potter`, `meibutsu`, `feature`)

```ts
showArticle: boolean;                       // публикация статьи
article: {
	content: string;                          // HTML из tiptap: p, h2, h3, ul/ol, blockquote, a, i, img[class]
	slides?: { filename: string; source?: string; caption?: string }[];   // filename — имя файла в .../slides/ или внешний http-URL
}[];
```

В подсхемах `article` и `slides` стоит `_id: false`.

## Прочие схемы (кратко)

- **category**: `name` (unique), `title` (unique, строчными: «чаши»), `thumbnail`. Сейчас 8 категорий: bowls, caddies, cups, other, plates, teapots, vases, archive. Фронт берёт список и заголовки из API, своей копии у него нет.
- **style**: `name`, `title` (unique), `description` (HTML, показывается в карточке лота), `thumbnail`, `mapImage` (svg-миникарта), `showArticle`, `article`. API запрещает служебное `name: articles` без учёта регистра; `title` допускает русские слова с пробелами и дефисами. POST и PATCH проверяют структуру блоков/слайдов статьи.
- **potter**: `id`, `name` (unique), `japaneseName`, `lifeDates`, `photo`, `info` (HTML), `isLNT` (живое национальное сокровище), `showArticle`, `article`. API запрещает служебное `id: lnt` без учёта регистра; остальные исторические ключи сохраняются как есть. POST и PATCH проверяют поля записи и структуру статьи.
- **meibutsu**: `id` (адрес `/meibutsu/<id>` и папка в статику), `name` (unique, русское название вещи), `japaneseName`, `photo` (jpg/webp в `meibutsu/<id>/`), `info` (HTML), `showArticle`, `article`.
- **japaneseExhibition / japaneseSociety**: записи разделов «Полезное» (общий тип `JapaneseOrganisation`): `id` (он же якорь на странице), `title` (простой текст), `kanji`, `image` (jpg/webp в `japanese-exhibitions/` или `japanese-societies/`), `description` (HTML), `showArticle`. До 2026-12-07 были захардкожены во `front/src/variables/useful/`, мигрированы в БД.
- **exhibition**: `id`, `year`, `dates` (строка), `city`, `address`, `place`, `name`, `link` (URL или ''), `description`, `photos[]`, `poster`, `curators`, `organisators`, `isActive`.
- **term**: `id`, `title`, `kanji`, `romaji`, `image`, `definition` (HTML), `letter` (первая буква раздела словаря, задаётся вручную).
- **marker**: `geocode [lat, lng]`, `title`, `kanji`, `romaji`, `info` (HTML), `image`, `isActive`, `groupName`.
- **partner**: `title`, `link` (URL), `logo`, `isActive`.
- **letter**: `id`, `name` (файл), `thumbnail`, `description`, `isActive`.
- **file**: те же базовые поля + `section` (`downloads` / `documents`, default `downloads`). API требует раздел при создании и обновлении. Для документов `thumbnail` может быть пустым: фронт использует иконку DOCX. Бэкенд собирает URL файлов из `static/files/`; семь исходных материалов и их описания перенесены из `front/public/files/` и статичных массивов в коллекцию `files`.
- **complectation**: `name` (unique, латиница), `title` (русское название). Лоты хранят `name` строкой: используемый ключ нельзя переименовать или удалить (409), название `title` менять можно.
- **user**: `email`, `password` (bcrypt, `select: false`).

## Справочники, которые дублируются во фронте и бэке

| Что | Бэк | Фронт |
|---|---|---|
| Группы маркеров | `back/src/variables/markerGroups.ts` (`MARKER_GROUP_NAMES`) | `front/src/components/visitor/Map/markerGroups.ts` (`MARKER_GROUPS` + title + icon) |
| Цели загрузки слайдов | `back/src/utils/slides.ts` (`SLIDES_TARGETS`: ceramic-styles, meibutsu, potters) | `slidesStorage.target` в формах админки |
| Имена папок статики | `back/src/variables/paths.ts` (`PATHS`) | `front/src/variables/variables.ts` (`PATHS`), `MapMarker.tsx` (`/map`) |

## Работа с данными

- Локальная БД: `DB_HOST:DB_PORT` из корневого `.env`. Смотреть данные можно read-only через `mongosh` (он установлен). Строку подключения собирать из переменных `.env`, **не печатая значения в вывод**.
- Контент (фото) живёт только в `static/` на диске, а не в git. Если добавил запись в БД, положи рядом и файлы.
- Миграций нет. Если меняется форма документов, нужен одноразовый скрипт (`mongosh --eval`), и его стоит согласовать с пользователем, потому что потом он же применяется к проду через `db:push`.
