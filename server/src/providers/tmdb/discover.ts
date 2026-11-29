/**
 * Keşfet sorgusunu TMDB `/discover/{movie|tv}` parametrelerine çevirir. Saf fonksiyon: ağa
 * çıkmaz, tarih dışarıdan verilir; testi kolay.
 */
import {
  GENRES,
  type DiscoverOption,
  type DiscoverQuery,
  type DiscoverSort,
  type DiscoverType,
  type GenreSlug,
  type ProviderSlug,
} from '../../domain/discover.js';

const GENRE_IDS: { [T in DiscoverType]: Record<GenreSlug<T>, number> } = {
  movie: {
    aksiyon: 28,
    komedi: 35,
    dram: 18,
    gerilim: 53,
    'bilim-kurgu': 878,
    korku: 27,
    romantik: 10749,
    animasyon: 16,
    macera: 12,
    suc: 80,
    gizem: 9648,
    fantastik: 14,
    aile: 10751,
    belgesel: 99,
    tarih: 36,
    savas: 10752,
    muzik: 10402,
    'vahsi-bati': 37,
  },
  tv: {
    dram: 18,
    komedi: 35,
    suc: 80,
    'aksiyon-macera': 10759,
    'bilim-kurgu-fantastik': 10765,
    gizem: 9648,
    animasyon: 16,
    belgesel: 99,
    aile: 10751,
    cocuk: 10762,
    'savas-politika': 10768,
    'vahsi-bati': 37,
  },
};

const PROVIDER_IDS: Record<ProviderSlug, number> = {
  netflix: 8,
  'disney-plus': 337,
  'prime-video': 119,
  'hbo-max': 1899,
  'tv-plus': 1904,
  tod: 1826,
  mubi: 11,
  crunchyroll: 283,
};

/** TMDB tür kimliğinden Keşfet'teki türe: detay sayfasındaki tür bağlantıları için. */
const GENRE_OPTIONS: Record<DiscoverType, Map<number, DiscoverOption>> = {
  movie: byTmdbId('movie'),
  tv: byTmdbId('tv'),
};

function byTmdbId(type: DiscoverType): Map<number, DiscoverOption> {
  const ids: Partial<Record<string, number>> = GENRE_IDS[type];
  return new Map(
    GENRES[type].flatMap((genre) => {
      const id = ids[genre.slug];
      return id === undefined ? [] : [[id, genre] as const];
    }),
  );
}

/**
 * Keşfet'teki kısa ad ve Türkçe ad. Detay sayfası türü bu adla yazar: TMDB "Bilim-Kurgu"
 * diyor, Keşfet çipi "Bilim Kurgu"; tıklanan ad ile açılan süzgeç aynı olmalı. Keşfet'te
 * sunulmayan türde (TV filmi, talk show) null: o tür TMDB adıyla, bağlantısız kalır.
 */
export function genreOption(type: DiscoverType, tmdbId: number): DiscoverOption | null {
  return GENRE_OPTIONS[type].get(tmdbId) ?? null;
}

/** Talk show, haber, reality, pembe dizi: dizi listelerinde (Keşfet, en iyiler) hep dışarıda. */
export const EXCLUDED_TV_GENRES = '10767,10763,10764,10766';

/** Sinema gösterimi (3) ve sınırlı gösterim (2); TMDB'nin vizyondakiler listesiyle aynı. */
export const THEATRICAL_TYPES = new Set([2, 3]);

/**
 * "Sinemalarda": Türkiye'de son altı hafta içinde vizyona girmiş filmler. 2026-11-29'da TMDB'nin
 * vizyondakiler listesiyle aynı 63 filmi verdi. Henüz vizyona girmemiş film sayılmaz.
 */
const THEATER_WEEKS = 6;

/** "2026-11-29" → { from: "2026-10-18", to: "2026-11-29" } */
export function theaterWindow(today: string): { from: string; to: string } {
  const start = new Date(`${today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - THEATER_WEEKS * 7);
  return { from: start.toISOString().slice(0, 10), to: today };
}

/** Türkiye gösterim tarihlerinden biri penceredeyse film sinemadadır. */
export function isInTheaters(releaseDates: string[], today: string): boolean {
  const { from, to } = theaterWindow(today);
  return releaseDates.some((date) => date.slice(0, 10) >= from && date.slice(0, 10) <= to);
}

/**
 * En az oy sayısı (canlı veriyle ölçüldü, 2026-11-28):
 * - Eşiksiz puan sıralamasının başı 1 oyla 10 alan yapımlarla doluyor.
 * - Filmde 1000 oy eşiği yetmedi: yeni ve hayran kitlesi güçlü yapımlar (1.479 oyla 9,0)
 *   Esaretin Bedeli'nin (31.955 oyla 8,7) üstüne çıkıyordu. Dizide 436 oylu bir anime
 *   Breaking Bad'in önündeydi. Kalıcı çözüm ağırlıklı puan; o gelene kadar eşik yüksek.
 * - Türkçe yapımlarda oy çok daha az (200'den fazla oy alan Türk filmi 25 tane); tek bir eşik
 *   onları yok ederdi, yerli süzgecinde eşik düşer.
 */
const MIN_VOTES: Record<DiscoverSort, Record<DiscoverType, { all: number; local: number }>> = {
  popular: { movie: { all: 20, local: 5 }, tv: { all: 20, local: 5 } },
  rating: { movie: { all: 2500, local: 100 }, tv: { all: 1500, local: 30 } },
  new: { movie: { all: 10, local: 3 }, tv: { all: 10, local: 3 } },
};

/**
 * Vizyondaki filmler yeni olduğu için az oyludur (2026-11-29: en çok oylusu 440). Popüler ve
 * en yeni sıralamada eşik yok, yoksa vizyondaki film listeden düşerdi. Puan sıralamasında 30 oy:
 * 63 filmin 23'ü kalıyor, 1 oyla 10 alan film başa geçmiyor.
 */
const THEATER_MIN_VOTES: Record<DiscoverSort, { all: number; local: number }> = {
  popular: { all: 0, local: 0 },
  rating: { all: 30, local: 5 },
  new: { all: 0, local: 0 },
};

const DATE_FIELD = { movie: 'primary_release_date', tv: 'first_air_date' } as const;

/** Türkiye takvimine göre bugün, "2026-11-28" */
export function todayInTurkey(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(now);
}

export function discoverParams(query: DiscoverQuery, today: string): Record<string, string> {
  const date = DATE_FIELD[query.type];
  const inTheaters = query.inTheaters && query.type === 'movie';
  const votes = inTheaters ? THEATER_MIN_VOTES[query.sort] : MIN_VOTES[query.sort][query.type];
  const sortBy = {
    popular: 'popularity.desc',
    rating: 'vote_average.desc',
    new: `${date}.desc`,
  }[query.sort];

  const params: Record<string, string> = {
    page: String(query.page),
    include_adult: 'false',
    sort_by: sortBy,
    'vote_count.gte': String(query.local ? votes.local : votes.all),
  };

  // Aynı gruptan birden çok seçim "herhangi biri": TMDB'de `|` (virgül "hepsi" olurdu).
  const genreTable: Partial<Record<string, number>> = GENRE_IDS[query.type];
  const genres = query.genres.flatMap((slug) => genreTable[slug] ?? []);
  if (genres.length > 0) params.with_genres = genres.join('|');
  if (query.type === 'tv') params.without_genres = EXCLUDED_TV_GENRES;

  if (query.providers.length > 0) {
    params.watch_region = 'TR';
    params.with_watch_providers = query.providers.map((slug) => PROVIDER_IDS[slug]).join('|');
    // Abonelikle, ücretsiz ya da reklamlı izlenenler; kiralık ve satılık sayılmaz.
    params.with_watch_monetization_types = 'flatrate|free|ads';
  }

  if (query.local) params.with_original_language = 'tr';

  // Bölgeyle birlikte `release_date`, Türkiye'deki sinema gösterim tarihine bakar.
  if (inTheaters) {
    const window = theaterWindow(today);
    params.region = 'TR';
    params.with_release_type = [...THEATRICAL_TYPES].join('|');
    params['release_date.gte'] = window.from;
    params['release_date.lte'] = window.to;
  }

  if (query.from !== null) params[`${date}.gte`] = `${query.from}-01-01`;
  const yearEnd = query.to !== null ? `${query.to}-12-31` : null;
  // "En yeni" henüz çıkmamış yapımları getirmesin.
  const latest = query.sort === 'new' && (yearEnd === null || yearEnd > today) ? today : yearEnd;
  if (latest !== null) params[`${date}.lte`] = latest;

  return params;
}
