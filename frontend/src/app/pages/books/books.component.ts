import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize, timeout } from 'rxjs/operators';

import {
  BooksService,
  Book,
  BookCreate,
  BookUpdate,
} from '../../services/books.service';
import { AuthService } from '../../services/auth.service';

type EditModel = {
  id: number;
  data: BookUpdate;
};

type SortField = 'title' | 'author' | 'year';
type SortDir = 'asc' | 'desc';

@Component({
  selector: 'app-books',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './books.component.html',
})
export class BooksComponent implements OnInit {
  private readonly storageKey = 'books_ui_state_v1';

  books: Book[] = [];
  error = '';

  /** Big initial loading */
  loading = false;

  /** Light refresh indicator */
  refreshing = false;

  /** Busy flag for POST/PUT/DELETE/GET-by-id actions (disable buttons) */
  busy = false;

  /** Success message */
  success = '';

  createModel: BookCreate = this.emptyCreateModel();
  edit: EditModel | null = null;

  // GET /books/{id}
  bookIdLookup: number | null = null;
  selectedBook: Book | null = null;

  // Search
  search = '';
  searchField: 'all' | 'id' | 'title' | 'author' | 'year' | 'isbn' = 'all';

  // Sort
  sortField: SortField = 'title';
  sortDir: SortDir = 'asc';

  // Pagination
  pageSize = 10;
  page = 1;

  constructor(
    private booksService: BooksService,
    private auth: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadUiState();
    this.refresh();
  }

  private setSuccess(msg: string): void {
    this.success = msg;
    // auto-clear after 2s
    window.setTimeout(() => {
      if (this.success === msg) this.success = '';
    }, 2000);
  }

  private emptyCreateModel(): BookCreate {
    return {
      title: '',
      author: '',
      year: new Date().getFullYear(),
      isbn: '',
    };
  }

  /** Support both APIs that return `id` or `book_id`. Template uses this too, so it must be public. */
  getId(b: any): number {
    return Number(b?.id ?? b?.book_id);
  }

  private toNumberYear<T extends { year: any }>(payload: T): T {
    return { ...payload, year: Number(payload.year) };
  }

  private getFastApiMessage(err: any): string {
    const detail = err?.error?.detail;

    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0];
      const msg = typeof first?.msg === 'string' ? first.msg : '';
      const field =
        Array.isArray(first?.loc) && first.loc.length
          ? String(first.loc[first.loc.length - 1])
          : '';
      if (msg && field) return `${field}: ${msg}`;
      if (msg) return msg;
    }

    if (typeof detail === 'string') return detail;
    if (typeof err?.message === 'string') return err.message;

    return '';
  }

  private normalizeBooksResponse(data: any): Book[] | null {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.books)) return data.books;
    return null;
  }

  private saveUiState(): void {
    const state = {
      search: this.search,
      searchField: this.searchField,
      sortField: this.sortField,
      sortDir: this.sortDir,
      pageSize: this.pageSize,
      page: this.page,
    };
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // ignore
    }
  }

  private loadUiState(): void {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return;
      const state = JSON.parse(raw);

      if (typeof state?.search === 'string') this.search = state.search;
      if (
        state?.searchField === 'all' ||
        state?.searchField === 'id' ||
        state?.searchField === 'title' ||
        state?.searchField === 'author' ||
        state?.searchField === 'year' ||
        state?.searchField === 'isbn'
      ) {
        this.searchField = state.searchField;
      }

      if (state?.sortField === 'title' || state?.sortField === 'author' || state?.sortField === 'year') {
        this.sortField = state.sortField;
      }
      if (state?.sortDir === 'asc' || state?.sortDir === 'desc') {
        this.sortDir = state.sortDir;
      }

      if (Number.isFinite(state?.pageSize) && state.pageSize > 0) this.pageSize = state.pageSize;
      if (Number.isFinite(state?.page) && state.page > 0) this.page = state.page;
    } catch {
      // ignore
    }
  }

  // ---- Derived lists (search -> sort -> paginate) ----

  get filteredBooks(): Book[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.books;

    return this.books.filter((b: any) => {
      const id = String(this.getId(b) || '').toLowerCase();
      const title = String(b?.title ?? '').toLowerCase();
      const author = String(b?.author ?? '').toLowerCase();
      const year = String(b?.year ?? '').toLowerCase();
      const isbn = String(b?.isbn ?? '').toLowerCase();

      switch (this.searchField) {
        case 'id':
          return id === q;
        case 'title':
          return title.includes(q);
        case 'author':
          return author.includes(q);
        case 'year':
          return year === q;
        case 'isbn':
          return isbn.includes(q);
        default:
          return (
            id.includes(q) ||
            title.includes(q) ||
            author.includes(q) ||
            year.includes(q) ||
            isbn.includes(q)
          );
      }
    });
  }

  get sortedBooks(): Book[] {
    const dir = this.sortDir === 'asc' ? 1 : -1;
    const arr = [...this.filteredBooks];

    arr.sort((a: any, b: any) => {
      const av = a?.[this.sortField];
      const bv = b?.[this.sortField];

      // year numeric sort
      if (this.sortField === 'year') {
        return (Number(av) - Number(bv)) * dir;
      }

      // string sort
      return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
    });

    return arr;
  }

  get totalPages(): number {
    const total = this.sortedBooks.length;
    return Math.max(1, Math.ceil(total / this.pageSize));
  }

  get pagedBooks(): Book[] {
    const totalPages = this.totalPages;
    if (this.page > totalPages) this.page = totalPages;
    if (this.page < 1) this.page = 1;

    const start = (this.page - 1) * this.pageSize;
    return this.sortedBooks.slice(start, start + this.pageSize);
  }

  onSearchChanged(): void {
    this.page = 1; // reset to first page when filtering
    this.saveUiState();
  }

  setSort(field: SortField): void {
    if (this.sortField === field) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortField = field;
      this.sortDir = 'asc';
    }
    this.saveUiState();
  }

  prevPage(): void {
    this.page = Math.max(1, this.page - 1);
    this.saveUiState();
  }

  nextPage(): void {
    this.page = Math.min(this.totalPages, this.page + 1);
    this.saveUiState();
  }

  // ---- API calls ----

  // GET /books
  refresh(): void {
    this.error = '';
    this.success = '';

    const firstLoad = this.books.length === 0;
    this.loading = firstLoad;
    this.refreshing = !firstLoad;

    this.booksService
      .listBooks()
      .pipe(
        timeout(5000),
        finalize(() => {
          this.loading = false;
          this.refreshing = false;
        })
      )
      .subscribe({
        next: (data) => {
          const normalized = this.normalizeBooksResponse(data);
          if (normalized) {
            this.books = normalized;
            // keep page sane after data changes
            if (this.page > this.totalPages) this.page = this.totalPages;
            this.saveUiState();
            return;
          }

          this.books = [];
          this.error = 'Unexpected response from GET /books (not an array).';
          console.error('GET /books unexpected response:', data);
        },
        error: (err: any) => {
          const msg = this.getFastApiMessage(err);
          this.error = msg ? `Load failed: ${msg}` : 'Failed to load books';
          console.error('List books failed', err?.error ?? err);
        },
      });
  }

  // GET /books/{id}
  getById(): void {
    this.error = '';
    this.success = '';
    this.selectedBook = null;

    const id = Number(this.bookIdLookup);
    if (!id || id < 1) {
      this.error = 'Please enter a valid book id (>= 1).';
      return;
    }

    this.busy = true;
    this.booksService
      .getBook(id)
      .pipe(finalize(() => (this.busy = false)))
      .subscribe({
        next: (b) => {
          this.selectedBook = b;
          this.setSuccess(`Book #${id} loaded.`);
        },
        error: (err: any) => {
          const msg = this.getFastApiMessage(err);
          this.error = msg ? `Get failed: ${msg}` : 'Failed to get book';
          console.error('Get book failed', err?.error ?? err);
        },
      });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }

  // POST /books
  create(): void {
    this.error = '';
    this.success = '';

    const payload = this.toNumberYear(this.createModel);

    this.busy = true;
    this.booksService
      .createBook(payload)
      .pipe(finalize(() => (this.busy = false)))
      .subscribe({
        next: (created: any) => {
          this.books = [created, ...this.books];
          this.createModel = this.emptyCreateModel();
          this.page = 1;
          this.saveUiState();
          this.setSuccess('Book created.');
        },
        error: (err: any) => {
          const msg = this.getFastApiMessage(err);
          this.error = msg ? `Create failed: ${msg}` : 'Failed to create book';
          console.error('Create book failed', err?.error ?? err);
        },
      });
  }

  startEdit(b: Book): void {
    this.error = '';
    this.success = '';

    const id = this.getId(b);
    if (!id) {
      this.error = 'Cannot edit: book id is missing from API response.';
      console.error('Book missing id/book_id:', b);
      return;
    }

    this.edit = {
      id,
      data: {
        title: (b as any).title,
        author: (b as any).author,
        year: (b as any).year,
        isbn: (b as any).isbn,
      },
    };
  }

  cancelEdit(): void {
    this.edit = null;
  }

  // PUT /books/{id}
  saveEdit(): void {
    if (!this.edit) return;
    this.error = '';
    this.success = '';

    const payload = this.toNumberYear(this.edit.data);
    const editingId = this.edit.id;

    this.busy = true;
    this.booksService
      .updateBook(editingId, payload)
      .pipe(finalize(() => (this.busy = false)))
      .subscribe({
        next: (updated: any) => {
          this.books = this.books.map((b: any) =>
            this.getId(b) === editingId ? updated : b
          );
          this.edit = null;
          this.saveUiState();
          this.setSuccess('Book updated.');
        },
        error: (err: any) => {
          const msg = this.getFastApiMessage(err);
          this.error = msg ? `Update failed: ${msg}` : 'Failed to update book';
          console.error('Update book failed', err?.error ?? err);
        },
      });
  }

  // DELETE /books/{id}
  remove(b: Book): void {
    const id = this.getId(b);
    if (!id) {
      this.error = 'Cannot delete: book id is missing from API response.';
      console.error('Book missing id/book_id:', b);
      return;
    }

    const ok = confirm(`Delete "${(b as any).title}"?`);
    if (!ok) return;

    this.error = '';
    this.success = '';

    this.busy = true;
    this.booksService
      .deleteBook(id)
      .pipe(finalize(() => (this.busy = false)))
      .subscribe({
        next: () => {
          this.books = this.books.filter((x: any) => this.getId(x) !== id);
          if (this.edit?.id === id) this.edit = null;
          if (this.page > this.totalPages) this.page = this.totalPages;
          this.saveUiState();
          this.setSuccess('Book deleted.');
        },
        error: (err: any) => {
          const msg = this.getFastApiMessage(err);
          this.error = msg ? `Delete failed: ${msg}` : 'Failed to delete book';
          console.error('Delete book failed', err?.error ?? err);
        },
      });
  }
}