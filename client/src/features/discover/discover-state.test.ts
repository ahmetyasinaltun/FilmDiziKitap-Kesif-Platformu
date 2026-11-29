import { describe, expect, it } from 'vitest';
import type { DiscoverFilters } from '../../lib/content';
import {
  addedFilter,
  apiParams,
  discoverLink,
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
    book: [
      { slug: 'polisiye', name: 'Polisiye ve Gerilim' },
      { slug: 'korku', name: 'Korku' },
    ],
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
      inTheaters: false,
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

  it('vizyondakiler filmde adrese ve sunucuya gider, dizide yok sayılır', () => {
    const state = read('vizyon=1');
    expect(state.inTheaters).toBe(true);
    expect(writeParams(state).toString()).toBe('vizyon=1');
    expect(apiParams(state).get('inTheaters')).toBe('true');
    expect(filterCount(state)).toBe(1);
    // Elle yazılmış dizi adresi sunucudan 400 almaz.
    const tv = readState('tv', new URLSearchParams('vizyon=1'));
    expect(tv.inTheaters).toBe(false);
    expect(apiParams(tv).has('inTheaters')).toBe(false);
  });

  it('diziye geçerken vizyondakiler düşer, filme dönünce kendiliğinden gelmez', () => {
    const tv = switchType(read('vizyon=1&yerli=1'), 'tv', filters);
    expect(tv).toMatchObject({ inTheaters: false, local: true });
    expect(switchType(tv, 'movie', filters).inTheaters).toBe(false);
  });

  it('kitapta yalnız tür ve kitap sıralamaları; elle yazılmış film süzgeçleri yok sayılır', () => {
    const book = readState(
      'book',
      new URLSearchParams('tur=korku&platform=netflix&yerli=1&yil=1990-&sira=baski'),
    );
    expect(book).toMatchObject({
      genres: ['korku'],
      providers: [],
      local: false,
      from: null,
      sort: 'editions',
    });
    expect(writeParams(book).toString()).toBe('tur=korku&sira=baski');
    expect(Object.fromEntries(apiParams(book))).toEqual({
      type: 'book',
      sort: 'editions',
      genres: 'korku',
    });
    // Filmde "baskı", kitapta "puan" sırası yok: varsayılana döner.
    expect(read('sira=baski').sort).toBe('popular');
    expect(readState('book', new URLSearchParams('sira=puan')).sort).toBe('popular');
  });

  it('filmden kitaba geçerken ortak tür kalır, film süzgeçleri ve puan sırası düşer', () => {
    const movie = read('tur=gerilim&tur=korku&platform=netflix&yerli=1&yil=1990-2020&sira=puan');
    const withKorku: DiscoverFilters = {
      ...filters,
      genres: {
        ...filters.genres,
        movie: [...filters.genres.movie, { slug: 'korku', name: 'Korku' }],
      },
    };
    expect(switchType(movie, 'book', withKorku)).toEqual({
      type: 'book',
      genres: ['korku'],
      providers: [],
      local: false,
      inTheaters: false,
      from: null,
      to: null,
      sort: 'popular',
    });
  });

  it('başka sayfalardan Keşfet bağlantısı kurar', () => {
    expect(discoverLink('book', { genres: ['polisiye'] })).toBe('/kesfet/kitap?tur=polisiye');
    expect(discoverLink('movie')).toBe('/kesfet');
    expect(discoverLink('movie', { inTheaters: true })).toBe('/kesfet?vizyon=1');
    expect(discoverLink('tv', { genres: ['aksiyon-macera'] })).toBe(
      '/kesfet/dizi?tur=aksiyon-macera',
    );
    expect(discoverLink('tv', { sort: 'rating' })).toBe('/kesfet/dizi?sira=puan');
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
    const theaters = addedFilter(read(''), read('vizyon=1'));
    expect(theaters).toEqual({ kind: 'theaters' });
    expect(filterLabel(read('vizyon=1'), theaters!, filters)).toBe('Vizyonda');
    expect(removeFilter(read('vizyon=1'), theaters!)).toEqual(read(''));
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
