import { describe, expect, it } from 'vitest';
import type { BookQuery } from '../../domain/discover.js';
import { bookSearchParams } from './discover.js';

const query = (patch: Partial<BookQuery> = {}): BookQuery => ({
  type: 'book',
  genres: [],
  providers: [],
  local: false,
  inTheaters: false,
  from: null,
  to: null,
  sort: 'popular',
  page: 1,
  ...patch,
});

describe('bookSearchParams', () => {
  it('tür seçilmemişse Türkçe baskısı olan bütün eserler, en çok okunan önce', () => {
    expect(bookSearchParams(query())).toEqual({
      q: 'language:tur',
      sort: 'readinglog',
      page: '1',
      limit: '20',
    });
  });

  it('bir tür birden çok Open Library konusuna, birden çok tür "herhangi biri"ne çevrilir', () => {
    expect(bookSearchParams(query({ genres: ['korku'] })).q).toBe(
      'subject_key:(horror OR horror_fiction) language:tur',
    );
    expect(bookSearchParams(query({ genres: ['turk-edebiyati', 'distopya'] })).q).toBe(
      'subject_key:(turkish_fiction OR dystopias) language:tur',
    );
  });

  it('baskı ve en yeni sıralamalarını Open Library adlarına çevirir', () => {
    expect(bookSearchParams(query({ sort: 'editions', page: 3 }))).toMatchObject({
      sort: 'editions',
      page: '3',
    });
    expect(bookSearchParams(query({ sort: 'new' })).sort).toBe('new');
  });
});
