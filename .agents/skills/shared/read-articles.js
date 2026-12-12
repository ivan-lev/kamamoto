// Только чтение локальных документов: значения окружения и учётные данные не выводятся.
// Запуск через dotenv из корня и mongosh --file; KEY необязателен (без него — весь список).
const KEY_FIELDS = Object.freeze({ styles: 'name', potters: 'id', meibutsus: 'id', features: 'name' });
const { COLLECTION, KEY, DB_HOST } = process.env;
const keyField = KEY_FIELDS[COLLECTION];

if (!['localhost', '127.0.0.1', '::1'].includes(DB_HOST)) {
	print('ОШИБКА: чтение черновиков разрешено только из локальной БД');
	quit(1);
}
if (!keyField) {
	print('ОШИБКА: неизвестная коллекция статей');
	quit(1);
}
if (KEY === '') {
	print('ОШИБКА: пустой KEY; для всего списка не задавай KEY');
	quit(1);
}

const query = KEY === undefined ? {} : { [keyField]: KEY };
const documents = db.getCollection(COLLECTION).find(query, { _id: 0 }).toArray();
print(JSON.stringify(documents));
