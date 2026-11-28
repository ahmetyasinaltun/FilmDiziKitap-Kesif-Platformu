import { Router } from 'express';
import { z } from 'zod';
import {
  DISCOVER_SORTS,
  DISCOVER_TYPES,
  GENRES,
  isGenreOf,
  PROVIDERS,
  type DiscoverFilters,
  type DiscoverQuery,
  type ProviderSlug,
} from '../domain/discover.js';
import { publicCache } from '../middleware/cache-control.js';
import { getTrendingBooks, getTurkishLiterature } from '../providers/openlibrary/index.js';
import {
  discoverTitles,
  getNowPlaying,
  getPopularTv,
  getTrending,
} from '../providers/tmdb/index.js';
import { pageQuery } from './params.js';

/** Ana sayfa vitrinleri (trendler, vizyondakiler, popüler diziler, kitap rafları) ve Keşfet. */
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

discoverRouter.get('/now-playing', publicCache(3 * 3600), async (req, res) => {
  const { page } = pageQuery.parse(req.query);
  res.json(await getNowPlaying(page));
});

discoverRouter.get('/popular-tv', publicCache(3 * 3600), async (req, res) => {
  const { page } = pageQuery.parse(req.query);
  res.json(await getPopularTv(page));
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
    from: query.from ?? null,
    to: query.to ?? null,
  }));

/**
 * Keşfet listesi: `?type=movie&genres=gerilim,dram&providers=netflix&local=true&from=1990&to=2020
 * &sort=rating&page=1`. Aynı gruptan birden çok değer "herhangi biri", gruplar arası "ve".
 */
discoverRouter.get('/titles', publicCache(3600), async (req, res) => {
  res.json(await discoverTitles(titlesQuery.parse(req.query)));
});
