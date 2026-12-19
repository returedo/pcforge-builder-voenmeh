# PCForge

Конструктор ПК с каталогом из 76 товаров. Можно сравнить модели, проверить совместимость деталей, рассчитать стоимость и мощность сборки, сохранить её в профиле или выгрузить в PDF. Цены учебные.

[Открыть сайт](https://pcforge-builder-voenmeh.pages.dev/) · [Состояние API](https://pcforge-builder-voenmeh.pages.dev/api/health)

## Запуск в Docker

В корне проекта создайте файл `.env` на основе `.env.example`, если его ещё нет. В Windows запустите Docker Desktop в режиме Linux-контейнеров. Затем выполните команды в папке проекта.

```sh
docker compose up --build --wait --wait-timeout 120
docker compose ps
docker compose exec -T pcforge python check.py
```

Откройте [PCForge](http://127.0.0.1:8000/) или [документацию API](http://127.0.0.1:8000/docs). При успешной проверке check.py выводит PCForge OK. Эта же проверка запускается в GitHub Actions при отправке изменений.

Для остановки выполните docker compose down. Сохранённые сборки останутся в томе database.

## Параметры окружения

| Переменная | Назначение |
|---|---|
| BIND_ADDRESS, PORT | Адрес и порт публикации Compose. По умолчанию 127.0.0.1 и 8000. При изменении порта откройте адрес вручную. |
| PCFORGE_DB | Путь к SQLite. В Compose задан /data/pcforge.sqlite3 внутри тома. При прямом запуске по умолчанию рядом с app.py. |
| PCFORGE_SECURE | 0 для локального HTTP, 1 для FastAPI за HTTPS-прокси. |
| DEMO_EMAIL, DEMO_PASSWORD | Учебная запись создаётся при старте, если такого адреса ещё нет. Смена значений не меняет пароль существующей записи. |

Внешних ключей для каталога и курса валют нет. Не добавляйте личные пароли в .env.example. Файл .env и локальная база исключены из Git и контекста Docker.

## Запуск без Docker

На Windows установите Python 3.12 и запустите start.bat. Не запускайте одновременно с Docker на том же порту. На Linux или macOS выполните следующие команды в папке проекта.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
set -a
. ./.env.example
set +a
.venv/bin/python -m uvicorn app:app --host 127.0.0.1 --port 8000
```

## Структура проекта

- app.py — сервер FastAPI. При первом запуске создаёт базу SQLite и загружает каталог из products.json.
- site/ — страницы, стили, изображения и клиентские скрипты. Черновик сборки хранится в браузере.
- check.py — проверка каталога, входа и операций со сборками.
- hosted/ — версия для Cloudflare Pages с отдельной базой D1.
- PHOTO-SOURCES.md — источники фотографий.

## Облачная версия

Для сборки Cloudflare Pages выполните python hosted/build.py из корня проекта. Публикуемый каталог hosted/dist содержит статику, _worker.js и _routes.json. Примените SQL из hosted/drizzle к базе D1 и подключите её с именем DB. При необходимости перед сборкой задайте DEMO_EMAIL и DEMO_PASSWORD в переменных окружения. Локальная версия запускается независимо.
