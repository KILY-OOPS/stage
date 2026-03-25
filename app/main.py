from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI

from app.database import Base, engine
from app.models.book_model import Book  # ensure model is registered
from app.routes import router

app = FastAPI(title="Book Library API", version="1.0.0")
app.include_router(router)


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)


@app.get("/")
def root():
    return {"message": "Book Library API is running"}