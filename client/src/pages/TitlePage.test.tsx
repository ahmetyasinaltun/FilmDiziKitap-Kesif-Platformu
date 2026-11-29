import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TitleDetail } from '../lib/content';
import { mockApi, renderApp } from '../test/app';
import { TitlePage } from './TitlePage';

const routes = [{ path: '/film/:id', element: <TitlePage type="movie" /> }];

const interstellar: TitleDetail = {
  type: 'movie',
  id: '157336',
  title: 'Interstellar',
  originalTitle: null,
  localTitle: 'Yıldızlararası',
  year: 2014,
  poster: null,
  overview: null,
  rating: 8.5,
  tagline: null,
  backdrop: null,
  genres: [],
  voteCount: 35000,
  imdbId: null,
  certification: null,
  trailer: null,
  cast: [],
  recommendations: [],
  watchProviders: {
    link: null,
    stream: [{ id: 8, name: 'Netflix', logo: null }],
    free: [],
    rent: [],
    buy: [],
  },
  externalRatings: null,
  releaseDate: '2014-11-05',
  inTheaters: false,
  runtime: 169,
  directors: [],
  writers: [],
  collection: null,
};

describe('film sayfası', () => {
  it('başlıkta orijinal ad, altında Türkçe ad; platformlar yalnız adlarıyla', async () => {
    mockApi({
      'GET /movies/157336': { body: interstellar },
    });
    renderApp(routes, '/film/157336');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Interstellar' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Türkçe adı: Yıldızlararası')).toBeInTheDocument();
    // Karar altyazısı iki satır: puan, alt satırda "Türkiye'de: Netflix" değil yalnız "Netflix".
    expect(
      await screen.findByText(
        (_, element) => element?.tagName === 'P' && element.textContent === 'TMDB 8,5Netflix',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Türkiye'de/)).not.toBeInTheDocument();
  });

  it('Türkçe adı orijinal adıyla aynıysa ikinci bir ad satırı göstermez', async () => {
    mockApi({
      'GET /movies/157336': { body: { ...interstellar, title: 'Kış Uykusu', localTitle: null } },
    });
    renderApp(routes, '/film/157336');

    await screen.findByRole('heading', { level: 1, name: 'Kış Uykusu' });
    expect(screen.queryByText(/Türkçe adı/)).not.toBeInTheDocument();
  });

  it('künyedeki türler Keşfet’te o türü açar; Keşfet’te olmayan tür düz metin kalır', async () => {
    mockApi({
      'GET /movies/157336': {
        body: {
          ...interstellar,
          genres: [
            { id: 878, name: 'Bilim Kurgu', slug: 'bilim-kurgu' },
            { id: 10770, name: 'TV filmi', slug: null },
          ],
        },
      },
    });
    renderApp(routes, '/film/157336');

    const link = await screen.findByRole('link', { name: 'Bilim Kurgu' });
    expect(link).toHaveAttribute('href', '/kesfet?tur=bilim-kurgu');
    expect(screen.queryByRole('link', { name: 'TV filmi' })).not.toBeInTheDocument();
    expect(link.parentElement).toHaveTextContent('2014 · 169 dk · Bilim Kurgu, TV filmi');
  });

  it('vizyondaki filmde platform yoksa altyazı ve nerede izlenir "Sinemalarda" der', async () => {
    mockApi({
      'GET /movies/157336': { body: { ...interstellar, watchProviders: null, inTheaters: true } },
    });
    renderApp(routes, '/film/157336');

    expect(
      await screen.findByText(
        (_, element) => element?.tagName === 'P' && element.textContent === 'TMDB 8,5Sinemalarda',
      ),
    ).toBeInTheDocument();
    const where = screen.getByRole('region', { name: 'Nerede izlenir' });
    expect(within(where).getByText('Sinemalarda')).toBeInTheDocument();
  });
});
