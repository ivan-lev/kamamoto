const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const { after, before, mock, test } = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const KEY = 'fixture-secret-for-public-access-tests';

// Конфигурация подменена до импорта приложения: тесты не читают .env и не подключаются к БД.
require.cache[require.resolve('../dist/config')] = {
	exports: {
		JWT_KEY: KEY,
		NODE_ENV: 'development',
		BASE_URL: 'http://fixture',
		PORT: '3000',
		STATIC_URL: 'static',
	},
};
require.cache[require.resolve('dotenv/config')] = { exports: {} };

const fixtures = {
	style: [
		{
			name: 'published',
			title: 'Опубликовано',
			showArticle: true,
			thumbnail: 'thumb.webp',
			article: [
				{ content: 'Публичная статья', slides: [] },
			],
		},
		{
			name: 'draft',
			title: 'Черновик',
			showArticle: false,
			thumbnail: 'draft.webp',
			article: [
				{ content: 'СЕКРЕТНЫЙ ЧЕРНОВИК', slides: [] },
			],
		},
	],
	potter: [
		{
			id: 'published',
			_id: 'fixture-document',
			name: 'Мастер',
			japaneseName: '陶工',
			lifeDates: '1900–1980',
			info: 'Краткая биография',
			internalNotes: 'Непубличное поле фикстуры',
			isLNT: true,
			showArticle: true,
			photo: 'photo.webp',
			article: [
				{
					content: 'Публичная статья',
					slides: [
						{ filename: 'local.webp', source: 'https://museum.example/item', caption: 'Подпись' },
						{ filename: 'https://museum.example/remote.webp' },
						{ filename: '' },
						{ filename: '   ' },
					],
				},
				{ content: 'Блок без слайдов' },
			],
		},
		{
			id: 'draft',
			name: 'Черновик',
			isLNT: true,
			showArticle: false,
			photo: 'draft.webp',
			info: 'Публичная биография',
			article: [
				{ content: 'СЕКРЕТНЫЙ ЧЕРНОВИК', slides: [] },
			],
		},
		{
			id: 'unmarked',
			name: 'Без отметки публикации',
			isLNT: false,
			article: [
				{ content: 'СЕКРЕТНЫЙ ЧЕРНОВИК', slides: [] },
			],
		},
		{
			id: 'empty',
			name: 'Пустая статья',
			isLNT: false,
			showArticle: true,
		},
	],
	meibutsu: [
		{
			id: 'published',
			name: 'Вещь',
			showArticle: true,
			photo: 'photo.webp',
			article: [
				{ content: 'Публичная статья', slides: [] },
			],
		},
		{
			id: 'draft',
			name: 'Черновик',
			showArticle: false,
			photo: 'draft.webp',
			article: [
				{ content: 'СЕКРЕТНЫЙ ЧЕРНОВИК', slides: [] },
			],
		},
	],
	japaneseOrganisation: [
		{
			id: 'published',
			title: 'Опубликовано',
			showArticle: true,
			image: 'image.webp',
			description: 'Публичное описание',
		},
		{
			id: 'draft',
			title: 'Черновик',
			showArticle: false,
			image: 'draft.webp',
			description: 'СЕКРЕТНЫЙ ЧЕРНОВИК',
		},
	],
	category: [
		{ name: 'bowls', title: 'чаши', thumbnail: 'bowls.webp' },
	],
	term: [
		{
			id: 'anagama',
			title: 'Анагама',
			letter: 'а',
			image: 'anagama.webp',
			definition: 'Печь',
		},
	],
	complectation: [],
};

function copy(value) {
	return JSON.parse(JSON.stringify(value));
}

function project(document, selection) {
	if (!selection)
		return copy(document);
	const fields = typeof selection === 'string'
		? Object.fromEntries(selection.split(/\s+/).map((field) => {
				return [
					field.replace(/^-/, ''),
					field.startsWith('-')
						? 0
						: 1,
				];
			}))
		: selection;
	const inclusive = Object.values(fields).includes(1);
	return Object.fromEntries(Object.entries(copy(document)).filter(([key]) => {
		return inclusive
			? fields[key] === 1
			: fields[key] !== 0;
	}));
}

// Подмена только хранилища. Express, маршруты, JWT, контроллеры и их проекции — настоящие.
function query(value, initialSelection) {
	let selection = initialSelection;
	let population = [];
	const result = {
		select(fields) {
			selection = fields;
			return result;
		},
		lean() { return result; },
		populate(fields) {
			population = fields;
			return result;
		},
		orFail() {
			if (value === null)
				throw new mongoose.Error.DocumentNotFoundError({});
			return result;
		},
		then(resolve, reject) {
			function prepare(document) {
				const output = project(document, selection);
				for (const item of population) {
					if (output[item.path])
						output[item.path] = project(output[item.path], item.select);
				}
				return output;
			}
			const output = Array.isArray(value)
				? value.map(prepare)
				: (value && prepare(value));
			return Promise.resolve(output).then(resolve, reject);
		},
	};
	return result;
}

function stubModel(model, documents) {
	mock.method(model, 'find', (filter = {}, selection) => {
		return query(documents.filter(doc => Object.entries(filter).every(([key, value]) => doc[key] === value)), selection);
	});
	mock.method(model, 'findOne', (filter, selection) => {
		return query(documents.find(doc => Object.entries(filter).every(([key, value]) => doc[key] === value)) ?? null, selection);
	});
}

for (const name of [
	'style',
	'potter',
	'meibutsu',
	'category',
	'term',
	'complectation',
])
	stubModel(require(`../dist/models/${name}`).default, fixtures[name]);
const organisations = require('../dist/models/japaneseOrganisation');

stubModel(organisations.JapaneseExhibition, fixtures.japaneseOrganisation);
stubModel(organisations.JapaneseSociety, fixtures.japaneseOrganisation);
stubModel(require('../dist/models/exhibit').default, [
	{
		id: 7,
		isActive: true,
		images: [],
		additionalImages: [],
		complectation: [],
		style: {
			name: 'draft',
			title: 'Стиль',
			mapImage: '',
			showArticle: false,
		},
		potter: fixtures.potter[1],
	},
]);

const app = express();
app.use('/api', require('../dist/routes').default);
app.get('/lnt-potters/:id', require('../dist/controllers/pages').pages.renderPage);
app.use(require('../dist/middlewares/error-handler').default);

let server;
let url;
const validToken = jwt.sign({ _id: 'fixture-user' }, KEY, { expiresIn: '1h' });
const expiredToken = jwt.sign({ _id: 'fixture-user' }, KEY, { expiresIn: -1 });

before(async () => {
	mock.method(console, 'error', () => {});
	mock.method(fs, 'readFile', async () => '<html><head><title>Fixture</title></head><body></body></html>');
	mock.method(require('../dist/utils/ogImage'), 'getOgImage', async () => 'https://fixture.example/og.webp');
	server = app.listen(0, '127.0.0.1');
	await once(server, 'listening');
	url = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
	if (server)
		await new Promise((resolve) => { server.close(resolve); });
	mock.restoreAll();
});

async function request(route, headers = {}) {
	const response = await fetch(`${url}${route}`, { headers });
	const text = await response.text();
	return {
		status: response.status,
		text,
		data: text
			? JSON.parse(text)
			: null,
	};
}

for (const route of ['/ceramic-styles/', '/potters/', '/meibutsu/']) {
	test(`${route}: только JWT открывает общий список и черновик`, async () => {
		for (const headers of [
			{},
			{ Authorization: 'Bearer broken' },
			{ Authorization: `Bearer ${expiredToken}` },
		]) {
			const response = await request(route, headers);
			assert.equal(response.status, 401);
			assert.doesNotMatch(response.text, /СЕКРЕТНЫЙ/);
		}
		const authorized = await request(route, { Authorization: `Bearer ${validToken}` });
		assert.equal(authorized.status, 200);
		assert.match(authorized.text, /СЕКРЕТНЫЙ ЧЕРНОВИК/);
		assert.ok(authorized.data.some(doc => doc.thumbnail === 'draft.webp' || doc.photo === 'draft.webp'));
	});
}

for (const route of ['/ceramic-styles/articles', '/potters/lnt', '/meibutsu/articles']) {
	test(`${route}: публичный список не раскрывает черновики`, async () => {
		const response = await request(route);
		assert.equal(response.status, 200);
		assert.equal(response.data.length, 1);
		assert.doesNotMatch(response.text, /draft|СЕКРЕТНЫЙ|article/);
	});
}

for (const root of ['/ceramic-styles', '/potters', '/meibutsu']) {
	test(`${root}: прямой адрес черновика возвращает 404`, async () => {
		const response = await request(`${root}/draft`);
		assert.equal(response.status, 404);
		assert.doesNotMatch(response.text, /СЕКРЕТНЫЙ/);
		assert.equal((await request(`${root}/published`)).status, 200);
	});
}

for (const route of ['/japanese-exhibitions/', '/japanese-societies/']) {
	test(`${route}: без JWT только опубликованное, с JWT исходные данные`, async () => {
		const anonymous = await request(route);
		assert.equal(anonymous.status, 200);
		assert.equal(anonymous.data.length, 1);
		assert.match(anonymous.data[0].image, /^http:\/\/fixture:3000\/static\//);
		const authorized = await request(route, { Authorization: `Bearer ${validToken}` });
		assert.equal(authorized.data.length, 2);
		assert.equal(authorized.data[0].image, 'image.webp');
		for (const token of ['broken', expiredToken])
			assert.equal((await request(route, { Authorization: `Bearer ${token}` })).status, 401);
	});
}

for (const [route, raw] of [
	['/categories/', 'bowls.webp'],
	['/terms/', 'anagama.webp'],
]) {
	test(`${route}: формат файла определяется JWT`, async () => {
		const anonymous = await request(route);
		assert.equal(anonymous.status, 200);
		const publicItem = route === '/terms/'
			? anonymous.data[0].terms[0]
			: anonymous.data[0];
		assert.match(publicItem.image ?? publicItem.thumbnail, /^http:\/\/fixture:3000\/static\//);
		const authorized = await request(route, { Authorization: `Bearer ${validToken}` });
		const adminItem = route === '/terms/'
			? authorized.data[0].terms[0]
			: authorized.data[0];
		assert.equal(adminItem.image ?? adminItem.thumbnail, raw);
		for (const token of ['broken', expiredToken])
			assert.equal((await request(route, { Authorization: `Bearer ${token}` })).status, 401);
	});
}

test('Карточка лота не раскрывает статью связанного гончара, биография доступна', async () => {
	const response = await request('/exhibits/7');
	assert.equal(response.status, 200);
	assert.equal(response.data.potter.info, 'Публичная биография');
	assert.equal(response.data.potter.showArticle, false);
	assert.equal(Object.hasOwn(response.data.potter, 'article'), false);
	assert.doesNotMatch(response.text, /СЕКРЕТНЫЙ/);
});

test('Статья гончара возвращает только id, name, article и корректные пути слайдов', async () => {
	const snapshot = copy(fixtures.potter[0]);
	const response = await request('/potters/published');
	assert.equal(response.status, 200);
	assert.deepEqual(Object.keys(response.data).sort(), ['article', 'id', 'name']);
	assert.equal(response.data.id, 'published');
	assert.equal(response.data.name, 'Мастер');
	assert.deepEqual(response.data.article[0].slides, [
		{ filename: 'http://fixture:3000/static/potters/published/slides/local.webp', source: 'https://museum.example/item', caption: 'Подпись' },
		{ filename: 'https://museum.example/remote.webp' },
		{ filename: '' },
		{ filename: '   ' },
	]);
	assert.deepEqual(response.data.article[1], { content: 'Блок без слайдов' });
	assert.deepEqual(fixtures.potter[0], snapshot);
	assert.deepEqual((await request('/potters/published')).data, response.data);
});

test('Черновик, отсутствие публикации и неизвестный гончар дают одинаковый 404', async () => {
	for (const id of ['draft', 'unmarked', 'missing']) {
		const response = await request(`/potters/${id}`);
		assert.equal(response.status, 404);
		assert.equal(typeof response.data.message, 'string');
		assert.doesNotMatch(response.text, /СЕКРЕТНЫЙ|article|photo/);
	}
});

test('HTML статьи гончара следует той же видимости, что и API', async () => {
	for (const [id, status] of [
		['published', 200],
		['draft', 404],
		['unmarked', 404],
		['missing', 404],
	]) {
		const response = await fetch(`${url.replace('/api', '')}/lnt-potters/${id}`);
		assert.equal(response.status, status);
		const html = await response.text();
		if (status === 200)
			assert.match(html, /<title>Камамото: гончар Мастер<\/title>/);
	}
});

test('У старой опубликованной записи без article возвращается пустой массив', async () => {
	const response = await request('/potters/empty');
	assert.equal(response.status, 200);
	assert.deepEqual(response.data, { id: 'empty', name: 'Пустая статья', article: [] });
});
