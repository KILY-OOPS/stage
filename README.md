# Book Library API (FastAPI)

REST API to manage books (CRUD) with SQLite and JWT authentication.

## Run (local)
1) Install:
```bash
pip install -r requirements.txt
```

2) Create `.env`:
```env
SECRET_KEY=change_me_long_random
ACCESS_TOKEN_EXPIRE_MINUTES=60
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
```

3) Start:
```bash
uvicorn app.main:app --reload
```

Open:
- Swagger: `http://127.0.0.1:8000/docs`

## Run (Docker)
```bash
docker compose up --build
```

Swagger:
- `http://127.0.0.1:8000/docs`

## Auth (JWT)
### Login (get token)
`POST /books/auth/login` (form data: username, password)

```bash
curl -X POST "http://127.0.0.1:8000/books/auth/login" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "username=admin&password=admin123"
```

Use the token in requests:
`Authorization: Bearer <TOKEN>`

## Endpoints
- `GET /books` (public) — list books (pagination + filters)
- `GET /books/{id}` (public) — get book by id
- `POST`
