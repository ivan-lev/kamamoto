// Локальный перенос материалов: сначала бэкап, затем сухой прогон и APPLY=1.
// Существующие записи не перезаписываются; повторный запуск безопасен.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function migrateFiles() {
	if (!['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST))
		throw new Error('Миграция разрешена только для локальной БД');

	const root = process.cwd();
	const manifest = JSON.parse(fs.readFileSync(path.join(root, 'mongo/migrations/files-from-front.json'), 'utf8'));
	const names = new Set();
	const ids = new Set();
	for (const record of manifest.records) {
		if (!Number.isInteger(record.id) || record.id < 0 || ids.has(record.id) || names.has(record.name))
			throw new Error('Некорректные или повторяющиеся ключи в манифесте');
		if (!['downloads', 'documents'].includes(record.section) || typeof record.isActive !== 'boolean' || !record.description)
			throw new Error('Некорректная запись в манифесте');
		for (const name of [record.name, record.thumbnail].filter(Boolean)) {
			if (!name || path.basename(name) !== name || !manifest.assets.some(asset => asset.name === name))
				throw new Error('Для записи не задан безопасный файл из манифеста');
		}
		ids.add(record.id);
		names.add(record.name);
	}
	for (const asset of manifest.assets) {
		if (path.basename(asset.name) !== asset.name)
			throw new Error('Некорректное имя файла');
		const bytes = fs.readFileSync(path.join(root, 'static/files', asset.name));
		if (crypto.createHash('sha256').update(bytes).digest('hex') !== asset.sha256)
			throw new Error(`Не совпадает контрольная сумма ${asset.name}`);
	}

	const pending = [];
	for (const record of manifest.records) {
		const matches = db.files.find({ $or: [{ id: record.id }, { name: record.name }] }).toArray();
		if (matches.length && (matches.length !== 1 || Object.entries(record).some(([key, value]) => matches[0][key] !== value)))
			throw new Error(`Конфликт существующей записи с id ${record.id}: запись отменена`);
		if (!matches.length)
			pending.push(record);
	}

	if (process.env.APPLY !== '1') {
		print(JSON.stringify({ dryRun: true, insert: pending.length, unchanged: manifest.records.length - pending.length }));
		return;
	}
	const backup = process.env.BACKUP_FILE;
	if (!backup || !fs.statSync(backup).isFile() || fs.statSync(backup).size === 0)
		throw new Error('Перед записью нужен непустой архив локальной БД в BACKUP_FILE');

	if (pending.length) {
		db.files.createIndex({ id: 1 }, { unique: true });
		db.files.insertMany(pending, { ordered: true });
	}
	print(JSON.stringify({ inserted: pending.length, unchanged: manifest.records.length - pending.length }));
}

try {
	migrateFiles();
}
catch (error) {
	print(`ОШИБКА: ${error.message}`);
	quit(1);
}
