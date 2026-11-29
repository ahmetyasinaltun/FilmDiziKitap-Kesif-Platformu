import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { LibraryItem, Paginated } from '../lib/content';
import { mockApi, renderApp } from '../test/app';
import { ProfilePage } from './ProfilePage';

const routes = [{ path: '/u/:username', element: <ProfilePage /> }];

const entry = (id: string, title: string, rating: number | null): LibraryItem => ({
  status: rating === null ? 'planned' : 'completed',
  rating,
  finishedAt: null,
  updatedAt: '2026-11-29T10:00:00.000Z',
  content: { type: 'movie', id, title, year: 2010, poster: null },
});

// Sunucunun döndüreceği sıralar (sıralamanın kendisi sunucuda, veritabanı testlerinde).
const ORDERS: Record<string, LibraryItem[]> = {
  added: [entry('1', 'Zindan', null), entry('2', 'Çalıkuşu', 7), entry('3', 'Amélie', 9)],
  rating: [entry('3', 'Amélie', 9), entry('2', 'Çalıkuşu', 7), entry('1', 'Zindan', null)],
  title: [entry('3', 'Amélie', 9), entry('2', 'Çalıkuşu', 7), entry('1', 'Zindan', null)],
};

const page = (results: LibraryItem[]): Paginated<LibraryItem> => ({
  page: 1,
  totalPages: results.length > 0 ? 1 : 0,
  totalResults: results.length,
  results,
});

/** Kütüphane istekleri (oturum isteği `/auth/me` araya girer). */
const libraryCalls = (calls: { path: string }[]) =>
  calls.map((call) => call.path).filter((path) => path.startsWith('/users/'));

/** Kart adları, ekrandaki sırayla (görünmez heceleme tireleri olmadan). */
const cardTitles = () =>
  screen
    .getAllByRole('heading', { level: 3 })
    .map((heading) => (heading.textContent ?? '').replaceAll('­', ''));

describe('profil kütüphanesinde sıralama', () => {
  it('seçim adrese yazılır ve sunucuya gider; yeni sıra gelene kadar eski kayıtlar durur', async () => {
    let release = () => {};
    const api = mockApi({
      'GET /users/ahmet/library': async ({ query }) => {
        const sort = query.get('sort') ?? 'added';
        // Ad sırası bekletilir: yüklenirken ızgaranın ve seçimin yerinde kaldığı görülsün.
        if (sort === 'title') await new Promise<void>((resolve) => (release = resolve));
        return { body: page(ORDERS[sort] ?? []) };
      },
    });
    const user = userEvent.setup();
    const { router } = renderApp(routes, '/u/ahmet');

    expect(await screen.findByText('3 kayıt')).toBeInTheDocument();
    expect(cardTitles()).toEqual(['Zindan', 'Çalıkuşu', 'Amélie']);
    // Varsayılan sıra (son eklenen) ne adrese ne isteğe yazılır.
    expect(libraryCalls(api.calls).at(-1)).toBe('/users/ahmet/library?page=1');

    const sort = screen.getByRole('combobox', { name: 'Sıralama' });
    expect(Array.from((sort as HTMLSelectElement).options, (option) => option.text)).toEqual([
      'Son eklenen',
      'En yüksek puan',
      'Ada göre',
    ]);

    await user.selectOptions(sort, 'Ada göre');

    expect(router.state.location.search).toBe('?sira=ad');
    await waitFor(() =>
      expect(libraryCalls(api.calls).at(-1)).toBe('/users/ahmet/library?page=1&sort=title'),
    );
    // Yanıt gelmedi: eski kayıtlar ızgarada, seçim kutusu aynı öğe ve odakta.
    expect(cardTitles()).toEqual(['Zindan', 'Çalıkuşu', 'Amélie']);
    expect(screen.getByRole('combobox', { name: 'Sıralama' })).toBe(sort);
    expect(sort).toHaveFocus();

    release();
    await waitFor(() => expect(cardTitles()).toEqual(['Amélie', 'Çalıkuşu', 'Zindan']));
    expect(sort).toHaveFocus();
  });

  it('puan sırasında puansızların sonda olduğunu söyler; süzgeçlerle birlikte gider', async () => {
    const api = mockApi({
      'GET /users/ahmet/library': ({ query }) => ({
        body: page(ORDERS[query.get('sort') ?? 'added'] ?? []),
      }),
    });
    renderApp(routes, '/u/ahmet?tur=film&durum=bitti&sira=puan');

    expect(await screen.findByText('Puansız kayıtlar sonda.')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Sıralama' })).toHaveValue('rating');
    expect(libraryCalls(api.calls).at(-1)).toBe(
      '/users/ahmet/library?page=1&type=movie&status=completed&sort=rating',
    );
  });

  it('boş kütüphanede sıralama yok', async () => {
    mockApi({ 'GET /users/ahmet/library': { body: page([]) } });
    renderApp(routes, '/u/ahmet');

    expect(await screen.findByText('Bu kütüphane henüz boş.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Sıralama' })).not.toBeInTheDocument();
  });
});
