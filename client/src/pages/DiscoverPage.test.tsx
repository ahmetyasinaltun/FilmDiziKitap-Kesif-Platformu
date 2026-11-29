import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AppLayout } from '../components/AppLayout';
import type { ContentSummary, DiscoverFilters } from '../lib/content';
import { mockApi, nameOf, renderApp } from '../test/app';
import { DiscoverPage } from './DiscoverPage';

const routes = [
  {
    element: <AppLayout />,
    children: [
      { path: '/kesfet', element: <DiscoverPage key="movie" type="movie" /> },
      { path: '/kesfet/dizi', element: <DiscoverPage key="tv" type="tv" /> },
      { path: '/kesfet/kitap', element: <DiscoverPage key="book" type="book" /> },
    ],
  },
];

const filters: DiscoverFilters = {
  genres: {
    movie: [
      { slug: 'dram', name: 'Dram' },
      { slug: 'gerilim', name: 'Gerilim' },
      { slug: 'belgesel', name: 'Belgesel' },
    ],
    tv: [{ slug: 'dram', name: 'Dram' }],
    book: [
      { slug: 'polisiye', name: 'Polisiye ve Gerilim' },
      { slug: 'korku', name: 'Korku' },
    ],
  },
  providers: [
    { slug: 'netflix', name: 'Netflix' },
    { slug: 'mubi', name: 'MUBI' },
  ],
};

const film = (id: string, title: string): ContentSummary => ({
  type: 'movie',
  id,
  title,
  originalTitle: null,
  year: 1999,
  poster: null,
  overview: null,
  rating: 8.4,
});

/**
 * Sunucu taklidi: sonuç sayısı süzgeçlere göre değişir. Gerilim + Netflix 53 film,
 * belgesel + MUBI hiç yok, süzgeçsiz hali popüler filmler.
 */
function mockDiscover() {
  return mockApi({
    'GET /discover/filters': { body: filters },
    'GET /discover/titles': ({ query }) => {
      const genres = query.get('genres') ?? '';
      const providers = query.get('providers') ?? '';
      const total =
        genres === 'belgesel' && providers === 'mubi'
          ? 0
          : genres === 'gerilim' && providers === 'netflix'
            ? 53
            : genres
              ? 120
              : 12775;
      const results = total === 0 ? [] : [film('550', 'Dövüş Kulübü'), film('807', 'Yedi')];
      return { body: { page: 1, totalPages: total ? 3 : 0, totalResults: total, results } };
    },
  });
}

const titleCalls = (calls: { path: string }[]) =>
  calls
    .filter((call) => call.path.startsWith('/discover/titles'))
    .map((call) => Object.fromEntries(new URLSearchParams(call.path.split('?')[1])));

describe('Keşfet', () => {
  it('süzgeç yokken şu an en popüler filmleri gösterir; menüde Keşfet seçilidir', async () => {
    const api = mockDiscover();
    renderApp(routes, '/kesfet');

    expect(await screen.findByText('Şu an en popüler filmler')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: nameOf('Dövüş Kulübü 1999 · TMDB 8,4') }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Keşfet' })).toHaveAttribute('aria-current', 'true');
    expect(titleCalls(api.calls)[0]).toEqual({ type: 'movie', sort: 'popular', page: '1' });
  });

  it('panelde seçtikçe sonuç sayısını gösterir, uygulayınca adrese yazar ve odağı geri verir', async () => {
    mockDiscover();
    const user = userEvent.setup();
    const { router } = renderApp(routes, '/kesfet');
    await screen.findByText('Şu an en popüler filmler');

    const opener = screen.getByRole('button', { name: /^Filtrele/ });
    await user.click(opener);
    const panel = screen.getByRole('dialog', { name: 'Filtrele' });
    expect(within(panel).getByRole('button', { name: 'Kapat' })).toHaveFocus();
    expect(screen.getByRole('banner')).toHaveAttribute('inert');

    await user.click(await within(panel).findByRole('checkbox', { name: 'Gerilim' }));
    await user.click(within(panel).getByRole('checkbox', { name: 'Netflix' }));
    // Liste panel açıkken değişmez; yalnız sayaç güncellenir.
    expect(router.state.location.search).toBe('');
    const apply = await within(panel).findByRole('button', { name: '53 filmi göster' });

    await user.click(apply);

    expect(router.state.location.search).toBe('?tur=gerilim&platform=netflix');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('banner')).not.toHaveAttribute('inert');
    expect(opener).toHaveFocus();
    expect(await screen.findByText('53 film')).toBeInTheDocument();
  });

  it('seçim sonuç bırakmıyorsa düğme kilitlenir, son seçimi adıyla gösterip tek dokunuşla kaldırır', async () => {
    mockDiscover();
    const user = userEvent.setup();
    renderApp(routes, '/kesfet');
    await screen.findByText('Şu an en popüler filmler');

    await user.click(screen.getByRole('button', { name: /^Filtrele/ }));
    const panel = screen.getByRole('dialog', { name: 'Filtrele' });
    await user.click(await within(panel).findByRole('checkbox', { name: 'Belgesel' }));
    await user.click(within(panel).getByRole('checkbox', { name: 'MUBI' }));

    expect(await within(panel).findByRole('button', { name: 'Sonuç yok' })).toBeDisabled();
    expect(within(panel).getByRole('status')).toHaveTextContent(
      'Bu seçimle film yok. Son seçim: MUBI',
    );

    await user.click(within(panel).getByRole('button', { name: 'MUBI süzgecini kaldır' }));

    expect(within(panel).getByRole('checkbox', { name: 'MUBI' })).not.toBeChecked();
    expect(within(panel).getByRole('checkbox', { name: 'Belgesel' })).toBeChecked();
    // Odak yeniden sayım biterken düğmeye gelir; eski "Sonuç yok" okunmamalı.
    expect(document.activeElement).toHaveAccessibleName('Sayılıyor…');
    const apply = await within(panel).findByRole('button', { name: '120 filmi göster' });
    expect(apply).toBeEnabled();
    expect(apply).toHaveFocus();
  });

  it('Escape paneli seçimleri uygulamadan kapatır', async () => {
    mockDiscover();
    const user = userEvent.setup();
    const { router } = renderApp(routes, '/kesfet');
    await screen.findByText('Şu an en popüler filmler');

    await user.click(screen.getByRole('button', { name: /^Filtrele/ }));
    const panel = screen.getByRole('dialog', { name: 'Filtrele' });
    await user.click(await within(panel).findByRole('checkbox', { name: 'Dram' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('seçili süzgeç listenin üstünden tek dokunuşla kalkar', async () => {
    mockDiscover();
    const user = userEvent.setup();
    const { router } = renderApp(routes, '/kesfet?tur=gerilim&platform=netflix');

    await user.click(await screen.findByRole('button', { name: 'Gerilim süzgecini kaldır' }));

    expect(router.state.location.search).toBe('?platform=netflix');
  });

  it('sıralama anında uygulanır ve sunucuya gider', async () => {
    const api = mockDiscover();
    const user = userEvent.setup();
    const { router } = renderApp(routes, '/kesfet');
    await screen.findByText('Şu an en popüler filmler');

    // Telefon ve geniş ekran için iki ayrı sıralama kutusu var; ikisi de aynı adresi değiştirir.
    const [sort] = screen.getAllByRole('combobox', { name: 'Sıralama' });
    await user.selectOptions(sort!, 'TMDB puanı');

    expect(router.state.location.search).toBe('?sira=puan');
    await waitFor(() => expect(titleCalls(api.calls).at(-1)).toMatchObject({ sort: 'rating' }));
    expect(await screen.findByText('TMDB puanı en yüksek filmler')).toBeInTheDocument();
  });

  it('vizyondakiler anahtarı yalnız filmde; açınca sunucuya ve seçili süzgeçlere gider', async () => {
    const api = mockDiscover();
    const user = userEvent.setup();
    const { router } = renderApp(routes, '/kesfet');
    await screen.findByText('Şu an en popüler filmler');

    // Geniş ekran sütunu: seçim anında uygulanır.
    await user.click(screen.getByRole('switch', { name: 'Yalnız vizyondakiler' }));

    expect(router.state.location.search).toBe('?vizyon=1');
    await waitFor(() =>
      expect(titleCalls(api.calls).at(-1)).toMatchObject({ type: 'movie', inTheaters: 'true' }),
    );
    expect(
      await screen.findByRole('button', { name: 'Vizyonda süzgecini kaldır' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Dizi' }));
    expect(router.state.location.search).toBe('');
    expect(await screen.findByText('Şu an en popüler diziler')).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Yalnız vizyondakiler' })).not.toBeInTheDocument();
  });

  it('kitap sekmesinde yalnız tür ve kitap sıralamaları var; seçim sunucuya kitap olarak gider', async () => {
    const api = mockDiscover();
    const user = userEvent.setup();
    const { router } = renderApp(routes, '/kesfet/kitap');

    expect(await screen.findByText('Yalnız Türkçe baskısı olan kitaplar.')).toBeInTheDocument();
    const column = screen.getByRole('complementary', { name: 'Süzgeçler' });
    await within(column).findByRole('checkbox', { name: 'Korku' });
    expect(within(column).queryByRole('group', { name: 'Platform' })).not.toBeInTheDocument();
    expect(within(column).queryByRole('switch')).not.toBeInTheDocument();
    expect(within(column).queryByRole('group', { name: 'Yıl' })).not.toBeInTheDocument();

    const [sort] = screen.getAllByRole('combobox', { name: 'Sıralama' });
    expect(
      within(sort!)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Popüler', 'En çok baskı', 'En yeni']);

    await user.click(within(column).getByRole('checkbox', { name: 'Korku' }));
    await user.selectOptions(sort!, 'En çok baskı');

    expect(router.state.location.search).toBe('?tur=korku&sira=baski');
    await waitFor(() =>
      expect(titleCalls(api.calls).at(-1)).toEqual({
        type: 'book',
        sort: 'editions',
        genres: 'korku',
        page: '1',
      }),
    );
  });

  it('diziye geçerken dizide olmayan türü bırakır, diğer süzgeçleri korur', async () => {
    mockDiscover();
    const user = userEvent.setup();
    const { router } = renderApp(routes, '/kesfet?tur=dram&tur=gerilim&yerli=1');
    await screen.findByText('120 film');

    await user.click(screen.getByRole('link', { name: 'Dizi' }));

    expect(router.state.location.pathname).toBe('/kesfet/dizi');
    expect(router.state.location.search).toBe('?tur=dram&yerli=1');
  });
});
