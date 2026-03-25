from sqlalchemy.orm import Session
from sqlalchemy import select, func, or_

from app.models.book_model import Book
from app.views.book_schema import BookCreate, BookUpdate


def create_book(db: Session, payload: BookCreate) -> Book:
    book = Book(
        title=payload.title,
        author=payload.author,
        year=payload.year,
        isbn=payload.isbn,
    )
    db.add(book)
    db.commit()
    db.refresh(book)
    return book


def get_books(
    db: Session,
    skip: int = 0,
    limit: int = 10,
    author: str | None = None,
    year: int | None = None,
    q: str | None = None,
) -> tuple[int, list[Book]]:
    stmt = select(Book)

    if author:
        stmt = stmt.where(Book.author == author)
    if year is not None:
        stmt = stmt.where(Book.year == year)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(
            or_(
                Book.title.like(like),
                Book.author.like(like),
                Book.isbn.like(like),
            )
        )

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = db.execute(count_stmt).scalar_one()

    items_stmt = stmt.offset(skip).limit(limit)
    items = list(db.scalars(items_stmt).all())

    return total, items


def get_book_by_id(db: Session, book_id: int) -> Book | None:
    stmt = select(Book).where(Book.id == book_id)
    return db.scalars(stmt).first()


def update_book(db: Session, book: Book, payload: BookUpdate) -> Book:
    data = payload.model_dump(exclude_unset=True)

    for key, value in data.items():
        setattr(book, key, value)

    db.add(book)
    db.commit()
    db.refresh(book)
    return book


def delete_book(db: Session, book: Book) -> None:
    db.delete(book)
    db.commit()