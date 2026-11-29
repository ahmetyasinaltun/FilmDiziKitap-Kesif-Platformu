import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookDetail, ContentSummary } from '../lib/content';
import { mockApi, renderApp } from '../test/app';
import { BooksPage } from './BooksPage';

const routes = [{ path: '/kitap', element: <BooksPage /> }];

const book = (id: string, title: string): ContentSummary => ({
  type: 'book',
  id,
  title,
  originalTitle: null,
  year: 1990,
  poster: `https://covers.openlibrary.org/b/id/${id}-M.jpg`,
  overview: null,
  rating: null,
  authorNames: ['Yazar'],
});

// Sunucunun verdiği sıra: okur puanına göre, günden güne değişmiyor.
const shelf = [
  book('OL1W', 'Şu Çılgın Türkler'),
  book('OL2W', 'Beyaz Kale'),
  book('OL3W', 'Tutunamayanlar'),
];

const detail = (summary: ContentSummary): BookDetail => ({
  ...summary,
  type: 'book',
  authors: [{ id: 'OL1A', name: 'Yazar' }],
  description: null,
  pageCount: null,
  publisher: null,
  isbn: null,
  editionCount: 1,
  links: { openLibrary: `https://openlibrary.org/works/${summary.id}`, googleBooks: null },
});

function mockShelf() {
  mockApi({
    'GET /discover/books/turkish-literature': { body: shelf },
    'GET /discover/books/trending': { body: [] },
    'GET /discover/filters': {
      body: {
        genres: {
          movie: [],
          tv: [],
          book: [
            { slug: 'turk-edebiyati', name: 'Türk Edebiyatı' },
            { slug: 'polisiye', name: 'Polisiye ve Gerilim' },
          ],
        },
        providers: [],
      },
    },
    ...Object.fromEntries(shelf.map((item) => [`GET /books/${item.id}`, { body: detail(item) }])),
  });
}

/** O gün sayfa açılınca öne çıkan kitabın adı ve sıradaki kitapların sırası. */
async function vitrinOn(date: Date) {
  vi.setSystemTime(date);
  mockShelf();
  const view = renderApp(routes, '/kitap');

  const stage = await screen.findByRole('region', { name: 'Öne çıkan kitap' });
  const featured = within(stage).getByRole('heading', { level: 2 }).textContent;
  const queue = within(screen.getByRole('list', { name: 'Türk edebiyatından' }))
    .getAllByRole('link')
    .map((link) => link.getAttribute('aria-label'));

  view.unmount();
  return { featured, queue };
}

describe('kitap vitrini', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('her gün raftaki bir sonraki kitapla açılır; öne çıkan kitap sıranın başında durur', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });

    const today = await vitrinOn(new Date(2026, 10, 28, 9));
    const laterToday = await vitrinOn(new Date(2026, 10, 28, 23));
    const tomorrow = await vitrinOn(new Date(2026, 10, 29, 9));

    expect(shelf.map((item) => item.title)).toContain(today.featured);
    expect(laterToday).toEqual(today);
    expect(tomorrow.featured).not.toBe(today.featured);
    expect(tomorrow.queue).toEqual([...today.queue.slice(1), today.queue[0]]);
    expect(tomorrow.queue[0]).toBe(`${tomorrow.featured}: ayrıntılara git`);
  });
});

describe('türe göre gez', () => {
  it('her tür Keşfet’in kitap sekmesini o türle açar', async () => {
    mockShelf();
    renderApp(routes, '/kitap');

    const section = await screen.findByRole('region', { name: 'Türe göre gez' });
    expect(within(section).getByRole('link', { name: 'Polisiye ve Gerilim' })).toHaveAttribute(
      'href',
      '/kesfet/kitap?tur=polisiye',
    );
    expect(
      within(section).getByRole('link', { name: 'Tümünü gör: Türe göre gez' }),
    ).toHaveAttribute('href', '/kesfet/kitap');
  });
});
