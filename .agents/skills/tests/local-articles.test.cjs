const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const SHARED = path.resolve(__dirname, '../shared');

function reader(spawn) {
	const module = { exports: {} };
	vm.runInNewContext(fs.readFileSync(path.join(SHARED, 'local-articles.cjs'), 'utf8'), {
		module, __dirname: SHARED,
		process: { env: { KEY: 'inherited' } },
		require(name) {
			return name === 'node:child_process' ? { execFileSync: spawn } : require(name);
		},
	});
	return module.exports.readLocalArticles;
}

test('Чтение черновика: ключ передаётся аргументом без изменения, KEY не наследуется', () => {
	const calls = [];
	const read = reader((...args) => { calls.push(args); return '[]'; });
	read('potters', 'potter-with-space ');
	read('styles');
	assert.equal(calls[0][2].env.KEY, 'potter-with-space ');
	assert.equal(calls[1][2].env.KEY, undefined);
	assert.equal(calls[0][2].env.COLLECTION, 'potters');
	assert.equal(calls[0][2].stdio[2], 'pipe');
	assert.match(calls[0][1].at(-1), /^case .*DB_HOST/);
	assert.doesNotMatch(calls[0][1].at(-1), /potter-with-space/);
});

test('Чтение черновика: неизвестная коллекция и пустой ключ отклоняются до подключения', () => {
	const read = reader(() => { throw new Error('Не должно вызываться'); });
	assert.throws(() => read('users'), /коллекция/);
	assert.throws(() => read('styles', ''), /непустой ключ/);
});

test('Ошибка подключения не раскрывает stderr дочернего процесса', () => {
	const read = reader(() => { throw new Error('private-connection-details'); });
	assert.throws(() => read('styles'), error => {
		assert.match(error.message, /Не удалось прочитать локальную БД/);
		assert.doesNotMatch(error.message, /private-connection-details/);
		return true;
	});
});

function mongoRead(env) {
	const reads = [];
	const output = [];
	vm.runInNewContext(fs.readFileSync(path.join(SHARED, 'read-articles.js'), 'utf8'), {
		process: { env }, print: value => output.push(value),
		quit: () => { throw new Error('rejected'); },
		db: { getCollection(collection) {
			return { find(query, projection) {
				reads.push({ collection, query, projection });
				return { toArray: () => [{ article: [{ content: 'draft' }] }] };
			} };
		} },
	});
	return JSON.parse(JSON.stringify({ reads, documents: JSON.parse(output[0]) }));
}

test('Mongo-скрипт читает точный ключ и исходную статью, без операций записи', () => {
	for (const [collection, field] of Object.entries({ styles: 'name', potters: 'id', meibutsus: 'id', features: 'name' })) {
		const result = mongoRead({ DB_HOST: 'localhost', COLLECTION: collection, KEY: 'draft ' });
		assert.deepEqual(result.reads, [{ collection, query: { [field]: 'draft ' }, projection: { _id: 0 } }]);
		assert.equal(result.documents[0].article[0].content, 'draft');
	}
	assert.deepEqual(mongoRead({ DB_HOST: '127.0.0.1', COLLECTION: 'styles' }).reads[0].query, {});
});

test('Mongo-скрипт запрещает удалённые хосты, неизвестную коллекцию и пустой KEY', () => {
	assert.throws(() => mongoRead({ DB_HOST: 'remote.example', COLLECTION: 'styles' }), /rejected/);
	assert.throws(() => mongoRead({ DB_HOST: 'localhost', COLLECTION: 'users' }), /rejected/);
	assert.throws(() => mongoRead({ DB_HOST: 'localhost', COLLECTION: 'styles', KEY: '' }), /rejected/);
});
