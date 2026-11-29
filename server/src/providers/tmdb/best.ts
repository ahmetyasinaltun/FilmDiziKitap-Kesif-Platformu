/**
 * "En iyi filmler" ve "En iyi diziler" rafları: ağırlıklı TMDB puanı (IMDb Top 250'nin de
 * kullandığı Bayes ortalaması). Saf fonksiyonlar: ağa çıkmaz, testi kolay.
 *
 * Neden yalnız oy eşiği değil: 1000 oy eşiğiyle bile yeni ve hayran kitlesi güçlü yapımlar
 * (1.479 oyla 9,0) Esaretin Bedeli'nin (31.959 oyla 8,7) üstüne çıkıyordu. Ağırlıklı puanda
 * az oylu yapımın puanı ortalamaya doğru çekilir, çok oylu yapımınki olduğu gibi kalır.
 */
import type { DiscoverType } from '../../domain/discover.js';
import { EXCLUDED_TV_GENRES } from './discover.js';

export interface WeightSettings {
  /** Puanın yarı yarıya güvenilir sayıldığı oy sayısı */
  m: number;
  /** Az oylu yapımın puanının çekildiği ortalama */
  c: number;
}

/**
 * Ayarlar canlı veriyle seçildi (2026-11-29). `c`, adayların değil genel ortalamanın yakını:
 * adaylar zaten en iyiler olduğundan onların ortalaması (8,6) az oylu yapımı neredeyse hiç
 * çekmiyordu, 1.032 oylu bir dizi Breaking Bad'in hemen altına çıktı.
 */
export const WEIGHTS: Record<DiscoverType, WeightSettings> = {
  movie: { m: 5000, c: 7 },
  tv: { m: 3000, c: 7 },
};

export function weightedRating(rating: number, votes: number, { m, c }: WeightSettings): number {
  return (votes / (votes + m)) * rating + (m / (votes + m)) * c;
}

/**
 * Aday havuzu iki sıradan kurulur: TMDB puanı en yüksekler ve en çok oy alanlar. Yalnız puan
 * sırası Yıldızlararası'nı (8,5 ve 42.000 oy) kaçırıyordu. Her sıradan 3 sayfa yetiyor: ölçümde
 * ilk 20, 5'er sayfayla kurulan havuzla aynı çıktı.
 */
export const POOL_PAGES = 3;
const POOL_SORTS = ['vote_average.desc', 'vote_count.desc'] as const;
const POOL_MIN_VOTES: Record<DiscoverType, number> = { movie: 1000, tv: 500 };

/** Havuz için TMDB `/discover/{type}` istekleri (sayfa başına bir parametre kümesi). */
export function poolRequests(type: DiscoverType): Record<string, string>[] {
  return POOL_SORTS.flatMap((sort) =>
    Array.from({ length: POOL_PAGES }, (_, index) => ({
      page: String(index + 1),
      sort_by: sort,
      'vote_count.gte': String(POOL_MIN_VOTES[type]),
      include_adult: 'false',
      ...(type === 'tv' ? { without_genres: EXCLUDED_TV_GENRES } : {}),
    })),
  );
}

interface Rated {
  id: number;
  vote_average: number;
  vote_count: number;
}

/** İki sıradan gelen tekrarları atar, ağırlıklı puana göre dizer. */
export function rankByWeightedRating<T extends Rated>(
  items: T[],
  settings: WeightSettings,
  limit: number,
): T[] {
  const unique = [...new Map(items.map((item) => [item.id, item])).values()];
  const score = (item: T) => weightedRating(item.vote_average, item.vote_count, settings);
  return unique.toSorted((a, b) => score(b) - score(a)).slice(0, limit);
}
