#!/usr/bin/env bash
# Пересборка поисковых индексов на VPS (внутри контейнера mongo) + ожидание READY.
# Запуск из корня проекта на VPS: bash mongo/search/indexes/rebuild.sh [имя_БД]
# После db:push (restore с --drop) id коллекций меняются, mongot может не подхватить
# изменения по change stream — поэтому пересоздаём индексы и ждём готовности.
#
# Креды root берём из env самого контейнера mongo — как dump.sh и restore.sh:
# пароль не должен проходить через argv ssh-команд (где его видно в ps),
# и он не зависит от того, как пароль записан в локальном .env —
# dotenv-загрузчики режут значение по «#», из-за чего передаваемый извне
# пароль не совпадал с настоящим и rebuild падал с «Authentication failed».
set -euo pipefail
cd "$(dirname "$0")/../../.." # корень проекта: mongo/search/indexes -> корень

DB_NAME="${1:-kamamotodb}"

# mongosh внутри контейнера: креды — из env контейнера, БД и аргументы — снаружи.
# Порядок mongosh: опции, адрес БД, затем файл или --eval.
mongosh_in_container() {
	docker compose exec -T -w /tmp mongo sh -c '
		mongosh --quiet \
			-u "$MONGO_INITDB_ROOT_USERNAME" \
			-p "$MONGO_INITDB_ROOT_PASSWORD" \
			--authenticationDatabase admin \
			"$@"
	' _ "$DB_NAME" "$@"
}

# жёсткая пересборка: drop + create, чтобы не зависеть от состояния change streams
echo "==> Пересоздание поисковых индексов"
for f in mongo/search/indexes/*.json; do
	docker cp "$f" mongo:/tmp/ >/dev/null
done
docker cp mongo/search/indexes/drop-and-create.js mongo:/tmp/ >/dev/null
docker cp mongo/search/indexes/collections.js mongo:/tmp/ >/dev/null
mongosh_in_container /tmp/drop-and-create.js

echo "==> Ожидание статуса READY"
for i in $(seq 1 60); do
	# getSearchIndexes на разных сборках mongosh возвращает массив или курсор —
	# поэтому итерируемся, а не обращаемся по индексу
	statuses=$(mongosh_in_container --eval '
		(() => {
			const out = [];
			for (const coll of Object.keys(require("/tmp/collections.js"))) {
				let status = "MISSING";
				for (const index of db.getCollection(coll).getSearchIndexes()) {
					status = index.status || "PENDING";
					break;
				}
				out.push(status);
			}
			print(out.join(" "));
		})()
	')
	echo "    [$i] $statuses"
	if [ "$(echo "$statuses" | tr ' ' '\n' | sort -u)" = "READY" ]; then
		echo "==> Все индексы READY"
		exit 0
	fi
	sleep 5
done

echo "(!) Индексы не стали READY за 5 минут: docker logs mongot — там причина"
exit 1
