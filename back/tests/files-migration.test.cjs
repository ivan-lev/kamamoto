const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../../mongo/migrations/files-from-front.js'), 'utf8');
const bytes = Buffer.from('fixture file contents');
const record = {
	id: 0,
	name: 'fixture.docx',
	thumbnail: '',
	description: 'Документ',
	isActive: true,
	section: 'documents',
};
const manifest = {
	records: [record],
	assets: [
		{
			name: record.name,
			sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
		},
	],
};

function run({ env = {}, documents = [], corruptAsset = false, backup = true } = {}) {
	const rows = structuredClone(documents);
	let inserts = 0;
	let indexes = 0;
	const output = [];
	let failure;
	const fakeFs = {
		readFileSync(filename) {
			if (filename.endsWith('files-from-front.json'))
				return JSON.stringify(manifest);
			return corruptAsset
				? Buffer.from('changed')
				: bytes;
		},
		statSync() {
			return {
				isFile: () => backup,
				size: backup ? 123 : 0,
			};
		},
	};
	try {
		vm.runInNewContext(source, {
			process: {
				env: { DB_HOST: 'localhost', ...env },
				cwd: () => '/fixture',
			},
			require(name) {
				return name === 'node:fs'
					? fakeFs
					: require(name);
			},
			print: line => output.push(line),
			quit: () => { throw new Error('migration rejected'); },
			db: {
				files: {
					find({ $or: conditions }) {
						return {
							toArray: () => rows.filter(row => conditions.some(condition => Object.entries(condition).every(([key, value]) => row[key] === value))),
						};
					},
					createIndex() { indexes += 1; },
					insertMany(pending) {
						inserts += pending.length;
						rows.push(...structuredClone(pending));
					},
				},
			},
		});
	}
	catch (error) {
		failure = error;
	}
	return {
		rows: JSON.parse(JSON.stringify(rows)),
		inserts,
		indexes,
		output,
		failure,
	};
}

test('Миграция файлов: сухой прогон не меняет данные и индексы', () => {
	const result = run();
	assert.equal(result.failure, undefined);
	assert.equal(result.inserts, 0);
	assert.equal(result.indexes, 0);
	assert.deepEqual(JSON.parse(result.output[0]), { dryRun: true, insert: 1, unchanged: 0 });
});

test('Миграция файлов: запись требует бэкап, повторный запуск ничего не меняет', () => {
	const env = { APPLY: '1', BACKUP_FILE: '/fixture/backup.gz' };
	const first = run({ env });
	assert.equal(first.failure, undefined);
	assert.equal(first.inserts, 1);
	assert.deepEqual(first.rows, [record]);
	const repeat = run({ env, documents: first.rows });
	assert.equal(repeat.failure, undefined);
	assert.equal(repeat.inserts, 0);
	assert.equal(repeat.indexes, 0);
});

test('Миграция файлов: конфликт id или имени не перезаписывает существующий документ', () => {
	for (const existing of [
		{ ...record, description: 'Другая версия' },
		{ ...record, id: 99 },
	]) {
		const result = run({
			env: { APPLY: '1', BACKUP_FILE: '/fixture/backup.gz' },
			documents: [existing],
		});
		assert.ok(result.failure);
		assert.equal(result.inserts, 0);
		assert.deepEqual(result.rows, [existing]);
	}
});

test('Миграция файлов: удалённая БД, изменённый файл и отсутствие бэкапа запрещают запись', () => {
	for (const options of [
		{
			env: { DB_HOST: 'remote.example', APPLY: '1' },
		},
		{
			env: { APPLY: '1' },
			corruptAsset: true,
		},
		{
			env: { APPLY: '1' },
		},
		{
			env: { APPLY: '1', BACKUP_FILE: '/fixture/empty.gz' },
			backup: false,
		},
	]) {
		const result = run(options);
		assert.ok(result.failure);
		assert.equal(result.inserts, 0);
		assert.equal(result.indexes, 0);
	}
});
