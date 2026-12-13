const assert = require('node:assert/strict');
const { once } = require('node:events');
const { after, before, beforeEach, mock, test } = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const KEY = 'fixture-secret-for-article-validation';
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

function copy(value) {
	return JSON.parse(JSON.stringify(value));
}
const ARTICLE = [
	{
		content: '<p>Текст</p>',
		slides: [
			{ filename: 'photo.webp', source: 'https://museum.example/item', caption: '<p>Подпись</p>' },
			{ filename: 'https://museum.example/photo.jpg' },
			{ filename: '', source: '', caption: '' },
		],
	},
	{ content: '' },
];

function style(overrides = {}) {
	return {
		name: 'known',
		title: 'Имари Арита',
		description: '',
		thumbnail: '',
		mapImage: '',
		showArticle: false,
		article: copy(ARTICLE),
		...overrides,
	};
}
function potter(overrides = {}) {
	return {
		id: 'known',
		name: 'Имя Мастера',
		japaneseName: '',
		lifeDates: '',
		photo: '',
		info: '',
		isLNT: false,
		showArticle: false,
		article: copy(ARTICLE),
		...overrides,
	};
}
let stores;
let writes;
let cleanup;
function query(read) {
	let required = false;
	const result = {
		select() { return result; },
		lean() { return result; },
		orFail() {
			required = true;
			return result;
		},
		then(resolve, reject) {
			return Promise.resolve().then(() => {
				const value = read();
				if (!value && required)
					throw new mongoose.Error.DocumentNotFoundError({});
				return copy(value);
			}).then(resolve, reject);
		},
	};
	return result;
}
function matches(row, filter) {
	return Object.entries(filter).every(([key, value]) => row[key] === value);
}
for (const name of ['style', 'potter']) {
	const Model = require(`../dist/models/${name}`).default;
	mock.method(Model, 'find', filter => query(() => stores[name].filter(row => matches(row, filter))));
	mock.method(Model, 'findOne', filter => query(() => stores[name].find(row => matches(row, filter)) ?? null));
	mock.method(Model, 'create', async (data) => {
		writes.push({ name, method: 'create' });
		const document = new Model(data);
		await document.validate();
		stores[name].push(copy(data));
		return document;
	});
	mock.method(Model, 'findOneAndUpdate', (filter, data) => query(() => {
		writes.push({ name, method: 'update' });
		const row = stores[name].find(row => matches(row, filter));
		if (!row)
			return null;
		Object.assign(row, copy(data));
		return row;
	}));
}
mock.method(require('../dist/utils/slides'), 'removeUnusedSlides', async () => {
	cleanup.push('slides');
});
mock.method(require('../dist/utils/images'), 'removeImage', async () => {
	cleanup.push('image');
});

beforeEach(() => {
	stores = {
		style: [
			style(),
		],
		potter: [
			potter(),
			potter({ id: 'tomimoto-kenkichi ' }),
		],
	};
	writes = [];
	cleanup = [];
});

const app = express();
app.use(express.json());
app.use('/api', require('../dist/routes').default);
app.use(require('../dist/middlewares/error-handler-celebrate').default);
app.use(require('../dist/middlewares/error-handler').default);

let server;
let url;
const token = jwt.sign({ _id: 'fixture-user' }, KEY, { expiresIn: '1h' });
before(async () => {
	server = app.listen(0, '127.0.0.1');
	await once(server, 'listening');
	url = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
	if (server)
		await new Promise((resolve) => { server.close(resolve); });
	mock.restoreAll();
});
async function request(route, method = 'GET', body) {
	const headers = { Authorization: `Bearer ${token}` };
	if (body !== undefined)
		headers['Content-Type'] = 'application/json';
	const response = await fetch(`${url}${route}`, {
		method,
		headers,
		body: body === undefined
			? undefined
			: JSON.stringify(body),
	});
	return { status: response.status, data: await response.json() };
}

for (const [route, name, key, reserved, payload, patchStatus] of [
	[
		'/ceramic-styles',
		'style',
		'name',
		'articles',
		style,
		200,
	],
	[
		'/potters',
		'potter',
		'id',
		'lnt',
		potter,
		201,
	],
]) {
	for (const method of ['POST', 'PATCH']) {
		test(`${route} ${method}: служебный ключ запрещён в любом регистре до записи`, async () => {
			const snapshot = copy(stores);
			for (const value of [
				reserved,
				reserved.toUpperCase(),
				reserved[0].toUpperCase() + reserved.slice(1),
			]) {
				const response = await request(method === 'POST'
					? route
					: `${route}/known`, method, payload({ [key]: value }));
				assert.equal(response.status, 400);
				assert.match(response.data.message, /служебным маршрутом/);
			}
			assert.deepEqual(stores, snapshot);
			assert.deepEqual(writes, []);
			assert.deepEqual(cleanup, []);
		});

		test(`${route} ${method}: неверная структура статьи и лишние поля отклоняются без побочных действий`, async () => {
			const snapshot = copy(stores);
			for (const invalid of [
				{ article: {} },
				{ article: null },
				{
					article: [null],
				},
				{
					article: [
						{ slides: [] },
					],
				},
				{
					article: [
						{ content: 123 },
					],
				},
				{
					article: [
						{ content: '', slides: 'not an array' },
					],
				},
				{
					article: [
						{
							content: '',
							slides: [{}],
						},
					],
				},
				{
					article: [
						{
							content: '',
							slides: [
								{ filename: 123 },
							],
						},
					],
				},
				{
					article: [
						{
							content: '',
							slides: [
								{ filename: '', caption: {} },
							],
						},
					],
				},
				{
					article: [
						{
							content: '',
							slides: [
								{ filename: '', source: [] },
							],
						},
					],
				},
				{
					article: [
						{ content: '', extra: true },
					],
				},
				{
					article: [
						{
							content: '',
							slides: [
								{ filename: '', extra: true },
							],
						},
					],
				},
				{ _id: 'unexpected' },
				{ showArticle: 'invalid' },
			]) {
				const body = method === 'POST'
					? payload(invalid)
					: invalid;
				assert.equal((await request(method === 'POST'
					? route
					: `${route}/known`, method, body)).status, 400, JSON.stringify(invalid));
			}
			assert.deepEqual(stores, snapshot);
			assert.deepEqual(writes, []);
			assert.deepEqual(cleanup, []);
		});
	}

	test(`${route}: полный объект формы и черновики редактора проходят POST/PATCH`, async () => {
		const created = await request(route, 'POST', payload({ [key]: 'new' }));
		assert.equal(created.status, 201);
		assert.equal(created.data[key], 'new');
		const updated = await request(`${route}/known`, 'PATCH', payload());
		assert.equal(updated.status, patchStatus);
		assert.deepEqual(updated.data.article, ARTICLE);
		assert.equal((await request(`${route}/known`, 'PATCH', { article: [] })).status, patchStatus);
		assert.deepEqual(stores[name][0].article, []);
	});

	test(`${route}: пустой PATCH и неполный POST запрещены, частичный PATCH сохраняет остальные поля`, async () => {
		const snapshot = copy(stores[name][0]);
		assert.equal((await request(route, 'POST', { description: '' })).status, 400);
		assert.equal((await request(`${route}/known`, 'PATCH', {})).status, 400);
		const patch = name === 'style'
			? { title: 'Имари Арита' }
			: { info: '<p>Новая биография</p>' };
		assert.equal((await request(`${route}/known`, 'PATCH', patch)).status, patchStatus);
		assert.deepEqual(stores[name][0], {
			...snapshot,
			...patch,
		});
	});

	test(`${route}: служебный GET остаётся доступным`, async () => {
		assert.equal((await request(`${route}/${reserved}`)).status, 200);
	});
}

test('Название стиля принимает русские слова с пробелами, ё и дефисами', async () => {
	for (const title of ['Имари Арита', 'Ки-сэто', 'Сэто Ё'])
		assert.equal((await request('/ceramic-styles/known', 'PATCH', { title })).status, 200);
	for (const title of [' ', 'Latin title', ' Арита', 'Арита '])
		assert.equal((await request('/ceramic-styles/known', 'PATCH', { title })).status, 400);
});

test('Исторический id гончара с конечным пробелом не меняется валидатором', async () => {
	const id = 'tomimoto-kenkichi ';
	const response = await request(`/potters/${encodeURIComponent(id)}`, 'PATCH', potter({ id }));
	assert.equal(response.status, 201);
	assert.equal(response.data.id, id);
});
