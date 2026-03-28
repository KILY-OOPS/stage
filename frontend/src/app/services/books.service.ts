import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Observable } from 'rxjs';

export interface Book {
  id: number;
  title: string;
  author: string;
  year: number;
  isbn: string;
}

export interface BookCreate {
  title: string;
  author: string;
  year: number;
  isbn: string;
}

export type BookUpdate = BookCreate;

@Injectable({ providedIn: 'root' })
export class BooksService {
  constructor(private http: HttpClient) {}

  listBooks(): Observable<Book[]> {
    return this.http.get<Book[]>(`${environment.apiBaseUrl}/books`);
  }

  getBook(bookId: number): Observable<Book> {
    return this.http.get<Book>(`${environment.apiBaseUrl}/books/${bookId}`);
  }

  createBook(payload: BookCreate): Observable<Book> {
    return this.http.post<Book>(`${environment.apiBaseUrl}/books`, payload);
  }

  updateBook(bookId: number, payload: BookUpdate): Observable<Book> {
    return this.http.put<Book>(`${environment.apiBaseUrl}/books/${bookId}`, payload);
  }

  deleteBook(bookId: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiBaseUrl}/books/${bookId}`);
  }
  
}
  