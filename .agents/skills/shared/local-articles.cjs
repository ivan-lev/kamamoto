const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../../..');
const COLLECTIONS = Object.freeze(['styles', 'potters', 'meibutsus', 'features']);

function readLocalArticles(collection, key) {
	if (!COLLECTIONS.includes(collection) || key === '')
		throw new Error('Нужны коллекция статей и непустой ключ (либо без ключа — весь список)');

	const env = { ...process.env, COLLECTION: collection, ARTICLE_READ_SCRIPT: path.join(__dirname, 'read-articles.js') };
	// Не наследуем ключ от предыдущего запуска скилла.
	delete env.KEY;
	if (key !== undefined)
		env.KEY = key;

	let output;
	try {
		output = execFileSync(path.join(ROOT, 'node_modules/.bin/dotenv'), [
			'-e', path.join(ROOT, '.env'), '--', 'bash', '-c',
			'case "$DB_HOST" in localhost|127.0.0.1|::1) ;; *) exit 1 ;; esac; exec mongosh --quiet --host "$DB_HOST" --port "$DB_PORT" -u "$DB_USER" -p "$DB_PASS" --authenticationDatabase admin "$DB_NAME" --file "$ARTICLE_READ_SCRIPT"',
		], { cwd: ROOT, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000, maxBuffer: 20 * 1024 * 1024 });
	}
	catch {
		// Ошибка дочернего процесса может содержать параметры подключения — не пересказываем её.
		throw new Error('Не удалось прочитать локальную БД: нужны mongosh, локальный DB_HOST и настройки проекта');
	}

	const documents = JSON.parse(output);
	if (!Array.isArray(documents))
		throw new Error('Некорректный ответ скрипта чтения статей');
	return documents;
}

module.exports = { readLocalArticles };

if (require.main === module) {
	try {
		process.stdout.write(`${JSON.stringify(readLocalArticles(process.argv[2], process.argv[3]), null, 2)}\n`);
	}
	catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}
