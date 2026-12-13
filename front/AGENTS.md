# Frontend (front/)

React 19 SPA на Vite 8 (rolldown). React Compiler включён через babel-плагин, поэтому **`useMemo`/`useCallback` вручную не нужны** (старые в коде есть, новых не добавлять). ESM, TypeScript strict с `noUnusedLocals`/`noUnusedParameters`. Алиас `@/` → `src/`.

## Команды

```bash
npm run dev        # vite --host, порт 5173 (из корня `npm run dev` поднимает ещё и back)
npm run build      # tsc && vite build → dist/
npx tsc --noEmit && npx eslint . --max-warnings 0
npx stylelint '**/*.scss'
```

## Окружение

- `PATHS.BASE_API_URL`: в production `/api`, в dev `VITE_BASE_API_DEV_URL` из `front/.env` (`http://localhost:3000/api`).
- `PATHS.STATIC_URL`: в production `/static`, в dev `http://localhost:3000/static`.
- `htmlParserOptions` в dev дописывает к `<img src>` в HTML статей префикс `http://localhost:3000`, потому что в HTML из БД пути относительные (`/static/...`).
- `VITE_EMAILJS_*` (форма на странице контактов) и `VITE_MAP_API_KEY` берутся из корневого `.env`. В dev их подставляет `dotenv-cli` из корневого `npm run dev`. Если запускать `npm run dev` прямо в `front/`, этих переменных не будет.

## Структура `src/`

```
components/
  App/                 роутер верхнего уровня: /admin/* (lazy) и /* (VisitorView)
  visitor/<Name>/      страницы и блоки сайта; <Name>.tsx + <Name>.scss рядом
  admin/<Name>/        разделы админки (формы, таблицы)
  admin/shared/        ArticleForm (редактор статей со слайдами), RichTextEditor (tiptap), ImageDropzone (одна картинка записи), SortableTags (теги-строки: перетаскивание, удаление, превью картинок по `previewBaseUrl`), GalleryField (SortableTags + загрузка файлов перетаскиванием через `/uploads/gallery`, фото лота)
  shared/              Button, Modal, Preloader — общие для обеих частей
slices/visitor/*       RTK-слайсы сайта, стор создаётся лениво (getVisitorStore)
slices/admin/*         RTK-слайсы админки, отдельный стор (getAdminStore)
utils/api/api.<x>.ts   fetch-обёртки по сущностям, собраны в `api` (utils/api/api.ts)
types/*                интерфейсы + default-объекты для форм (defaultExhibitAdmin и т.п.)
variables/*            PATHS, STORAGE_KEYS, SITE_VERSION, ссылки меню, статичный контент
styles/*.scss          глобальные БЭМ-блоки (button, form, table, section, text, title...), variables.scss — CSS-переменные
assets/icons/*.svg     спрайт через vite-plugin-svg-spritemap: `/__spritemap#sprite-<file>-view`
```

## Роутинг (react-router 8, `BrowserRouter`)

- Сайт: `components/visitor/VisitorView/VisitorView.tsx`, все страницы — `lazy()`. Layout: Header, Main (Outlet), Footer.
- Админка: `components/admin/AdminView/AdminView.tsx` → `Admin` (сайдбар + Outlet, без логина редиректит на `/admin/login`).
- **404 без редиректа**: неизвестный путь ловит `<Route path="*">` внутри layout, а страница записи, если записи нет, сама рендерит `<NotFound />` по тому же адресу (паттерн: `const [missingX, setMissingX] = useState<string>()`, в `catch` — `if (isPageMissing(error)) setMissingX(param)`, в рендере — `if (missingX === param) return <NotFound />`). `navigate('/404')` не использовать: адрес теряется, а поисковики видят 200 на исходном URL. HTTP-статус 404 ставит бэк (`pages.ts`), фронт про статус ничего не знает.
- **Хвостовые слэши задаёт Caddy** (301-редиректы): у страниц-списков слэш есть (`/collection/`, `/exhibitions/`, `/ceramic-styles/`, `/lnt-potters/`, `/useful/`), у остальных нет. Новая страница = правка регулярок в `Caddyfile`, иначе будут дубли URL для SEO.

## Работа с API

```ts
const token = storage.get<string>(STORAGE_KEYS.TOKEN); // localStorage, значения в JSON
if (token) {
	try {
		const response = await api.potters.updatePotter(token, potterToEdit);
		// обновить список в слайсе
		setSaveMessage('Данные обновлены');
	}
	catch (error) {
		setSaveMessage(getErrorMessage(error));
	}
}
```

- **У каждой функции API — тип ответа в сигнатуре** (`async function getCategories(): Promise<Category[]>`). `checkResponseStatus<T = unknown>` берёт `T` из неё; без типа ответ — `unknown`, и обращение к его полям не скомпилируется. Это единственное место, где фронт верит бэку на слово: во время выполнения ответ не проверяется, поэтому тип должен совпадать с тем, что реально отдаёт контроллер (форматы — в `.agents/specs/api.md`). Если ответ отличается от сущности — отдельный тип рядом с ней: `DisplayListItem` (карточки сеток), `CeramicStylePreview`, `PublicExhibition` (публичный список выставок: неактивная приходит только карточкой), ответы на DELETE — `Pick<Сущность, 'ключ'>`. Экшены слайсов — `PayloadAction<T>`, иначе тип теряется на входе в стор.
- Все запросы проходят через `checkResponseStatus`: при `!ok` он бросает `ApiError(message, status)`, где `message` — текст ошибки с бэкенда. `isPageMissing(error)` из `api.common.ts` — «страницы по этому адресу нет»: 404 или 400 (параметр адреса не прошёл валидацию, например `/exhibitions/abc`).
- **Ошибки — только через `api.common.ts`.** Текст для пользователя — `getErrorMessage(error, fallback?)`: сообщение с бэка или запасной текст из `ERROR_MESSAGES` (`variables.ts`, по умолчанию «Что-то пошло не так :(»). Нужен статус — `error instanceof ApiError`. Явный `any` запрещён линтером (`ts/no-explicit-any`, как и на бэке): с ним опечатка в поле молча даёт `undefined`. Вместо него — `unknown` + проверка (`instanceof`, `typeof`).
- Для форм админки GET вызывается с JWT: `getCategories(token?)`, `getTerms(token?)`, `getJapaneseOrganisations(section, token?)` выбирают административный формат только при валидном токене. Общие списки `getCeramicStyles(token)`, `getPotters(token)`, `getMeibutsu(token)` требуют токен. Публичные списки статей и отдельные опубликованные статьи открыты без токена.
- Любой ответ API с 401 посылает событие `AUTH_EVENTS.UNAUTHORIZED`; layout админки сбрасывает вход и переводит на `/admin/login`. Событие обрабатывается только при смонтированной админке, публичный сайт продолжает работать без токена.
- Закрытые GET (`getExhibits`, `getMarkers`) принимают `token`, `getExhibitions(token?)` и `getPartners(token?)` — тоже (у партнёров без токена приходят только активные). У выставок: с токеном бэк отдаёт все выставки в формате админки, без — для сайта (неактивные — только поля карточки, без описания и фото; страница выставки за такой идёт в API и получает 404). Токен админка берёт из `storage.get(STORAGE_KEYS.TOKEN)`.
- RTK Query не используется: запросы идут из `useEffect` компонентов, результат кладётся в слайс через `dispatch`.
- `.then()` не используется, только `async/await`. Эффект не может быть `async`, поэтому внутри объявляется `async function fetchX()` с `try/catch` и сразу вызывается. Условие загрузки — ранним `return`. Значения из замыкания, которые TypeScript сузил (`token`, параметр адреса), передаются аргументом: в объявлении функции сужение теряется. Образцы — `visitor/Category/Category.tsx`, `admin/Markers/Markers.tsx`. Обработчик формы: сначала токен (`if (!token) return;`), потом `setIsFormDisabled(true)`, разблокировка — в `finally`.

## Паттерн раздела админки

У лотов старые связи могут быть `null`: в `ExhibitAdmin` это допускается для категории, стиля и гончара. Список и форма не должны падать или молча выбирать первую запись: показывай пустой выбор. API получает пустую строку для незаполненной связи и отклоняет сохранение с 400; ошибка переключения активности видна в строке лота. В `ExhibitVisitor` стиль и гончар тоже допускают `null`: соответствующие разделы не рисуются, сводка показывает отсутствие данных.

«Благодарственные письма» используют только слайс `letters` для списка и локальное состояние формы: POST/PATCH/DELETE через `api.letters`, числовой `id` при редактировании заблокирован. `getLetters(token?)` с JWT возвращает все записи и имена файлов, без — активные с URL. Файлы размещаются отдельно в `static/letters/`, форма сохраняет их имена.

У комплектаций форма хранит исходный `name` отдельно: `updateComplectation(token, originalName, data)`. После правки поля запрос и DELETE идут по исходному ключу, список обновляется по нему же. Название менять можно; используемый в лотах ключ нельзя переименовать или удалить (409).

Список (`<Entity>.tsx`: таблица `.table` / `.table__row` / `.table__cell--span-N`) + `Modal` с формой (`<Entity>FormView.tsx` или `<Entity>Form.tsx`).
Слайс админки хранит `list`, `<entity>ToEdit` и `isExisting<Entity>Edited`. Отсюда два режима формы: «Создать/Очистить» и «Сохранить/Удалить». На время запроса форма блокируется через `inert={ isFormDisabled }`, результат показывается в `saveMessage`, который сбрасывается через 3 секунды.
Хорошие свежие образцы: `admin/CeramicStyles/*`, `admin/Potters/*`, `admin/Dictionary/*`, `admin/Markers/*`.

## Файлы и шаблоны документов

`/downloads` и `/documents` используют общий `visitor/Files` с `section`: он читает `api.files.getFiles(section)` и показывает загрузку, ошибку или пустой список. Списков материалов в `variables/` больше нет. `DownloadFile` расширяет базовый тип `File` полем `section`; `name` и непустой `thumbnail` приходят URL из API. Пустой `thumbnail` у документов показывает иконку DOCX из фронтового спрайта. Иконки остаются в `src/assets/icons`, скачиваемые материалы находятся в `static/files/` на бэкенде.

## Статьи (стили керамики, LNT-гончары, вещи с именем)

`GET /potters/:id` и `api.potters.getPotterById` возвращают `PotterArticle` (`id`, `name`, `article`), а не полный `Potter`. `LNTPotter` хранит именно этот тип. Фото, краткая биография, японское имя и флаги в этом ответе отсутствуют; в админке используется отдельный закрытый общий список гончаров.

- Структура данных: `article: { content: string (HTML), slides?: { filename, source?, caption? }[] }[]`. Флаг `showArticle` открывает статью публично.
- Админка: `<ArticleForm entity onChange slidesStorage={{ target, key, emptyKeyHint }} />`. Секции редактируются в tiptap (`RichTextEditor`), слайды загружаются drag'n'drop через `ArticleFormSlidesDropzone`.
- На сайте `<Article data=... />` → `ArticleSection` (HTML разбирается через `html-react-parser` + `htmlParserOptions`, который расставляет БЭМ-классы тегам) + `ArticleSlider` (swiper).
- Список источников: `htmlParserOptions` даёт `ul`/`ol` класс `list list--sources` (сетка до 4 колонок, `list.scss`), если ближайший предыдущий элемент — `<h3>` с текстом «Источники» или «Список источников» (регистр и двоеточие не важны). Классы в HTML статьи поставить нельзя (tiptap их выбрасывает), поэтому список узнаётся только по заголовку. Формат блока — в `.agents/specs/articles.md`, «Список источников статьи».
- Внешние слайды (URL, начинающийся с `http`) бэк не трогает. Локальные превращаются в `${STATIC_URL}/<раздел>/<key>/slides/<file>`.

## Одиночная картинка записи (словарь, тхумб и карта стиля)

`<ImageDropzone previewSrc filename mimeTypes onSelect onRemove />` (+ необязательные `label`, `rowClassName`, `previewFit` и `size` — точный размер в пикселях, проверяется при выборе файла через `createImageBitmap`) только выбирает файл, загружает его форма при сохранении: `api.uploads.uploadImage(token, target, file, { filename, key })` → имя файла в запись → сохранение записи. Так брошенные правки не оставляют файлов на сервере. Старую картинку удаляет бэкенд при сохранении записи. Образцы — `admin/Dictionary/DictionaryForm.tsx` (одна картинка) и `admin/CeramicStyles/CeramicStyleFormView.tsx` (две картинки в папке записи, выбранные файлы хранятся во View, поля рисует `CeramicStyleFormBasicInfo`). Там же og-картинка: в записи её нет, форма узнаёт её через `api.uploads.getOgImage` и после сохранения стиля загружает (`uploadOgImage`) или удаляет (`deleteOgImage`).

## Стили

- Методология БЭМ: `block__element--modifier`, desktop-first. Компонентные стили лежат рядом с компонентом, общие блоки — в `styles/`, подключаются через `styles/_index.scss`.
- Цвета, отступы, радиусы и z-index — только через CSS-переменные из `styles/variables.scss` (`var(--gap-16)`, `var(--text-muted)` и т.д.). Сырых hex и px-отступов в новом коде быть не должно.
- stylelint (`stylelint-config-clean-order`) проверяет порядок свойств. Если что-то поехало, `npx stylelint --fix`.

## Подводные камни

- `SITE_VERSION` (`variables.ts`) и `version` в `package.json` меняются вместе (сейчас 2.5.4).
- При новой публичной странице обновляем `public/llms.txt` и, если нужно, `Caddyfile`. `sitemap.xml` во фронте нет: его собирает из БД бэк (`back/src/controllers/sitemap.ts`), статичная страница попадает туда из `STATIC_PAGES`.
- `/api` в `public/robots.txt` не закрывать: контент страниц приходит из API уже в браузере, и без него Google при рендере видит пустую оболочку SPA. Скрытого API без токена не отдаёт.
- `Seo` рендерит только `<title>` — заголовок вкладки при переходах внутри SPA (сервер в них не участвует) и в админке. `description` и `og:*` в `Seo` не добавлять: их для поисковиков и соцсетей подставляет бэк, а React 19 не заменил бы тег из `index.html`, а добавил второй. Два `<title>` в `<head>` — нормально: React вставляет свой перед существующим, и браузер берёт первый.
- Мета-теги в `index.html` на проде переписывает бэк (`back/src/controllers/pages.ts`) для превью в мессенджерах. Заголовки `<Seo>` продублированы там и в `back/src/variables/staticPages.ts`: меняя `title` в `<Seo>`, правь и бэк. Описания страниц — только на бэке. Формат тегов (`<meta property="og:..." content="..." />` в одну строку) не менять, при переименовании или удалении тега — поправить `pages.ts`. В dev через Vite (:5173) этой подстановки нет.
- Маршрут админки `features` сейчас показывает `AdminCeramicStyles` — это заготовка под незаконченную фичу, пункт меню закомментирован.
- Имя папки `admin/Exbitions/` с опечаткой — это существующий путь, не «исправлять» его попутно.
