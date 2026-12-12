const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const vm = require('node:vm');

const SKILLS_DIR = path.resolve(__dirname, '..');
const fixtures = require('./fixtures/articles.json');

function copy(value) {
	return JSON.parse(JSON.stringify(value));
}

function matches(document, filter) {
	return Object.entries(filter).every(function ([key, expected]) {
		if (expected && typeof expected === 'object' && '$size' in expected)
			return Array.isArray(document[key]) && document[key].length === expected.$size;
		if (expected && typeof expected === 'object' && '$exists' in expected)
			return Object.hasOwn(document, key) === expected.$exists;
		return isDeepStrictEqual(document[key], expected);
	});
}

// Выполняем исходные mongosh-скрипты с подменёнными БД и файлами: реальные данные недоступны.
function runMongo(script, { collection = 'meibutsus', documents = [fixtures.published], env = {}, files = {}, beforeUpdate } = {}) {
	const stored = copy(documents);
	const output = [];
	let writes = 0;
	let exitCode = 0;
	const fakeCollection = {
		find() {
			return { toArray: function () { return copy(stored); } };
		},
		findOne(filter) {
			return copy(stored.find(function (doc) { return matches(doc, copy(filter)); }) ?? null);
		},
		updateOne(filter, update) {
			if (beforeUpdate)
				beforeUpdate(stored);
			const doc = stored.find(function (item) { return matches(item, copy(filter)); });
			if (!doc)
				return { matchedCount: 0 };
			Object.assign(doc, copy(update.$set));
			writes++;
			return { matchedCount: 1 };
		},
		insertOne(doc) {
			stored.push(copy(doc));
			writes++;
		},
		countDocuments() {
			return stored.length;
		},
	};
	const quitSignal = {};
	const context = {
		process: { env: copy(env) },
		require: function (name) {
			assert.equal(name, 'fs');
			return {
				existsSync: function (file) { return Object.hasOwn(files, file); },
				readFileSync: function (file) {
					assert.ok(Object.hasOwn(files, file), `Неожиданное чтение: ${file}`);
					return files[file];
				},
			};
		},
		db: {
			getCollection: function (name) {
				assert.equal(name, collection);
				return fakeCollection;
			},
			...(collection === 'terms' ? { terms: fakeCollection } : {}),
		},
		print: function (message) { output.push(String(message)); },
		quit: function (code) { exitCode = code; throw quitSignal; },
	};
	try {
		vm.runInNewContext(fs.readFileSync(path.join(SKILLS_DIR, script), 'utf8'), context);
	}
	catch (error) {
		if (error !== quitSignal)
			throw error;
	}
	return { documents: stored, writes, exitCode, output: output.join('\n') };
}

// Проверяем весь путь API → анализ → отчёт, не открывая сетевых соединений.
async function findTerms({ only, document = fixtures.published } = {}) {
	const files = {};
	const requests = [];
	const localReads = [];
	const routes = {
		'/api/terms/': [{ terms: fixtures.terms }],
		'/api/ceramic-styles/articles': [],
		'/api/potters/lnt': [],
		'/api/features/features': null,
		'/api/meibutsu/articles': [{ id: document.id }],
		'/api/meibutsu/fixture': document.showArticle ? document : null,
	};
	const context = {
		process: {
			env: only ? { ONLY: only } : {},
			exit: function (code) { throw new Error(`Неожиданный выход: ${code}`); },
		},
		console: { log: function () {}, warn: function () {}, error: function () {} },
		require: function (name) {
			if (name === 'path')
				return path;
			if (name === '../../shared/local-articles.cjs') {
				return { readLocalArticles: function (collection, key) {
					localReads.push({ collection, key });
					return copy([document]);
				} };
			}
			assert.equal(name, 'fs');
			return {
				mkdirSync: function () {},
				writeFileSync: function (file, value) { files[file] = value; },
			};
		},
		fetch: async function (url) {
			const pathname = new URL(url).pathname;
			requests.push(pathname);
			assert.ok(Object.hasOwn(routes, pathname), `Неожиданный запрос: ${pathname}`);
			const data = routes[pathname];
			return { status: data === null ? 404 : 200, ok: data !== null, json: async function () { return copy(data); } };
		},
	};
	await vm.runInNewContext(fs.readFileSync(path.join(SKILLS_DIR, 'ceramics-dictionary-links/scripts/find-terms.js'), 'utf8'), context);
	return {
		edits: JSON.parse(files['temp/dictionary-links/edits.json']),
		report: files['temp/dictionary-links/report.md'],
		requests,
		localReads,
	};
}

module.exports = { copy, fixtures, runMongo, findTerms };
