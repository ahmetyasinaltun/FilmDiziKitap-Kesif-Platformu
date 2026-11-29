import { describe, expect, it } from 'vitest';
import {
  demoteFewVotes,
  pickShowcase,
  poolRequests,
  rankByWeightedRating,
  WEIGHTS,
  weightedRating,
} from './ranking.js';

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

describe('pickShowcase', () => {
  const trend = (id: number, vote_average: number, vote_count: number, backdrop = true) => ({
    id,
    vote_average,
    vote_count,
    backdrop_path: backdrop ? `/b${id}.jpg` : null,
  });

  it('az oylu yüksek puan çok oylu yapımın arkasına iner (2026-11-29 trendleri)', () => {
    const fewVotes = trend(1, 9.0, 11); // Fool Night
    const blockbuster = trend(2, 8.5, 7_193); // Örümcek-Adam: Yepyeni Bir Gün
    const newRelease = trend(3, 8.5, 278); // Her Şey Ortada
    const ids = pickShowcase([fewVotes, newRelease, blockbuster]).map((item) => item.id);
    expect(ids).toEqual([2, 3, 1]);
  });

  it('oyu olmayan ve sahne görseli olmayan yapım vitrine girmez', () => {
    const unreleased = trend(1, 0, 0); // Avengers: Doomsday
    const noBackdrop = trend(2, 8, 5_000, false);
    const kept = trend(3, 7, 300);
    expect(pickShowcase([unreleased, noBackdrop, kept]).map((item) => item.id)).toEqual([3]);
  });

  it('aynı kimlikli film ve diziyi ayrı yapım sayar, en fazla 12 yapım verir', () => {
    const movie = { ...trend(1396, 7.5, 900), media_type: 'movie' };
    const tv = { ...trend(1396, 9.0, 19_000), media_type: 'tv' };
    expect(pickShowcase([movie, tv]).map((item) => item.media_type)).toEqual(['tv', 'movie']);

    const many = Array.from({ length: 20 }, (_, index) => trend(index + 1, 7, 100 + index));
    expect(pickShowcase(many)).toHaveLength(12);
  });
});

describe('demoteFewVotes', () => {
  const work = (title: string, vote_count: number, media_type = 'movie') => ({
    title,
    vote_count,
    media_type,
  });

  it('TMDB sırasını korur, 10 oydan azı sona alır (2026-11-29 "inception" araması)', () => {
    const results = [
      work('Inception', 40_856),
      work('Bikini Inception', 5),
      work('Inception: The Cobol Job', 322),
      work('WWA The Inception', 6),
      work('El crack cero', 40),
    ];
    expect(demoteFewVotes(results).map((item) => item.title)).toEqual([
      'Inception',
      'Inception: The Cobol Job',
      'El crack cero',
      'Bikini Inception',
      'WWA The Inception',
    ]);
  });

  it('eşikteki yapım yerinde kalır; kişiler oy taşımaz, yerinde kalır', () => {
    const results = [
      work('Harry Potter', 0, 'tv'),
      { title: 'Daniel Radcliffe', media_type: 'person' },
      work('The Office', 10, 'tv'),
    ];
    expect(demoteFewVotes(results).map((item) => item.title)).toEqual([
      'Daniel Radcliffe',
      'The Office',
      'Harry Potter',
    ]);
  });
});
