import type { TitleDetail, WatchProviders } from '../../lib/content';
import { formatRating, formatTmdbRating } from '../../lib/format';

/** Altyazıda en fazla bu kadar platform yazılır; tamamı detay sayfasında. */
const MAX_PROVIDERS = 3;

const providerList = (names: string[]) => {
  const shown = names.slice(0, MAX_PROVIDERS).join(', ');
  const rest = names.length - MAX_PROVIDERS;
  return rest > 0 ? `${shown} ve ${rest} platform daha` : shown;
};

const names = (list: { name: string }[]) => list.map((provider) => provider.name);

/** "IMDb 8,5 · Rotten Tomatoes %99 · Metacritic 97". Olmayan puan yazılmaz, uydurulmaz. */
export function scoreLine(title: Pick<TitleDetail, 'externalRatings' | 'rating'>): string | null {
  const external = title.externalRatings;
  const scores = [
    external?.imdb ? `IMDb ${formatRating(external.imdb.rating)}` : null,
    external?.rottenTomatoes != null ? `Rotten Tomatoes %${external.rottenTomatoes}` : null,
    external?.metacritic != null ? `Metacritic ${external.metacritic}` : null,
  ].filter((score) => score !== null);

  if (scores.length > 0) return scores.join(' · ');
  return title.rating != null ? formatTmdbRating(title.rating) : null;
}

/**
 * "Nerede?" sorusunun tek satırlık cevabı. Abonelik platformları yalnız adlarıyla yazılır
 * ("Netflix, Disney Plus"): veri zaten Türkiye'nin, bunu her seferinde söylemek kalabalık.
 * Kiralık ve satılıkta iki nokta kalıbı kalır; platform adları dinamik, ek getirilemez.
 */
export function whereLine(watch: WatchProviders | null, inTheaters: boolean): string {
  const included = watch ? [...watch.stream, ...watch.free] : [];
  if (included.length > 0) return providerList(names(included));
  if (inTheaters) return 'Sinemalarda';
  if (watch && watch.rent.length > 0) return `Kiralık: ${providerList(names(watch.rent))}`;
  if (watch && watch.buy.length > 0) return `Satın alınabilir: ${providerList(names(watch.buy))}`;
  return 'Platform bilgisi yok';
}

/** Vizyon bilgisi film detayından gelir: sunucu Türkiye gösterim tarihine bakar. */
export const isInTheaters = (detail: TitleDetail | undefined): boolean =>
  detail?.type === 'movie' && detail.inTheaters;

/** Künyede en fazla bu kadar tür yazılır. */
const MAX_GENRES = 3;

/**
 * Künyenin parçaları: ["2019", "133 dk", "16+"] ve ilk üç tür. Detay sayfası türleri Keşfet
 * bağlantısı olarak yazar, vitrin düz metin olarak (`metaLine`).
 */
export function metaParts(title: TitleDetail) {
  const length =
    title.type === 'movie'
      ? title.runtime
        ? `${title.runtime}\u00A0dk`
        : null
      : `${title.seasonCount}\u00A0sezon`;
  const facts = [title.year != null ? String(title.year) : null, length, title.certification];

  return {
    facts: facts.filter((part) => part !== null),
    genres: title.genres.slice(0, MAX_GENRES),
  };
}

/** "2019 · 133 dk · 16+ · Komedi, Gerilim, Dram" */
export function metaLine(title: TitleDetail): string {
  const { facts, genres } = metaParts(title);
  const genreText = genres.map((genre) => genre.name).join(', ');
  return [...facts, ...(genreText ? [genreText] : [])].join(' · ');
}
