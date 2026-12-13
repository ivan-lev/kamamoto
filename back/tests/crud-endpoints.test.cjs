const assert = require('node:assert/strict');
const { once } = require('node:events');
const { after, before, beforeEach, mock, test } = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const KEY = 'fixture-secret-for-crud-tests';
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

// Хранилище в памяти; маршруты, JWT, Joi и обработка ошибок работают как в приложении.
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
				if (required && !value)
					throw new mongoose.Error.DocumentNotFoundError({});
				return copy(value);
			}).then(resolve, reject);
		},
	};
	return result;
}

const stores = {};
function matches(row, filter) {
	return Object.entries(filter).every(([key, value]) => row[key] === value);
}

for (const [name, key] of [
	['letter', 'id'],
	['file', 'id'],
	['complectation', 'name'],
	['term', 'id'],
]) {
	const Model = require(`../dist/models/${name}`).default;
	mock.method(Model, 'find', filter => query(() => stores[name].filter(row => matches(row, filter))));
	mock.method(Model, 'findOne', filter => query(() => stores[name].find(row => matches(row, filter)) ?? null));
	mock.method(Model, 'create', async (data) => {
		const document = new Model(data);
		await document.validate();
		if (stores[name].some(row => row[key] === data[key]))
			throw new mongoose.mongo.MongoServerError({ message: 'duplicate', code: 11000 });
		stores[name].push(copy(data));
		return document;
	});
	mock.method(Model, 'findOneAndUpdate', (filter, data) => query(() => {
		const index = stores[name].findIndex(row => matches(row, filter));
		if (index < 0)
			return null;
		if (stores[name].some((row, i) => i !== index && row[key] === data[key]))
			throw new mongoose.mongo.MongoServerError({ message: 'duplicate', code: 11000 });
		stores[name][index] = {
			...stores[name][index],
			...copy(data),
		};
		return stores[name][index];
	}));
	mock.method(Model, 'findOneAndDelete', filter => query(() => {
		const index = stores[name].findIndex(row => matches(row, filter));
		return index < 0
			? null
			: stores[name].splice(index, 1)[0];
	}));
}
mock.method(require('../dist/models/exhibit').default, 'exists', async ({ complectation }) => {
	return complectation === 'used'
		? { _id: 'fixture-exhibit' }
		: null;
});

const app = express();
app.use(express.json());
app.use('/api', require('../dist/routes').default);
app.get('/files/:filename', require('../dist/controllers/files').files.redirectLegacyFile);
app.use(require('../dist/middlewares/error-handler-celebrate').default);
app.use(require('../dist/middlewares/error-handler').default);

let server;
let url;
const token = jwt.sign({ _id: 'fixture-user' }, KEY, { expiresIn: '1h' });

before(async () => {
	mock.method(console, 'error', () => {});
	server = app.listen(0, '127.0.0.1');
	await once(server, 'listening');
	url = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
	if (server)
		await new Promise((resolve) => { server.close(resolve); });
	mock.restoreAll();
});
beforeEach(() => {
	stores.term = [
		{
			id: 'fixture',
			title: 'Термин',
			definition: 'Описание',
			letter: 'т',
			image: '',
		},
	];
	for (const name of ['letter', 'file']) {
		stores[name] = [
			{
				id: 1,
				name: `${name}.pdf`,
				thumbnail: `${name}.webp`,
				description: name,
				isActive: true,
			},
			{
				id: 2,
				name: 'hidden.pdf',
				thumbnail: 'hidden.webp',
				description: 'hidden',
				isActive: false,
			},
		];
	}
	for (const file of stores.file)
		file.section = 'downloads';
	stores.complectation = [
		{ name: 'old', title: 'Старое' },
		{ name: 'other', title: 'Другое' },
		{ name: 'used', title: 'Используется' },
	];
});

async function request(route, method = 'GET', body, auth = token) {
	const headers = {};
	if (auth)
		headers.Authorization = `Bearer ${auth}`;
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

for (const [route, name] of [
	['/letters', 'letter'],
	['/files', 'file'],
]) {
	test(`${route}: публичные активные файлы и административный список разделены`, async () => {
		const anonymous = await request(route, 'GET', undefined, null);
		assert.equal(anonymous.status, 200);
		assert.equal(anonymous.data.length, 1);
		assert.equal(anonymous.data[0].name, `http://fixture:3000/static${route}/${name}.pdf`);
		assert.equal(anonymous.data[0].thumbnail, `http://fixture:3000/static${route}/${name}.webp`);
		const admin = await request(route);
		assert.equal(admin.data.length, 2);
		assert.equal(admin.data[0].name, `${name}.pdf`);
		assert.equal((await request(route, 'GET', undefined, 'broken')).status, 401);
	});

	test(`${route}: POST принимает thumbnail, отклоняет старое поле и дубликат`, async () => {
		const data = { ...stores[name][0], id: 3 };
		const created = await request(route, 'POST', data);
		assert.equal(created.status, 201);
		assert.deepEqual(created.data, data);
		assert.equal((await request(`${route}/3`, 'PATCH', created.data)).status, 200);
		assert.equal(stores[name].length, 3);
		assert.equal((await request(route, 'POST', data)).status, 409);
		const { thumbnail, ...oldData } = data;
		assert.equal((await request(route, 'POST', { ...oldData, id: 4, preview: thumbnail })).status, 400);
		assert.equal(stores[name].length, 3);
	});

	test(`${route}: PATCH использует числовой id пути, не изменяет соседнюю запись`, async () => {
		const other = copy(stores[name][0]);
		const data = { ...stores[name][1], description: 'Обновлено' };
		const response = await request(`${route}/2`, 'PATCH', data);
		assert.equal(response.status, 200);
		assert.equal(response.data.description, 'Обновлено');
		assert.deepEqual(stores[name][0], other);
		assert.equal(stores[name][1].description, 'Обновлено');
		// /files не должен писать в letters и наоборот.
		assert.equal(stores[name === 'file'
			? 'letter'
			: 'file'][1].description, 'hidden');
	});

	test(`${route}: неверный id — 400, неизвестный — 404, изменений нет`, async () => {
		const snapshot = copy(stores[name]);
		for (const id of ['abc', '-1', '1.5']) {
			assert.equal((await request(`${route}/${id}`, 'PATCH', snapshot[0])).status, 400);
			assert.equal((await request(`${route}/${id}`, 'DELETE')).status, 400);
		}
		assert.equal((await request(`${route}/99`, 'PATCH', snapshot[0])).status, 404);
		assert.equal((await request(`${route}/99`, 'DELETE')).status, 404);
		assert.deepEqual(stores[name], snapshot);
	});

	test(`${route}: DELETE возвращает id и удаляет только выбранную запись`, async () => {
		const response = await request(`${route}/2`, 'DELETE');
		assert.equal(response.status, 200);
		assert.equal(response.data.id, 2);
		assert.deepEqual(stores[name].map(row => row.id), [1]);
	});

	test(`${route}: изменение без JWT запрещено`, async () => {
		const snapshot = copy(stores[name]);
		for (const method of ['POST', 'PATCH', 'DELETE']) {
			assert.equal((await request(method === 'POST'
				? route
				: `${route}/1`, method, snapshot[0], null)).status, 401);
		}
		assert.deepEqual(stores[name], snapshot);
	});
}

test('Комплектация: PATCH переименовывает запись из пути и сохраняет соседние', async () => {
	const response = await request('/complectation/old', 'PATCH', { name: 'new', title: 'Новое' });
	assert.equal(response.status, 200);
	assert.equal(response.data.name, 'new');
	assert.deepEqual(stores.complectation.map(row => row.name), ['new', 'other', 'used']);
});

test('Комплектация: неизвестный ключ не обновляет запись с именем из body', async () => {
	const snapshot = copy(stores.complectation);
	assert.equal((await request('/complectation/missing', 'PATCH', { name: 'other', title: 'Новое' })).status, 404);
	assert.deepEqual(stores.complectation, snapshot);
});

test('Комплектация: DELETE проверяет params и работает без body', async () => {
	const response = await request('/complectation/old', 'DELETE');
	assert.equal(response.status, 200);
	assert.deepEqual(response.data, { name: 'old' });
	assert.deepEqual(stores.complectation.map(row => row.name), ['other', 'used']);
	assert.equal((await request('/complectation/missing', 'DELETE')).status, 404);
});

test('Комплектация: используемый ключ защищён, заголовок можно изменить', async () => {
	assert.equal((await request('/complectation/used', 'PATCH', { name: 'new', title: 'Новое' })).status, 409);
	assert.equal((await request('/complectation/used', 'DELETE')).status, 409);
	assert.equal(stores.complectation[2].name, 'used');
	assert.equal((await request('/complectation/used', 'PATCH', { name: 'used', title: 'Новое' })).status, 200);
});

test('Комплектация: конфликт имени — 409, неполные данные — 400', async () => {
	assert.equal((await request('/complectation/old', 'PATCH', { name: 'other', title: 'Новое' })).status, 409);
	assert.equal((await request('/complectation/old', 'PATCH', { name: 'new' })).status, 400);
	assert.equal(stores.complectation[0].name, 'old');
});

test('Файлы: разделы фильтруются на бэкенде, скрытые документы не публикуются', async () => {
	stores.file[1].section = 'documents';
	stores.file[1].thumbnail = '';
	assert.deepEqual((await request('/files?section=documents', 'GET', undefined, null)).data, []);
	const admin = await request('/files?section=documents');
	assert.equal(admin.data.length, 1);
	assert.equal(admin.data[0].thumbnail, '');
	stores.file[1].isActive = true;
	const publicDocuments = await request('/files?section=documents', 'GET', undefined, null);
	assert.equal(publicDocuments.data.length, 1);
	assert.equal(publicDocuments.data[0].thumbnail, '');
	const downloads = await request('/files?section=downloads', 'GET', undefined, null);
	assert.equal(downloads.data.length, 1);
	assert.equal(downloads.data[0].id, 1);
	assert.equal((await request('/files?section=unknown')).status, 400);
});

test('Файлы: документы без превью допустимы, раздел обязателен; схема писем не меняется', async () => {
	const data = {
		...stores.file[0],
		id: 3,
		section: 'documents',
		thumbnail: '',
	};
	assert.equal((await request('/files', 'POST', data)).status, 201);
	const { section, ...withoutSection } = data;
	assert.equal((await request('/files', 'POST', { ...withoutSection, id: 4 })).status, 400);
	assert.equal((await request('/files', 'POST', { ...data, id: 4, section: 'unknown' })).status, 400);
	assert.equal((await request('/files', 'POST', { ...data, id: 4, section: 'downloads' })).status, 400);
	assert.equal((await request('/letters', 'POST', data)).status, 400);
});

test('Старые ссылки /files перенаправляются на статику бэкенда', async () => {
	const response = await fetch(`${url.replace('/api', '')}/files/kamamoto-logo.png`, { redirect: 'manual' });
	assert.equal(response.status, 301);
	assert.equal(response.headers.get('location'), 'http://fixture:3000/static/files/kamamoto-logo.png');
});

test('Термины: POST сохраняет 201, PATCH возвращает 200 и обновлённый JSON', async () => {
	const created = await request('/terms/', 'POST', { ...stores.term[0], id: 'new' });
	assert.equal(created.status, 201);
	assert.equal(created.data.id, 'new');
	const data = { ...stores.term[0], definition: 'Обновлённое определение' };
	const updated = await request('/terms/fixture', 'PATCH', data);
	assert.equal(updated.status, 200);
	assert.deepEqual(updated.data, data);
	assert.equal(stores.term[1].definition, 'Описание');
	assert.equal((await request('/terms/missing', 'PATCH', data)).status, 404);
});
