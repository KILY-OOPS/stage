from fastapi import FastAPI
from app.routes import router

app = FastAPI(title="Book Library API", version="1.0.0")
app.include_router(router)


@app.get("/")
def root():
    return {"message": "Book Library API is running"}