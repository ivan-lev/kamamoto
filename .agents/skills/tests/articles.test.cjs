const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { copy, fixtures, runMongo, findTerms } = require('./helpers.cjs');

const WRITE = 'ceramics-article-write/scripts/write-article.js';
const APPLY = 'ceramics-dictionary-links/scripts/apply-links.js';
const TERMS = 'ceramics-dictionary-terms/scripts/write-terms.js';
const ARTICLE_ENV = { COLLECTION: 'meibutsus', KEY: 'fixture', ARTICLE_FILE: 'article.html' };
const ARTICLE_FILES = { 'article.html': fixtures.newArticle };

function writeArticle(options = {}) {
	return runMongo(WRITE, { env: ARTICLE_ENV, files: ARTICLE_FILES, ...options });
}

function applyLinks(edits, options = {}) {
	return runMongo(APPLY, { env: { EDITS_FILE: 'edits.json' }, files: { 'edits.json': JSON.stringify(edits) }, ...options });
}

function linkEdit(overrides = {}) {
	return {
		n: 1, collection: 'meibutsus', key: 'fixture', block: 0,
		old: '<i>анагаме</i>', new: '<a href="/dictionary#anagama"><i>анагаме</i></a>',
		...overrides,
	};
}

function writeTerms(entries, options = {}) {
	return runMongo(TERMS, {
		collection: 'terms', documents: fixtures.terms,
		env: { TERMS_FILE: 'terms.json' }, files: { 'terms.json': JSON.stringify(entries) },
		...options,
	});
}

for (const collection of ['styles', 'potters', 'meibutsus', 'features']) {
	test(`Новая статья: ${collection}, меняется только article`, function () {
		const document = { ...copy(fixtures.published), article: [], showArticle: false };
		const result = writeArticle({ collection, documents: [document], env: { ...ARTICLE_ENV, COLLECTION: collection } });
		assert.equal(result.exitCode, 0);
		assert.equal(result.writes, 1);
		assert.deepEqual(result.documents[0], {
			...document,
			article: [
				{ content: '<p>Новый текст.</p>', slides: [] },
				{ content: '<h2>История</h2>\n<p>Проверенный факт.</p>', slides: [] },
			],
		});
	});
}

test('Новая статья: отсутствующее поле article поддерживается', function () {
	const document = copy(fixtures.published);
	delete document.article;
	const result = writeArticle({ documents: [document] });
	assert.equal(result.writes, 1);
	assert.equal(result.documents[0].article.length, 2);
});

test('Готовая статья не перезаписывается', function () {
	const result = writeArticle();
	assert.equal(result.exitCode, 1);
	assert.equal(result.writes, 0);
	assert.deepEqual(result.documents, [fixtures.published]);
});

test('Вставка сохраняет соседние блоки, слайды и поля записи', function () {
	const result = writeArticle({ env: { ...ARTICLE_ENV, AFTER: '1' } });
	assert.equal(result.exitCode, 0);
	assert.equal(result.writes, 1);
	const article = result.documents[0].article;
	assert.equal(article.length, 4);
	assert.deepEqual(article[0], fixtures.published.article[0]);
	assert.deepEqual(article[3], fixtures.published.article[1]);
	assert.deepEqual(result.documents[0], { ...fixtures.published, article });
});

test('Сухой прогон статьи ничего не записывает', function () {
	const result = writeArticle({ env: { ...ARTICLE_ENV, AFTER: '1', DRY_RUN: '1' } });
	assert.equal(result.exitCode, 0);
	assert.equal(result.writes, 0);
	assert.deepEqual(result.documents, [fixtures.published]);
});

for (const after of ['-1', '99', '1.5']) {
	test(`Некорректная позиция вставки ${after} отклоняется`, function () {
		const result = writeArticle({ env: { ...ARTICLE_ENV, AFTER: after } });
		assert.equal(result.exitCode, 1);
		assert.equal(result.writes, 0);
	});
}

test('Параллельная правка статьи не затирается при вставке', function () {
	const result = writeArticle({
		env: { ...ARTICLE_ENV, AFTER: '1' },
		beforeUpdate: function (documents) { documents[0].article[0].content = '<p>Правка пользователя.</p>'; },
	});
	assert.equal(result.exitCode, 1);
	assert.equal(result.writes, 0);
	assert.equal(result.documents[0].article[0].content, '<p>Правка пользователя.</p>');
});

test('Параллельно созданная статья не затирается при первой записи', function () {
	const result = writeArticle({
		documents: [{ ...fixtures.published, article: [] }],
		beforeUpdate: function (documents) { documents[0].article = copy(fixtures.published.article); },
	});
	assert.equal(result.exitCode, 1);
	assert.equal(result.writes, 0);
	assert.deepEqual(result.documents[0].article, fixtures.published.article);
});

test('Meibutsu: опубликованная статья, падежная форма и полный цикл ссылок', async function () {
	const found = await findTerms();
	assert.ok(found.requests.includes('/api/meibutsu/articles'));
	assert.equal(found.edits.length, 1);
	assert.equal(found.edits[0].collection, 'meibutsus');
	assert.equal(found.edits[0].kind, 'wrap');
	assert.equal(found.edits[0].old, '<i>анагаме</i>');
	const applied = applyLinks(found.edits);
	assert.equal(applied.writes, 1);
	assert.equal(applied.documents[0].article[0].content, '<p>Обжиг в <a href="/dictionary#anagama"><i>анагаме</i></a>.</p>');
	assert.deepEqual(applied.documents[0].article[0].slides, fixtures.published.article[0].slides);
	assert.deepEqual(applied.documents[0].article[1], fixtures.published.article[1]);
	assert.deepEqual(applied.documents[0], { ...fixtures.published, article: applied.documents[0].article });
	const checked = await findTerms({ document: applied.documents[0] });
	assert.deepEqual(checked.edits, []);
});

test('Meibutsu: черновик по ONLY читается локально без закрытого API', async function () {
	const result = await findTerms({ only: 'meibutsus:fixture', document: { ...fixtures.published, showArticle: false } });
	assert.deepEqual(result.localReads, [{ collection: 'meibutsus', key: 'fixture' }]);
	assert.ok(!result.requests.includes('/api/meibutsu/'));
	assert.ok(!result.requests.includes('/api/meibutsu/articles'));
	assert.equal(result.edits.length, 1);
	assert.equal(result.edits[0].key, 'fixture');
});

test('Повторная ссылка снимается, первое упоминание остаётся ссылкой', async function () {
	const document = { ...fixtures.published, article: [{ content: fixtures.repeatedLinks, slides: [] }] };
	const found = await findTerms({ document });
	assert.equal(found.edits.length, 1);
	assert.equal(found.edits[0].kind, 'duplicate');
	const applied = applyLinks(found.edits, { documents: [document] });
	assert.equal(applied.writes, 1);
	assert.equal(applied.documents[0].article[0].content, '<p><a href="/dictionary#anagama"><i>анагама</i></a> и <i>анагама</i>.</p>');
});

test('Заголовки, внешние ссылки и источники не считаются первыми упоминаниями', async function () {
	const result = await findTerms({ document: { ...fixtures.published, article: [{ content: fixtures.excludedMentions, slides: [] }] } });
	assert.deepEqual(result.edits, []);
});

test('Битая ссылка попадает в отчёт без автоматического исправления', async function () {
	const result = await findTerms({ document: { ...fixtures.published, article: [{ content: '<p><a href="/dictionary#missing">слово</a></p>', slides: [] }] } });
	assert.match(result.report, /broken/);
	assert.match(result.report, /missing/);
	assert.deepEqual(result.edits, []);
});

test('Сухой прогон ссылок не записывает изменения', function () {
	const result = applyLinks([linkEdit()], { env: { EDITS_FILE: 'edits.json', DRY_RUN: '1' } });
	assert.equal(result.exitCode, 0);
	assert.equal(result.writes, 0);
	assert.deepEqual(result.documents, [fixtures.published]);
});

test('Правка ссылок, меняющая текст, отклоняется', function () {
	const result = applyLinks([linkEdit({ new: '<i>другой текст</i>' })]);
	assert.equal(result.exitCode, 1);
	assert.equal(result.writes, 0);
});

test('Неоднозначная замена не меняет статью даже частично', function () {
	const document = { ...fixtures.published, article: [{ content: '<p><i>анагаме</i> и <i>анагаме</i></p>', slides: [] }] };
	const result = applyLinks([linkEdit()], { documents: [document] });
	assert.equal(result.exitCode, 1);
	assert.equal(result.writes, 0);
	assert.deepEqual(result.documents, [document]);
});

test('Параллельная правка статьи не затирается при записи ссылок', function () {
	const result = applyLinks([linkEdit()], {
		beforeUpdate: function (documents) { documents[0].article[0].content = '<p>Правка пользователя.</p>'; },
	});
	assert.equal(result.exitCode, 1);
	assert.equal(result.writes, 0);
	assert.equal(result.documents[0].article[0].content, '<p>Правка пользователя.</p>');
});

test('Правка термина сохраняет id и пользовательское изображение', function () {
	const result = writeTerms([{ action: 'update', id: 'anagama', expect: { definition: fixtures.terms[0].definition }, set: { definition: 'новое определение' } }]);
	assert.equal(result.exitCode, 0);
	assert.equal(result.writes, 1);
	assert.deepEqual(result.documents[0], { ...fixtures.terms[0], definition: 'новое определение' });
});

test('Устаревший expect блокирует весь набор терминов', function () {
	const result = writeTerms([
		{ action: 'insert', term: { id: 'tataki', title: 'Татаки', definition: 'техника формовки', letter: 'т' } },
		{ action: 'update', id: 'anagama', expect: { definition: 'устаревшее определение' }, set: { definition: 'новое определение' } },
	]);
	assert.equal(result.exitCode, 1);
	assert.equal(result.writes, 0);
	assert.deepEqual(result.documents, fixtures.terms);
});

test('Изменённый параллельно термин пропускается', function () {
	const result = writeTerms([{ action: 'update', id: 'anagama', expect: { definition: fixtures.terms[0].definition }, set: { definition: 'новое определение' } }], {
		beforeUpdate: function (documents) { documents[0].definition = 'правка пользователя'; },
	});
	assert.equal(result.writes, 0);
	assert.match(result.output, /SKIP/);
	assert.equal(result.documents[0].definition, 'правка пользователя');
});

for (const env of [{ TERMS_FILE: 'terms.json', DRY_RUN: '1' }, { AUDIT: '1' }]) {
	test(`Словарь: ${env.AUDIT ? 'аудит' : 'сухой прогон'} без записи`, function () {
		const result = writeTerms([{ action: 'insert', term: { id: 'tataki', title: 'Татаки', definition: 'техника формовки', letter: 'т' } }], { env });
		assert.equal(result.exitCode, 0);
		assert.equal(result.writes, 0);
		assert.deepEqual(result.documents, fixtures.terms);
	});
}

for (const [name, html, expected] of [['чистая разметка', fixtures.cleanHtml, 0], ['неверные теги и курсив снаружи ссылки', fixtures.invalidHtml, 1]]) {
	test(`Линтер: ${name}`, function () {
		let exitCode;
		const quitSignal = {};
		const source = fs.readFileSync(path.resolve(__dirname, '../ceramics-article-write/scripts/lint-article.js'), 'utf8');
		try {
			vm.runInNewContext(source, {
				require: function (name) {
					assert.equal(name, 'fs');
					return { readFileSync: function () { return html; }, existsSync: function () { return true; } };
				},
				process: { argv: ['node', 'lint-article.js', 'fixture.html'], env: {}, exit: function (code) { exitCode = code; throw quitSignal; } },
				console: { log: function () {}, error: function () {} },
			});
		}
		catch (error) {
			if (error !== quitSignal)
				throw error;
		}
		assert.equal(exitCode, expected);
	});
}
