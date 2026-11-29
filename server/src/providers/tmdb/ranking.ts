/**
 * Ağırlıklı TMDB puanıyla sıralama (IMDb Top 250'nin de kullandığı Bayes ortalaması): "En iyi
 * filmler" ve "En iyi diziler" rafları ile ana sayfa vitrini. Saf fonksiyonlar: ağa çıkmaz,
 * testi kolay.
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

const byWeightedRating =
  (settings: WeightSettings) =>
  (a: Rated, b: Rated): number =>
    weightedRating(b.vote_average, b.vote_count, settings) -
    weightedRating(a.vote_average, a.vote_count, settings);

/** İki sıradan gelen tekrarları atar, ağırlıklı puana göre dizer. Tek türlü listeler içindir. */
export function rankByWeightedRating<T extends Rated>(
  items: T[],
  settings: WeightSettings,
  limit: number,
): T[] {
  const unique = [...new Map(items.map((item) => [item.id, item])).values()];
  return unique.toSorted(byWeightedRating(settings)).slice(0, limit);
}

/**
 * Vitrin haftanın yeni yapımlarından kurulur; onların oyu tüm zamanların klasiklerinden çok
 * daha az olduğu için eşik düşük (2026-11-29 ölçümü: 7.193 oylu yapım başa geçiyor, 278 oyla
 * 8,5 alan üçüncü, 11 oyla 9,0 alan onuncu). Önceden sıra yalnız puana bakıyordu ve vitrin
 * 11 oylu yapımla açılıyordu.
 */
export const SHOWCASE_WEIGHTS: WeightSettings = { m: 500, c: 7 };
export const SHOWCASE_SIZE = 12;

/**
 * Aramada TMDB'nin alaka sırası çoğu zaman doğru, ama arkasına neredeyse hiç oy almamış
 * yapımlar giriyor ("inception" → 2. sırada 5 oylu "Bikini Inception"; "harry potter" → 1.
 * sırada henüz yayınlanmamış 0 oylu dizi). Eşik bilerek düşük: 50 oy, az oylu Türk
 * yapımlarının sırasını bozuyor ve "the office" aramasında alakasız bir diziyi öne alıyordu.
 */
export const SEARCH_MIN_VOTES = 10;

/**
 * Sıra korunur, yalnız eşiğin altındaki film ve diziler sayfanın sonuna iner (kendi aralarında
 * yine TMDB sırasıyla). Kişilerin oyu yok, yerlerinde kalır. Sıralama sayfa içindedir: TMDB
 * sonuçları 20'şer verir, sonraki sayfa ayrı istektir (kullanıcı kararı, 2026-11-29).
 */
export function demoteFewVotes<T extends { media_type: string; vote_count?: number }>(
  items: T[],
): T[] {
  const fewVotes = (item: T) =>
    item.media_type !== 'person' && (item.vote_count ?? 0) < SEARCH_MIN_VOTES;
  return [...items.filter((item) => !fewVotes(item)), ...items.filter(fewVotes)];
}

interface ShowcaseCandidate extends Rated {
  backdrop_path: string | null;
}

/**
 * Ana sayfa vitrini: haftanın trendleri ağırlıklı puanla. Perdede görsel olmadan sahne
 * kurulamadığı için sahne görseli şart. Hiç oyu olmayan yapım (çoğu henüz vizyona girmemiş:
 * Avengers: Doomsday) vitrine girmez: "bu akşam ne izlesem?" sorusunun cevabı değil
 * (kullanıcı kararı, 2026-11-29). Liste film ve dizi karışık olduğu için tekrar ayıklanmaz:
 * aynı kimlik bir filmde ve bir dizide ayrı yapımdır.
 */
export function pickShowcase<T extends ShowcaseCandidate>(items: T[]): T[] {
  return items
    .filter((item) => item.backdrop_path && item.vote_count > 0)
    .toSorted(byWeightedRating(SHOWCASE_WEIGHTS))
    .slice(0, SHOWCASE_SIZE);
}
