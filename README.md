# LearnSpace

Веб-сервис управления бронированием курсов и тренингов.

## Стек

- **Backend:** Python 3.12, Django 5.0, Django REST Framework, PostgreSQL 16
- **Frontend:** HTML, CSS, JavaScript (SPA, без фреймворков)
- **Инфраструктура:** Docker, Docker Compose, Nginx

## Архитектура

Проект построен по паттерну MVC и разворачивается в четырёх Docker-контейнерах:

```
nginx          — обратный прокси, порт 80
frontend       — статический HTML/CSS/JS
backend        — Django API, порт 8000
db             — PostgreSQL 16
```

Структура бэкенда:

```
backend/
├── manage.py
├── learnspace/
│   ├── settings.py
│   └── urls.py
└── apps/
    ├── users/        — аутентификация, пользователи
    ├── courses/      — курсы
    └── bookings/     — бронирования
```

Каждое приложение содержит:
- `models.py` — модели (слой Model)
- `serializers.py` — сериализаторы (слой View)
- `views.py` — обработчики запросов (слой Controller)
- `urls.py` — маршруты

## Роли

| Роль | Возможности |
|------|-------------|
| `admin` | Полный доступ: пользователи, курсы, бронирования, статистика |
| `instructor` | Создание и редактирование своих курсов, подтверждение записей |
| `student` | Просмотр каталога, запись на курсы, отмена своих бронирований |

## Запуск

Требования: Docker, Docker Compose v2.

```bash
git clone <repo>
cd learnspace
cp .env.example .env
docker compose up --build
```

Приложение будет доступно на [http://localhost](http://localhost).

При повторном запуске с новым архивом:

```bash
docker compose down -v
docker compose up --build
```

## API

Базовый URL: `/api`

### Аутентификация

| Метод | URL | Описание |
|-------|-----|----------|
| POST | `/auth/register` | Регистрация |
| POST | `/auth/login` | Вход, возвращает access + refresh токены |
| POST | `/auth/refresh` | Обновление токенов |
| POST | `/auth/logout` | Выход, аннулирование refresh-токена |
| GET  | `/auth/me` | Текущий пользователь |

### Курсы

| Метод | URL | Описание |
|-------|-----|----------|
| GET | `/courses` | Список курсов |
| GET | `/courses/<id>` | Детали курса |
| POST | `/courses` | Создать курс (admin, instructor) |
| PATCH | `/courses/<id>` | Обновить курс |
| DELETE | `/courses/<id>` | Удалить курс (admin) |

### Бронирования

| Метод | URL | Описание |
|-------|-----|----------|
| GET | `/bookings` | Список бронирований |
| POST | `/bookings` | Создать бронирование (student) |
| PATCH | `/bookings/<id>/status` | Изменить статус |
| DELETE | `/bookings/<id>` | Удалить (admin) |

### Пользователи

| Метод | URL | Описание |
|-------|-----|----------|
| GET | `/users` | Все пользователи (admin) |
| GET | `/users/stats/dashboard` | Статистика (admin) |
| GET | `/users/me` | Профиль текущего пользователя |
| PATCH | `/users/me` | Обновить профиль |
| GET | `/users/<id>` | Пользователь по id (admin) |
| PATCH | `/users/<id>` | Обновить пользователя (admin) |
| DELETE | `/users/<id>` | Удалить пользователя (admin) |

## Переменные окружения

| Переменная | Описание | По умолчанию |
|------------|----------|--------------|
| `POSTGRES_DB` | Имя базы данных | `learnspace` |
| `POSTGRES_USER` | Пользователь БД | `learnspace_user` |
| `POSTGRES_PASSWORD` | Пароль БД | `learnspace_pass` |
| `SECRET_KEY` | Секретный ключ Django | `django-insecure-...` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Время жизни access-токена | `60` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Время жизни refresh-токена | `30` |

## База данных

Три основные таблицы:

- `users` — пользователи с ролями admin, instructor, student
- `courses` — курсы с привязкой к преподавателю
- `bookings` — записи студентов на курсы

Миграции применяются автоматически при старте контейнера через `python manage.py migrate`.

## Структура проекта

```
learnspace/
├── docker-compose.yml
├── .env
├── .env.example
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── manage.py
│   ├── migrations/
│   │   └── init.sql
│   ├── learnspace/
│   │   ├── settings.py
│   │   └── urls.py
│   └── apps/
│       ├── users/
│       ├── courses/
│       └── bookings/
├── frontend/
│   ├── Dockerfile
│   ├── index.html
│   └── static/
│       ├── style.css
│       └── app.js
└── nginx/
    └── nginx.conf
```
