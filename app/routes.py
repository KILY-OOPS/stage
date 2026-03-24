from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from fastapi.security import OAuth2PasswordRequestForm
from app.auth import authenticate_user, create_access_token
from app.database import get_db
from app.views.book_schema import BookCreate, BookUpdate, BookOut, BooksPage
from app.controllers import book_controller
from app.auth import require_auth
router = APIRouter(prefix="/books", tags=["Books"])

@router.post("", response_model=BookOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_auth)])
def create_book(payload: BookCreate, db: Session = Depends(get_db)):
    
    return book_controller.create_book(db, payload)

@router.get("", response_model=BooksPage)
def list_books(
    db: Session = Depends(get_db),
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    author: Optional[str] = Query(None),
    year: Optional[int] = Query(None),
    q: Optional[str] = Query(None),
):
    skip = (page - 1) * size
    total, items = book_controller.get_books(
        db,
        skip=skip,
        limit=size,
        author=author,
        year=year,
        q=q,
    )
    return {"page": page, "size": size, "total": total, "items": items}
@router.get("/{book_id}", response_model=BookOut)
def get_book(book_id: int, db: Session = Depends(get_db)):
    book = book_controller.get_book_by_id(db, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    return book

@router.put("/{book_id}", response_model=BookOut, dependencies=[Depends(require_auth)])
def update_book(book_id: int, payload: BookUpdate, db: Session = Depends(get_db)):
    
    book = book_controller.get_book_by_id(db, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    return book_controller.update_book(db, book, payload)

@router.delete("/{book_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_auth)])
def delete_book(book_id: int, db: Session = Depends(get_db)):
    
    book = book_controller.get_book_by_id(db, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    book_controller.delete_book(db, book)
    return None
@router.post("/auth/login.")
def login(form_data: OAuth2PasswordRequestForm = Depends()):
    if not authenticate_user(form_data.username, form_data.password):
        from fastapi import HTTPException
        raise HTTPException(status_code=401, detail="Invalid username or password")

    token = create_access_token(subject=form_data.username)
    return {"access_token": token, "token_type": "bearer"}