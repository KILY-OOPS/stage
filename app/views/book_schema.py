from pydantic import BaseModel, Field
from typing import Optional, List


CURRENT_YEAR = 2026


class BookCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    author: str = Field(..., min_length=1, max_length=255)
    year: Optional[int] = Field(default=None, ge=0, le=CURRENT_YEAR)
    isbn: Optional[str] = Field(default=None, min_length=10, max_length=32)


class BookUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    author: Optional[str] = Field(default=None, min_length=1, max_length=255)
    year: Optional[int] = Field(default=None, ge=0, le=CURRENT_YEAR)
    isbn: Optional[str] = Field(default=None, min_length=10, max_length=32)


class BookOut(BaseModel):
    id: int
    title: str
    author: str
    year: Optional[int] = None
    isbn: Optional[str] = None

    class Config:
        from_attributes = True


class BooksPage(BaseModel):
    page: int
    size: int
    total: int
    items: List[BookOut]