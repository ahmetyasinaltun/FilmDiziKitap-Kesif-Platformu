import { describe, expect, it } from 'vitest';
import type { DiscoverQuery } from '../../domain/discover.js';
import {
  discoverParams,
  genreOption,
  isInTheaters,
  theaterWindow,
  todayInTurkey,
} from './discover.js';

const TODAY = '2026-11-28';
const query = (patch: Partial<DiscoverQuery> = {}): DiscoverQuery => ({
  type: 'movie',
  genres: [],
  providers: [],
  local: false,
  inTheaters: false,
  from: null,
  to: null,
  sort: 'popular',
  page: 1,
  ...patch,
});

describe('discoverParams', () => {
  it('süzgeçsiz hali popülerlik sırası ve düşük bir oy tabanıdır', () => {
    expect(discoverParams(query(), TODAY)).toEqual({
      page: '1',
      include_adult: 'false',
      sort_by: 'popularity.desc',
      'vote_count.gte': '20',
    });
  });

  it('aynı gruptan birden çok tür "herhangi biri" olur', () => {
    const params = discoverParams(query({ genres: ['komedi', 'romantik'] }), TODAY);
    expect(params.with_genres).toBe('35|10749');
  });

  it('dizide türler dizi kimlikleriyle eşlenir, talk show ve reality hep dışarıda', () => {
    const params = discoverParams(query({ type: 'tv', genres: ['aksiyon-macera'] }), TODAY);
    expect(params.with_genres).toBe('10759');
    expect(params.without_genres).toBe('10767,10763,10764,10766');
  });

  it('platformlar Türkiye bölgesinde, abonelik ve ücretsiz yayınla aranır', () => {
    const params = discoverParams(query({ providers: ['netflix', 'disney-plus'] }), TODAY);
    expect(params).toMatchObject({
      watch_region: 'TR',
      with_watch_providers: '8|337',
      with_watch_monetization_types: 'flatrate|free|ads',
    });
  });

  it('puan sıralaması yüksek oy eşiği ister; yerli süzgecinde eşik düşer', () => {
    expect(discoverParams(query({ sort: 'rating' }), TODAY)).toMatchObject({
      sort_by: 'vote_average.desc',
      'vote_count.gte': '2500',
    });
    expect(discoverParams(query({ sort: 'rating', local: true }), TODAY)).toMatchObject({
      'vote_count.gte': '100',
      with_original_language: 'tr',
    });
    expect(discoverParams(query({ type: 'tv', sort: 'rating' }), TODAY)['vote_count.gte']).toBe(
      '1500',
    );
  });

  it('yıl aralığı filmde vizyon, dizide ilk yayın tarihine uygulanır', () => {
    expect(discoverParams(query({ from: 1990, to: 2020 }), TODAY)).toMatchObject({
      'primary_release_date.gte': '1990-01-01',
      'primary_release_date.lte': '2020-12-31',
    });
    expect(discoverParams(query({ type: 'tv', from: 2010 }), TODAY)).toMatchObject({
      'first_air_date.gte': '2010-01-01',
    });
  });

  it('"en yeni" henüz çıkmamış yapımları getirmez; geçmiş bir yıl sınırını korur', () => {
    expect(discoverParams(query({ sort: 'new' }), TODAY)).toMatchObject({
      sort_by: 'primary_release_date.desc',
      'primary_release_date.lte': TODAY,
    });
    expect(discoverParams(query({ sort: 'new', to: 2030 }), TODAY)).toMatchObject({
      'primary_release_date.lte': TODAY,
    });
    expect(
      discoverParams(query({ sort: 'new', to: 2000 }), TODAY)['primary_release_date.lte'],
    ).toBe('2000-12-31');
  });
});

describe('sinemalarda', () => {
  it('Türkiye sinema gösterimini son altı haftayla süzer ve oy eşiğini kaldırır', () => {
    expect(discoverParams(query({ inTheaters: true }), TODAY)).toEqual({
      page: '1',
      include_adult: 'false',
      sort_by: 'popularity.desc',
      'vote_count.gte': '0',
      region: 'TR',
      with_release_type: '2|3',
      'release_date.gte': '2026-10-17',
      'release_date.lte': TODAY,
    });
  });

  it('puan sıralamasında düşük bir eşik kalır, yerli süzgeciyle daha da düşer', () => {
    expect(discoverParams(query({ inTheaters: true, sort: 'rating' }), TODAY)).toMatchObject({
      'vote_count.gte': '30',
    });
    expect(
      discoverParams(query({ inTheaters: true, sort: 'rating', local: true }), TODAY),
    ).toMatchObject({ 'vote_count.gte': '5', with_original_language: 'tr' });
  });

  it('dizide sinema süzgeci yok sayılır', () => {
    const params = discoverParams(query({ type: 'tv', inTheaters: true }), TODAY);
    expect(params).not.toHaveProperty('with_release_type');
    expect(params['vote_count.gte']).toBe('20');
  });

  it('pencere ay ve yıl sınırlarını doğru geçer', () => {
    expect(theaterWindow('2026-01-10')).toEqual({ from: '2025-11-29', to: '2026-01-10' });
  });

  it('gösterim tarihlerinden biri penceredeyse film sinemadadır', () => {
    expect(isInTheaters(['2026-11-20T00:00:00.000Z'], TODAY)).toBe(true);
    expect(isInTheaters(['2026-10-16T00:00:00.000Z'], TODAY)).toBe(false);
    // Vizyona henüz girmedi.
    expect(isInTheaters(['2026-12-04T00:00:00.000Z'], TODAY)).toBe(false);
    // Eski gösterim ve yeniden vizyon: biri yeter.
    expect(isInTheaters(['1994-09-23', '2026-11-27'], TODAY)).toBe(true);
    expect(isInTheaters([], TODAY)).toBe(false);
  });
});

describe('genreOption', () => {
  it('TMDB tür kimliğini film ya da dizi tablosuna göre Keşfet türüne çevirir', () => {
    expect(genreOption('movie', 878)).toEqual({ slug: 'bilim-kurgu', name: 'Bilim Kurgu' });
    expect(genreOption('tv', 10765)?.slug).toBe('bilim-kurgu-fantastik');
    expect(genreOption('movie', 10765)).toBeNull();
    // TV filmi Keşfet'te yok.
    expect(genreOption('movie', 10770)).toBeNull();
  });
});

describe('todayInTurkey', () => {
  it('günü Türkiye saatine göre verir', () => {
    // UTC'de 28 Kasım 22:30, İstanbul'da 29 Kasım 01:30.
    expect(todayInTurkey(new Date('2026-11-28T22:30:00Z'))).toBe('2026-11-29');
  });
});
