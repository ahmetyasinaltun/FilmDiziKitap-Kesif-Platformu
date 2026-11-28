import { describe, expect, it } from 'vitest';
import type { DiscoverFilters } from '../../lib/content';
import {
  addedFilter,
  apiParams,
  filterCount,
  filterLabel,
  hasFilter,
  readState,
  removeFilter,
  switchType,
  writeParams,
  yearLabel,
  type DiscoverState,
} from './discover-state';

const filters: DiscoverFilters = {
  genres: {
    movie: [
      { slug: 'dram', name: 'Dram' },
      { slug: 'gerilim', name: 'Gerilim' },
    ],
    tv: [{ slug: 'dram', name: 'Dram' }],
  },
  providers: [{ slug: 'netflix', name: 'Netflix' }],
};

const read = (search: string) => readState('movie', new URLSearchParams(search));

describe('Keşfet durumu ve adres', () => {
  it('adresi okur ve aynı adresi geri yazar', () => {
    const search = 'tur=gerilim&tur=dram&platform=netflix&yerli=1&yil=1990-2020&sira=puan';
    const state = read(search);

    expect(state).toEqual({
      type: 'movie',
      genres: ['gerilim', 'dram'],
      providers: ['netflix'],
      local: true,
      from: 1990,
      to: 2020,
      sort: 'rating',
    });
    expect(writeParams(state).toString()).toBe(search);
  });

  it('boş durum boş adres yazar; varsayılan sıralama adrese girmez', () => {
    expect(writeParams(read('')).toString()).toBe('');
  });

  it('bozuk değerleri yok sayar, tekrarları birleştirir', () => {
    expect(read('tur=dram&tur=dram&yil=abc-2020&sira=bilinmeyen')).toMatchObject({
      genres: ['dram'],
      from: null,
      to: 2020,
      sort: 'popular',
    });
  });

  it('sunucuya virgüllü listelerle gider', () => {
    const params = apiParams(read('tur=gerilim&tur=dram&platform=netflix&yerli=1&yil=1990-'));
    expect(Object.fromEntries(params)).toEqual({
      type: 'movie',
      sort: 'popular',
      genres: 'gerilim,dram',
      providers: 'netflix',
      local: 'true',
      from: '1990',
    });
  });

  it('yıl aralığını tek süzgeç sayar', () => {
    expect(filterCount(read('tur=dram&platform=netflix&yerli=1&yil=1990-2020'))).toBe(4);
  });

  it('diziye geçerken dizide olmayan türü düşürür, diğer süzgeçleri korur', () => {
    const state: DiscoverState = read('tur=dram&tur=gerilim&platform=netflix&sira=yeni');
    expect(switchType(state, 'tv', filters)).toMatchObject({
      type: 'tv',
      genres: ['dram'],
      providers: ['netflix'],
      sort: 'new',
    });
  });

  it('yeni eklenen süzgeci bulur, adını yazar ve kaldırır', () => {
    const before = read('tur=dram');
    const after = read('tur=dram&platform=netflix');
    const added = addedFilter(before, after);

    expect(added).toEqual({ kind: 'provider', slug: 'netflix' });
    expect(hasFilter(after, added!)).toBe(true);
    expect(filterLabel(after, added!, filters)).toBe('Netflix');
    expect(removeFilter(after, added!)).toEqual(before);

    // Kaldırma ve yıl temizleme "eklenen" sayılmaz.
    expect(addedFilter(after, before)).toBeNull();
    expect(addedFilter(read('yil=1990-'), read(''))).toBeNull();
    const years = addedFilter(read(''), read('yil=1990-2000'));
    expect(years).toEqual({ kind: 'years' });
    expect(filterLabel(read('yil=1990-2000'), years!, filters)).toBe('1990–2000');
  });

  it('yıl aralığını Türkçe yazar', () => {
    expect(yearLabel(1990, 2020)).toBe('1990–2020');
    expect(yearLabel(1990, null)).toBe('1990 ve sonrası');
    expect(yearLabel(null, 2020)).toBe('2020 ve öncesi');
    expect(yearLabel(2020, 2020)).toBe('2020');
    expect(yearLabel(null, null)).toBeNull();
  });
});
