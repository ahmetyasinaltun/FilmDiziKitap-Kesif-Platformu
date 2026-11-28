import { describe, expect, it } from 'vitest';
import type { DiscoverQuery } from '../../domain/discover.js';
import { discoverParams, todayInTurkey } from './discover.js';

const TODAY = '2026-11-28';
const query = (patch: Partial<DiscoverQuery> = {}): DiscoverQuery => ({
  type: 'movie',
  genres: [],
  providers: [],
  local: false,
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

describe('todayInTurkey', () => {
  it('günü Türkiye saatine göre verir', () => {
    // UTC'de 28 Kasım 22:30, İstanbul'da 29 Kasım 01:30.
    expect(todayInTurkey(new Date('2026-11-28T22:30:00Z'))).toBe('2026-11-29');
  });
});
