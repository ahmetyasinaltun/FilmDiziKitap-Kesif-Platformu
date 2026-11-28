import { screen } from '@testing-library/react';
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
  runtime: 169,
  directors: [],
  writers: [],
  collection: null,
};

describe('film sayfası', () => {
  it('başlıkta orijinal ad, altında Türkçe ad; platformlar yalnız adlarıyla', async () => {
    mockApi({
      'GET /movies/157336': { body: interstellar },
      'GET /discover/now-playing': {
        body: { page: 1, totalPages: 1, totalResults: 0, results: [] },
      },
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
      'GET /discover/now-playing': {
        body: { page: 1, totalPages: 1, totalResults: 0, results: [] },
      },
    });
    renderApp(routes, '/film/157336');

    await screen.findByRole('heading', { level: 1, name: 'Kış Uykusu' });
    expect(screen.queryByText(/Türkçe adı/)).not.toBeInTheDocument();
  });
});
