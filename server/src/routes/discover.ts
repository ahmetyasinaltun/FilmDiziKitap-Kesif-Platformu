import { Router } from 'express';
import { z } from 'zod';
import {
  DISCOVER_SORTS,
  DISCOVER_TYPES,
  GENRES,
  isGenreOf,
  isSortOf,
  isTitleQuery,
  PROVIDERS,
  TITLE_TYPES,
  type DiscoverFilters,
  type DiscoverQuery,
  type ProviderSlug,
} from '../domain/discover.js';
import { publicCache } from '../middleware/cache-control.js';
import {
  discoverBooks,
  getTrendingBooks,
  getTurkishLiterature,
} from '../providers/openlibrary/index.js';
import {
  discoverTitles,
  getBestTitles,
  getShowcase,
  getTrending,
} from '../providers/tmdb/index.js';
import { pageQuery } from './params.js';

/**
 * Ana sayfa vitrinleri (vitrin, en iyiler, kitap rafları) ve Keşfet. "Vizyonda" ve "Popüler
 * diziler" satırları Keşfet listesinin ilk sayfasıdır.
 */
export const discoverRouter = Router();

const DAY = 24 * 3600;

const trendingQuery = z.object({
  type: z.enum(['all', 'movie', 'tv']).default('all'),
  window: z.enum(['day', 'week']).default('week'),
});

discoverRouter.get('/trending', publicCache(3600), async (req, res) => {
  const { type, window } = trendingQuery.parse(req.query);
  res.json(await getTrending(type, window));
});

/** Ana sayfa vitrini: haftanın trendleri ağırlıklı puanla, oysuz yapımlar hariç. */
discoverRouter.get('/showcase', publicCache(3600), async (_req, res) => {
  res.json(await getShowcase());
});

const bestQuery = z.object({ type: z.enum(TITLE_TYPES).default('movie') });

/** "En iyi filmler" ve "En iyi diziler" rafları: ağırlıklı TMDB puanı, günde bir yenilenir. */
discoverRouter.get('/best', publicCache(6 * 3600), async (req, res) => {
  const { type } = bestQuery.parse(req.query);
  res.json(await getBestTitles(type));
});

discoverRouter.get('/books/trending', publicCache(3 * 3600), async (_req, res) => {
  res.json(await getTrendingBooks());
});

discoverRouter.get('/books/turkish-literature', publicCache(6 * 3600), async (_req, res) => {
  res.json(await getTurkishLiterature());
});

/** Keşfet panelindeki seçenekler. Sabit tablo; sağlayıcıya gidilmez. */
discoverRouter.get('/filters', publicCache(DAY), (_req, res) => {
  const filters: DiscoverFilters = { genres: GENRES, providers: PROVIDERS };
  res.json(filters);
});

/** "a,b" → ["a", "b"]; boş ya da eksik değer boş liste. */
const slugList = z
  .string()
  .optional()
  .transform((value) => (value ? value.split(',').filter(Boolean) : []))
  .pipe(z.array(z.string().max(40)).max(20));

const isProvider = (slug: string): slug is ProviderSlug =>
  PROVIDERS.some((provider) => provider.slug === slug);

const year = z.coerce
  .number()
  .int('Yıl tam sayı olmalı.')
  .min(1900, 'Yıl 1900 ya da sonrası olmalı.')
  .max(2100, 'Geçersiz yıl.');

const titlesQuery = pageQuery
  .extend({
    type: z.enum(DISCOVER_TYPES).default('movie'),
    sort: z.enum(DISCOVER_SORTS).default('popular'),
    genres: slugList,
    providers: slugList,
    local: z.stringbool().default(false),
    inTheaters: z.stringbool().default(false),
    from: year.optional(),
    to: year.optional(),
  })
  .superRefine((query, ctx) => {
    for (const slug of query.genres) {
      if (!isGenreOf(query.type, slug)) {
        ctx.addIssue({ code: 'custom', path: ['genres'], message: `Geçersiz tür: ${slug}` });
      }
    }
    for (const slug of query.providers) {
      if (!isProvider(slug)) {
        ctx.addIssue({
          code: 'custom',
          path: ['providers'],
          message: `Geçersiz platform: ${slug}`,
        });
      }
    }
    if (!isSortOf(query.type, query.sort)) {
      ctx.addIssue({
        code: 'custom',
        path: ['sort'],
        message:
          query.type === 'book'
            ? 'Kitaplarda puan sırası yok.'
            : 'Baskı sırası yalnız kitaplarda var.',
      });
    }
    // Kitapta yalnız tür ve sıralama var; diğer süzgeçler sessizce düşseydi liste yanıltırdı.
    const titleOnly =
      query.providers.length > 0 ||
      query.local ||
      query.from !== undefined ||
      query.to !== undefined;
    if (query.type === 'book' && titleOnly) {
      ctx.addIssue({
        code: 'custom',
        path: ['type'],
        message: 'Kitaplarda yalnız tür ve sıralama süzgeci var.',
      });
    }
    if (query.inTheaters && query.type !== 'movie') {
      ctx.addIssue({
        code: 'custom',
        path: ['inTheaters'],
        message: 'Sinemalarda süzgeci yalnız filmlerde var.',
      });
    }
    if (query.from !== undefined && query.to !== undefined && query.from > query.to) {
      ctx.addIssue({
        code: 'custom',
        path: ['from'],
        message: 'Başlangıç yılı bitiş yılından sonra olamaz.',
      });
    }
  })
  .transform((query): DiscoverQuery => ({
    type: query.type,
    sort: query.sort,
    page: query.page,
    genres: query.genres.filter((slug) => isGenreOf(query.type, slug)),
    providers: query.providers.filter(isProvider),
    local: query.local,
    inTheaters: query.inTheaters,
    from: query.from ?? null,
    to: query.to ?? null,
  }));

/**
 * Keşfet listesi: `?type=movie&genres=gerilim,dram&providers=netflix&local=true&inTheaters=true
 * &from=1990&to=2020&sort=rating&page=1`. Aynı gruptan birden çok değer "herhangi biri", gruplar arası "ve".
 * Kitap: `?type=book&genres=polisiye,korku&sort=editions` (Open Library, yalnız Türkçe baskılar).
 */
discoverRouter.get('/titles', publicCache(3600), async (req, res) => {
  const query = titlesQuery.parse(req.query);
  if (isTitleQuery(query)) {
    res.json(await discoverTitles(query));
    return;
  }
  res.json(await discoverBooks({ ...query, type: 'book' }));
});
