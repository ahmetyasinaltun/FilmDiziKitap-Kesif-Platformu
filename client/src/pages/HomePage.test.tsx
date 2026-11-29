import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ContentSummary } from '../lib/content';
import { mockApi, nameOf, renderApp } from '../test/app';
import { HomePage } from './HomePage';

const routes = [{ path: '/', element: <HomePage /> }];

const title = (
  type: 'movie' | 'tv',
  id: string,
  name: string,
  year: number,
  rating: number,
): ContentSummary => ({
  type,
  id,
  title: name,
  originalTitle: null,
  year,
  poster: null,
  backdrop: null,
  overview: null,
  rating,
});

const page = (results: ContentSummary[]) => ({
  body: { page: 1, totalPages: 3, totalResults: 63, results },
});

/** Vitrin boş: bu test yalnız alttaki satırlara bakıyor. */
function mockHome() {
  return mockApi({
    'GET /discover/trending': { body: [] },
    'GET /discover/titles': ({ query }) =>
      query.get('type') === 'tv'
        ? page([title('tv', '1396', 'Breaking Bad', 2008, 9)])
        : page([title('movie', '1', 'Hasatta Gündoğumu', 2026, 7.7)]),
    'GET /discover/best': ({ query }) => ({
      body:
        query.get('type') === 'tv'
          ? [title('tv', '1396', 'Breaking Bad', 2008, 9)]
          : [
              title('movie', '278', 'The Shawshank Redemption', 1994, 8.7),
              title('movie', '238', 'The Godfather', 1972, 8.7),
            ],
    }),
  });
}

describe('ana sayfa satırları', () => {
  it('her satırın "Tümünü gör"ü Keşfet’te aynı listeyi açar', async () => {
    mockHome();
    renderApp(routes, '/');

    const links = {
      'Tümünü gör: Vizyonda': '/kesfet?vizyon=1',
      'Tümünü gör: Popüler diziler': '/kesfet/dizi',
      'Tümünü gör: En iyi filmler': '/kesfet?sira=puan',
      'Tümünü gör: En iyi diziler': '/kesfet/dizi?sira=puan',
    };
    for (const [name, href] of Object.entries(links)) {
      expect(await screen.findByRole('link', { name })).toHaveAttribute('href', href);
    }
  });

  it('vizyondakiler ve popüler diziler Keşfet listesinin ilk sayfasından gelir', async () => {
    const api = mockHome();
    renderApp(routes, '/');
    await screen.findByRole('region', { name: 'Vizyonda' });

    const paths = api.calls.map((call) => call.path);
    expect(paths).toContain('/discover/titles?type=movie&sort=popular&inTheaters=true&page=1');
    expect(paths).toContain('/discover/titles?type=tv&sort=popular&page=1');
  });

  it('en iyiler sıralı liste: numara görünür, ekran okuyucu adla birlikte okur', async () => {
    mockHome();
    renderApp(routes, '/');

    const shelf = await screen.findByRole('region', { name: 'En iyi filmler' });
    expect(within(shelf).getByText('TMDB puanı ve oy sayısına göre')).toBeInTheDocument();
    expect(within(shelf).getByRole('list').tagName).toBe('OL');
    expect(
      within(shelf).getByRole('link', { name: nameOf('2. The Godfather 1972 · TMDB 8,7') }),
    ).toHaveAttribute('href', '/film/238');

    // Sırasız satırlarda numara yok.
    const popular = screen.getByRole('region', { name: 'Popüler diziler' });
    expect(within(popular).getByRole('list').tagName).toBe('UL');
    expect(
      within(popular).getByRole('link', { name: nameOf('Breaking Bad 2008 · TMDB 9,0') }),
    ).toBeInTheDocument();
  });
});
