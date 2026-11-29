/**
 * TMDB servis katmanı: istek + dönüştürme + önbellek. Route'lar sadece bu fonksiyonları kullanır.
 */
import type {
  ContentSummary,
  MovieDetail,
  Paginated,
  PersonDetail,
  SearchResult,
  SeasonDetail,
  TvDetail,
} from '../../domain/content.js';
import type { DiscoverQuery, DiscoverType } from '../../domain/discover.js';
import { cached } from '../../lib/api-cache.js';
import {
  demoteFewVotes,
  pickShowcase,
  poolRequests,
  rankByWeightedRating,
  WEIGHTS,
} from './ranking.js';
import { tmdbGet } from './client.js';
import { discoverParams, todayInTurkey } from './discover.js';
import {
  toMovieDetail,
  toMovieSummary,
  toPersonDetail,
  toSearchResult,
  toSeasonDetail,
  toTvDetail,
  toTvSummary,
} from './mappers.js';
import {
  biographyOnlySchema,
  movieDetailSchema,
  movieItemSchema,
  multiItemSchema,
  overviewOnlySchema,
  paginatedSchema,
  personItemSchema,
  personDetailSchema,
  seasonDetailSchema,
  tvDetailSchema,
  tvItemSchema,
} from './schemas.js';

/** Normalize biçim değişirse artırılır; eski önbellek kayıtları kendiliğinden devre dışı kalır. */
const VERSION = 9;
const key = (...parts: (string | number)[]) => ['tmdb', `v${VERSION}`, ...parts].join(':');

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

const TITLE_APPEND = 'videos,recommendations,similar,external_ids,watch/providers';
/** `language=tr-TR` videoları da Türkçeye süzer; fragman için İngilizceye de izin ver. */
const VIDEO_LANGUAGES = 'tr,en';

/** Türkçe açıklama yoksa İngilizcesi (Türkçe çevirisi olmayan yapımlarda sık). */
async function englishOverview(path: string): Promise<string | null> {
  const { overview } = await tmdbGet(path, overviewOnlySchema, { language: 'en-US' });
  return overview;
}

export function getMovie(id: number): Promise<MovieDetail> {
  return cached(key('movie', id), { ttl: DAY }, async () => {
    const raw = await tmdbGet(`/movie/${id}`, movieDetailSchema, {
      append_to_response: `${TITLE_APPEND},credits,release_dates`,
      include_video_language: VIDEO_LANGUAGES,
    });
    const movie = toMovieDetail(raw, todayInTurkey());
    movie.overview ??= await englishOverview(`/movie/${id}`);
    return movie;
  });
}

export function getTv(id: number): Promise<TvDetail> {
  return cached(key('tv', id), { ttl: DAY }, async () => {
    const raw = await tmdbGet(`/tv/${id}`, tvDetailSchema, {
      append_to_response: `${TITLE_APPEND},aggregate_credits,content_ratings`,
      include_video_language: VIDEO_LANGUAGES,
    });
    const tv = toTvDetail(raw);
    tv.overview ??= await englishOverview(`/tv/${id}`);
    return tv;
  });
}

export function getSeason(showId: number, season: number): Promise<SeasonDetail> {
  return cached(key('tv', showId, 'season', season), { ttl: DAY }, async () =>
    toSeasonDetail(showId, await tmdbGet(`/tv/${showId}/season/${season}`, seasonDetailSchema)),
  );
}

export function getPerson(id: number): Promise<PersonDetail> {
  return cached(key('person', id), { ttl: 7 * DAY }, async () => {
    const raw = await tmdbGet(`/person/${id}`, personDetailSchema, {
      append_to_response: 'combined_credits',
    });
    const person = toPersonDetail(raw);
    if (!person.biography) {
      const english = await tmdbGet(`/person/${id}`, biographyOnlySchema, { language: 'en-US' });
      person.biography = english.biography;
    }
    return person;
  });
}

/** Türe özel aramalarda TMDB `media_type` göndermez; tek dönüştürücü kullanmak için eklenir. */
const searchItemSchemas = {
  multi: multiItemSchema,
  movie: movieItemSchema.transform((item) => ({ ...item, media_type: 'movie' as const })),
  tv: tvItemSchema.transform((item) => ({ ...item, media_type: 'tv' as const })),
  person: personItemSchema.transform((item) => ({ ...item, media_type: 'person' as const })),
};
export type TmdbSearchKind = keyof typeof searchItemSchemas;

/**
 * Film, dizi ve kişi araması: "multi" hepsini birden, diğerleri tek türü arar. TMDB'nin sırası
 * korunur, neredeyse hiç oy almamış yapımlar sayfanın sonuna iner (`ranking.ts`).
 */
export function searchTmdb(
  kind: TmdbSearchKind,
  query: string,
  page: number,
): Promise<Paginated<SearchResult>> {
  const normalized = query.trim().toLocaleLowerCase('tr-TR');
  return cached(key('search', kind, normalized, page), { ttl: 6 * HOUR }, async () => {
    const raw = await tmdbGet(`/search/${kind}`, paginatedSchema(searchItemSchemas[kind]), {
      query: normalized,
      page: String(page),
      include_adult: 'false',
    });
    return {
      page: raw.page,
      totalPages: raw.total_pages,
      totalResults: raw.total_results,
      results: demoteFewVotes(raw.results).map(toSearchResult),
    };
  });
}

export type TrendingType = 'all' | 'movie' | 'tv';
export type TrendingWindow = 'day' | 'week';

/** Trendler; "all" kişileri de döndürür, onlar ayıklanır. */
export function getTrending(type: TrendingType, window: TrendingWindow): Promise<ContentSummary[]> {
  return cached(key('trending', type, window), { ttl: 3 * HOUR }, async () => {
    const raw = await tmdbGet(`/trending/${type}/${window}`, paginatedSchema(multiItemSchema));
    return raw.results.flatMap((item): ContentSummary[] => {
      const options = { withOverview: true, withBackdrop: true };
      if (item.media_type === 'movie') return [toMovieSummary(item, options)];
      if (item.media_type === 'tv') return [toTvSummary(item, options)];
      return [];
    });
  });
}

/**
 * Ana sayfa vitrini: haftanın trendlerinden ağırlıklı puanla 12 yapım (`ranking.ts`). Seçim
 * sunucuda, çünkü oy sayısı istemciye gitmiyor ve kural birim testiyle korunuyor.
 */
export function getShowcase(): Promise<ContentSummary[]> {
  return cached(key('showcase', 'week'), { ttl: 3 * HOUR }, async () => {
    const raw = await tmdbGet('/trending/all/week', paginatedSchema(multiItemSchema));
    const titles = raw.results.flatMap((item) => (item.media_type === 'person' ? [] : [item]));
    return pickShowcase(titles).map((item) => {
      const options = { withOverview: true, withBackdrop: true };
      return item.media_type === 'movie'
        ? toMovieSummary(item, options)
        : toTvSummary(item, options);
    });
  });
}

/** TMDB en fazla 500 sayfa verir; daha ilerisi istek hatasıdır. */
const MAX_PAGES = 500;

/**
 * Keşfet: süzgeçli ve sıralı film ya da dizi listesi. Ana sayfadaki "Vizyonda" ve "Popüler
 * diziler" satırları da bunun ilk sayfasıdır; "Tümünü gör" aynı listenin devamını açar.
 * Anahtar TMDB'ye giden parametrelerden kurulur; "en yeni" ve "sinemalarda" bugünün tarihini
 * taşıdığı için önbellekleri her gün yenilenir. Sahne görseli küçük perde kartı içindir.
 */
export function discoverTitles(query: DiscoverQuery): Promise<Paginated<ContentSummary>> {
  const params = discoverParams(query, todayInTurkey());
  const cacheKey = key('discover', query.type, new URLSearchParams(params).toString());
  const options = { withBackdrop: true };

  return cached(cacheKey, { ttl: 6 * HOUR }, async () => {
    if (query.type === 'movie') {
      const raw = await tmdbGet('/discover/movie', paginatedSchema(movieItemSchema), params);
      return {
        page: raw.page,
        totalPages: Math.min(raw.total_pages, MAX_PAGES),
        totalResults: raw.total_results,
        results: raw.results.map((item) => toMovieSummary(item, options)),
      };
    }
    const raw = await tmdbGet('/discover/tv', paginatedSchema(tvItemSchema), params);
    return {
      page: raw.page,
      totalPages: Math.min(raw.total_pages, MAX_PAGES),
      totalResults: raw.total_results,
      results: raw.results.map((item) => toTvSummary(item, options)),
    };
  });
}

/** Rafta 6'sı görünür; liste TMDB'nin bir sayfası kadar. */
const BEST_LIMIT = 20;

/**
 * Tüm zamanların en iyileri, ağırlıklı TMDB puanıyla (`ranking.ts`). Havuz 6 istekle kurulur ve
 * günde bir yenilenir: bu liste haftalar içinde bile neredeyse hiç değişmiyor.
 */
export function getBestTitles(type: DiscoverType): Promise<ContentSummary[]> {
  return cached(key('best', type), { ttl: DAY }, async () => {
    const requests = poolRequests(type);
    if (type === 'movie') {
      const schema = paginatedSchema(movieItemSchema);
      const pages = await Promise.all(requests.map((p) => tmdbGet('/discover/movie', schema, p)));
      const ranked = rankByWeightedRating(
        pages.flatMap((page) => page.results),
        WEIGHTS.movie,
        BEST_LIMIT,
      );
      return ranked.map((item) => toMovieSummary(item, { withBackdrop: true }));
    }
    const schema = paginatedSchema(tvItemSchema);
    const pages = await Promise.all(requests.map((p) => tmdbGet('/discover/tv', schema, p)));
    const ranked = rankByWeightedRating(
      pages.flatMap((page) => page.results),
      WEIGHTS.tv,
      BEST_LIMIT,
    );
    return ranked.map((item) => toTvSummary(item, { withBackdrop: true }));
  });
}
