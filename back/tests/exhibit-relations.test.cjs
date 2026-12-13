const assert = require('node:assert/strict');
const { once } = require('node:events');
const { after, before, beforeEach, mock, test } = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const KEY = 'fixture-secret-for-exhibit-relations';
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

const models = Object.fromEntries([
	'category',
	'style',
	'potter',
	'exhibit',
	'complectation',
].map(name => [name, require(`../dist/models/${name}`).default]));
const Exhibit = models.exhibit;
const ids = {
	category: '507f1f77bcf86cd799439011',
	style: '507f1f77bcf86cd799439012',
	potter: '507f1f77bcf86cd799439013',
	freeStyle: '507f1f77bcf86cd799439014',
	freePotter: '507f1f77bcf86cd799439015',
	missing: '507f1f77bcf86cd799439099',
};
let stores;
let writes;

function copy(value) {
	return JSON.parse(JSON.stringify(value));
}
function matches(document, filter) {
	return Object.entries(filter).every(([key, value]) => String(document[key]) === String(value));
}
function project(document, selection) {
	const output = copy(document);
	if (!selection)
		return output;
	const fields = typeof selection === 'string'
		? Object.fromEntries(selection.split(/\s+/).map(field => [
				field.replace(/^-/, ''),
				field.startsWith('-')
					? 0
					: 1,
			]))
		: selection;
	const inclusive = Object.values(fields).includes(1);
	return Object.fromEntries(Object.entries(output).filter(([key]) => inclusive
		? fields[key] === 1
		: fields[key] !== 0));
}
function populate(document, populations) {
	const result = copy(document);
	for (const { path, select } of populations) {
		if (result[path] === undefined)
			continue;
		const linked = stores[path].find(row => row._id === result[path]);
		result[path] = linked
			? project(linked, select)
			: null;
	}
	return result;
}
function query(read, initialSelection) {
	let selection = initialSelection;
	let populations = [];
	let required = false;
	const result = {
		select(fields) {
			selection = fields;
			return result;
		},
		lean() { return result; },
		populate(fields) {
			populations = fields;
			return result;
		},
		orFail() {
			required = true;
			return result;
		},
		then(resolve, reject) {
			return Promise.resolve().then(() => {
				const value = read();
				if (!value && required)
					throw new mongoose.Error.DocumentNotFoundError({});
				function prepare(document) {
					return populate(project(document, selection), populations);
				}
				return Array.isArray(value)
					? value.map(prepare)
					: value && prepare(value);
			}).then(resolve, reject);
		},
	};
	return result;
}

// Только хранилище заменено фикстурами; маршруты, Joi, схемы Mongoose и контроллеры настоящие.
for (const [name, Model] of Object.entries(models)) {
	mock.method(Model, 'find', (filter = {}, selection) => query(() => stores[name].filter(row => matches(row, filter)), selection));
	mock.method(Model, 'findOne', (filter, selection) => query(() => stores[name].find(row => matches(row, filter)) ?? null, selection));
	mock.method(Model, 'findOneAndDelete', filter => query(() => {
		writes.push({ operation: 'delete', name });
		const index = stores[name].findIndex(row => matches(row, filter));
		return index < 0
			? null
			: stores[name].splice(index, 1)[0];
	}));
}
mock.method(models.exhibit, 'exists', async filter => stores.exhibit.find(row => matches(row, filter)) ?? null);
mock.method(models.exhibit, 'create', async (data) => {
	writes.push({
		operation: 'create',
		data: copy(data),
	});
	const document = new Exhibit(data);
	await document.validate();
	stores.exhibit.push(copy(data));
	return {
		async populate(fields) { return populate(data, fields); },
	};
});
mock.method(models.exhibit, 'findOneAndUpdate', (filter, data) => query(() => {
	writes.push({
		operation: 'update',
		data: copy(data),
	});
	const row = stores.exhibit.find(row => matches(row, filter));
	if (!row)
		return null;
	Object.assign(row, copy(data));
	return row;
}));

function payload(overrides = {}) {
	return {
		id: 10,
		name: 'Тестовая керамическая чаша',
		category: 'bowls',
		style: 'known',
		potter: 'known',
		images: [],
		additionalImages: [],
		thumbnail: 'thumb.jpg',
		description: '',
		complectation: [],
		preservation: '',
		isActive: true,
		...overrides,
	};
}
beforeEach(() => {
	writes = [];
	stores = {
		category: [
			{ _id: ids.category, name: 'bowls', title: 'Чаши' },
		],
		style: [
			{
				_id: ids.style,
				name: 'known',
				title: 'Стиль',
				description: '',
				mapImage: 'map.svg',
				showArticle: false,
			},
			{ _id: ids.freeStyle, name: 'free', title: 'Свободный' },
		],
		potter: [
			{
				_id: ids.potter,
				id: 'known',
				name: 'Гончар',
				photo: 'photo.webp',
				info: 'Биография',
				showArticle: false,
				article: [
					{ content: 'Черновик' },
				],
			},
			{ _id: ids.freePotter, id: 'free', name: 'Свободный' },
		],
		exhibit: [
			{
				...payload(),
				category: ids.category,
				style: ids.style,
				potter: ids.potter,
			},
		],
		complectation: [],
	};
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
	if (body)
		headers['Content-Type'] = 'application/json';
	const response = await fetch(`${url}${route}`, { method, headers, body: body && JSON.stringify(body) });
	return { status: response.status, data: await response.json() };
}

for (const [field, title] of [
	['category', 'категория'],
	['style', 'стиль'],
	['potter', 'гончар'],
]) {
	for (const method of ['POST', 'PATCH']) {
		test(`${method} лота: несуществующая связь ${field} отклоняется без записи`, async () => {
			const before = copy(stores.exhibit);
			for (const isActive of [true, false]) {
				const response = await request(method === 'POST'
					? '/exhibits/'
					: '/exhibits/10', method, payload({ [field]: 'missing', isActive }));
				assert.equal(response.status, 400);
				assert.match(response.data.message.toLowerCase(), new RegExp(title));
			}
			assert.deepEqual(writes, []);
			assert.deepEqual(stores.exhibit, before);
		});
	}
}

test('Создание и обновление лота сохраняют найденные ObjectId и возвращают связанные записи', async () => {
	const created = await request('/exhibits/', 'POST', payload({ id: 11 }));
	assert.equal(created.status, 201);
	assert.equal(created.data.category.name, 'bowls');
	assert.equal(created.data.style.name, 'known');
	assert.equal(created.data.potter.id, 'known');
	const updated = await request('/exhibits/10', 'PATCH', payload({ name: 'Обновлённая керамическая чаша' }));
	assert.equal(updated.status, 200);
	assert.equal(updated.data.name, 'Обновлённая керамическая чаша');
	for (const write of writes) {
		assert.equal(write.data.category, ids.category);
		assert.equal(write.data.style, ids.style);
		assert.equal(write.data.potter, ids.potter);
	}
	assert.equal((await request('/exhibits/99', 'PATCH', payload())).status, 404);
});

for (const [route, field] of [
	['/ceramic-styles', 'style'],
	['/potters', 'potter'],
]) {
	for (const isActive of [true, false]) {
		test(`${route}: связь с ${isActive ? 'активным' : 'неактивным'} лотом запрещает удаление`, async () => {
			stores.exhibit[0].isActive = isActive;
			const before = copy(stores[field]);
			const response = await request(`${route}/known`, 'DELETE');
			assert.equal(response.status, 409);
			assert.deepEqual(stores[field], before);
			assert.deepEqual(writes, []);
		});
	}
	test(`${route}: свободную запись можно удалить, неизвестная возвращает 404`, async () => {
		assert.equal((await request(`${route}/free`, 'DELETE')).status, 200);
		assert.equal(stores[field].length, 1);
		assert.equal((await request(`${route}/missing`, 'DELETE')).status, 404);
		assert.equal(stores[field].length, 1);
	});
}

for (const value of [null, undefined, ids.missing]) {
	test(`Публичная карточка без связей (${String(value)}) доступна без 500`, async () => {
		stores.exhibit[0].style = value;
		stores.exhibit[0].potter = value;
		const response = await request('/exhibits/10');
		assert.equal(response.status, 200);
		assert.equal(response.data.style, null);
		assert.equal(response.data.potter, null);
		assert.equal(response.data.name, payload().name);
		stores.exhibit[0].isActive = false;
		assert.equal((await request('/exhibits/10')).status, 404);
	});
}

test('Административный список сохраняет лот с отсутствующими связями для исправления', async () => {
	for (const key of ['category', 'style', 'potter'])
		delete stores.exhibit[0][key];
	const response = await request('/exhibits/');
	assert.equal(response.status, 200);
	assert.equal(response.data[0].category, null);
	assert.equal(response.data[0].style, null);
	assert.equal(response.data[0].potter, null);
});

test('Исправление отсутствующей связи работает, включение лота без исправления отклоняется', async () => {
	delete stores.exhibit[0].potter;
	stores.exhibit[0].isActive = false;
	assert.equal((await request('/exhibits/10', 'PATCH', payload({ potter: '' }))).status, 400);
	assert.equal(writes.length, 0);
	assert.equal((await request('/exhibits/10', 'PATCH', payload())).status, 200);
	assert.equal(stores.exhibit[0].potter, ids.potter);
});

test('Схема лота требует связи без жёстко заданных ObjectId по умолчанию', async () => {
	const data = payload();
	delete data.category;
	delete data.style;
	delete data.potter;
	const document = new Exhibit(data);
	await assert.rejects(document.validate(), (error) => {
		for (const key of ['category', 'style', 'potter']) {
			assert.ok(error.errors[key]);
			assert.equal(document[key], undefined);
		}
		return true;
	});
});
