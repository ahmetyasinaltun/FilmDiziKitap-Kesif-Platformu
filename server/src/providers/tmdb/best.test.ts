import { describe, expect, it } from 'vitest';
import { poolRequests, rankByWeightedRating, WEIGHTS, weightedRating } from './best.js';

const film = (id: number, vote_average: number, vote_count: number) => ({
  id,
  vote_average,
  vote_count,
});

describe('weightedRating', () => {
  it('çok oylu yapımın puanı neredeyse aynı kalır, az oylununki ortalamaya çekilir', () => {
    const settings = { m: 5000, c: 7 };
    expect(weightedRating(8.7, 31_959, settings)).toBeCloseTo(8.47, 2);
    expect(weightedRating(9.0, 1_479, settings)).toBeCloseTo(7.46, 2);
  });
});

describe('rankByWeightedRating', () => {
  // 2026-11-29 ölçümünden: yalnız oy eşiğiyle sıralanınca Avatar Aang Esaretin Bedeli'nin önüne
  // geçiyor, Yıldızlararası ilk 20'ye hiç giremiyordu.
  const shawshank = film(278, 8.7, 31_959);
  const avatarAang = film(1, 9.0, 1_479);
  const interstellar = film(157336, 8.5, 42_060);
  const fanFavourite = film(2, 8.6, 4_806);

  it('az oylu yüksek puanı çok oylu klasiklerin arkasına alır', () => {
    const ranked = rankByWeightedRating(
      [avatarAang, fanFavourite, interstellar, shawshank],
      WEIGHTS.movie,
      4,
    );
    expect(ranked.map((item) => item.id)).toEqual([278, 157336, 2, 1]);
  });

  it('iki sıradan gelen aynı yapımı bir kez sayar ve sınırı uygular', () => {
    const ranked = rankByWeightedRating(
      [shawshank, interstellar, shawshank, avatarAang],
      WEIGHTS.movie,
      2,
    );
    expect(ranked.map((item) => item.id)).toEqual([278, 157336]);
  });
});

describe('poolRequests', () => {
  it('havuzu puan ve oy sırasından üçer sayfayla kurar', () => {
    const requests = poolRequests('movie');
    expect(requests).toHaveLength(6);
    expect(requests.map((r) => `${r.sort_by}:${r.page}`)).toEqual([
      'vote_average.desc:1',
      'vote_average.desc:2',
      'vote_average.desc:3',
      'vote_count.desc:1',
      'vote_count.desc:2',
      'vote_count.desc:3',
    ]);
    expect(requests[0]).toMatchObject({ 'vote_count.gte': '1000', include_adult: 'false' });
    expect(requests[0]).not.toHaveProperty('without_genres');
  });

  it('dizide talk show ve reality hep dışarıda, oy tabanı daha düşük', () => {
    expect(poolRequests('tv')[0]).toMatchObject({
      'vote_count.gte': '500',
      without_genres: '10767,10763,10764,10766',
    });
  });
});
