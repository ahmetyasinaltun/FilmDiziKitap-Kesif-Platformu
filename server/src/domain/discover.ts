/**
 * Keşfet süzgeçleri: ürünün kendi sözlüğü. Adreste Türkçe kısa adlar (slug) durur
 * (`/kesfet?tur=gerilim&platform=netflix`); sağlayıcı kimlikleri sağlayıcı katmanında eşlenir.
 * Tablo bilerek sabit: TMDB bir türün adını değiştirse de paylaşılan bağlantılar bozulmaz.
 */

/** Film ve dizi: TMDB'den gelir; oy eşikleri, tür kimlikleri ve "En iyiler" yalnız bunlar için. */
export const TITLE_TYPES = ['movie', 'tv'] as const;
export type TitleType = (typeof TITLE_TYPES)[number];

/** Keşfet'in sekmeleri: film ve dizi TMDB'den, kitap Open Library'den. */
export const DISCOVER_TYPES = [...TITLE_TYPES, 'book'] as const;
export type DiscoverType = (typeof DISCOVER_TYPES)[number];

/**
 * popular: şu an en popüler (kitapta en çok okunan) · rating: TMDB puanı, oy eşikli (yalnız film
 * ve dizi) · editions: en çok baskı (yalnız kitap) · new: en yeni. Kitapta puan sırası yok: Open
 * Library'de kitaplar 2-6 oyla puanlanıyor.
 */
export const DISCOVER_SORTS = ['popular', 'rating', 'editions', 'new'] as const;
export type DiscoverSort = (typeof DISCOVER_SORTS)[number];
export type TitleSort = Exclude<DiscoverSort, 'editions'>;

export const SORTS_BY_TYPE = {
  movie: ['popular', 'rating', 'new'],
  tv: ['popular', 'rating', 'new'],
  book: ['popular', 'editions', 'new'],
} as const satisfies Record<DiscoverType, readonly DiscoverSort[]>;

export function isSortOf(type: DiscoverType, sort: DiscoverSort): boolean {
  return (SORTS_BY_TYPE[type] as readonly DiscoverSort[]).includes(sort);
}

export interface DiscoverOption {
  slug: string;
  name: string;
}

/**
 * Kitap türleri (kullanıcı kararı, 2026-11-29). Open Library konularıyla eşlemesi sağlayıcı
 * katmanında. Tarih, şiir ve biyografi yok: o etiketler ilgisiz kitaplar getiriyor (Tarih'te
 * Sherlock Holmes, Şiir'de Robinson Crusoe). Filmle ortak türler aynı kısa adı taşır
 * ("bilim-kurgu"): Film'den Kitap'a geçince seçim korunur.
 */
const BOOK_GENRES = [
  { slug: 'turk-edebiyati', name: 'Türk Edebiyatı' },
  { slug: 'klasikler', name: 'Klasikler' },
  { slug: 'polisiye', name: 'Polisiye ve Gerilim' },
  { slug: 'bilim-kurgu', name: 'Bilim Kurgu' },
  { slug: 'fantastik', name: 'Fantastik' },
  { slug: 'romantik', name: 'Romantik' },
  { slug: 'korku', name: 'Korku' },
  { slug: 'distopya', name: 'Distopya' },
  { slug: 'tarihi-roman', name: 'Tarihi Roman' },
  { slug: 'genclik', name: 'Gençlik' },
  { slug: 'felsefe', name: 'Felsefe' },
  { slug: 'psikoloji', name: 'Psikoloji ve Kişisel Gelişim' },
] as const satisfies readonly DiscoverOption[];

/** Sık kullanılandan aza. Talk show, haber, reality ve pembe dizi kalite için hiç sunulmuyor. */
export const GENRES = {
  movie: [
    { slug: 'aksiyon', name: 'Aksiyon' },
    { slug: 'komedi', name: 'Komedi' },
    { slug: 'dram', name: 'Dram' },
    { slug: 'gerilim', name: 'Gerilim' },
    { slug: 'bilim-kurgu', name: 'Bilim Kurgu' },
    { slug: 'korku', name: 'Korku' },
    { slug: 'romantik', name: 'Romantik' },
    { slug: 'animasyon', name: 'Animasyon' },
    { slug: 'macera', name: 'Macera' },
    { slug: 'suc', name: 'Suç' },
    { slug: 'gizem', name: 'Gizem' },
    { slug: 'fantastik', name: 'Fantastik' },
    { slug: 'aile', name: 'Aile' },
    { slug: 'belgesel', name: 'Belgesel' },
    { slug: 'tarih', name: 'Tarih' },
    { slug: 'savas', name: 'Savaş' },
    { slug: 'muzik', name: 'Müzik' },
    { slug: 'vahsi-bati', name: 'Vahşi Batı' },
  ],
  tv: [
    { slug: 'dram', name: 'Dram' },
    { slug: 'komedi', name: 'Komedi' },
    { slug: 'suc', name: 'Suç' },
    { slug: 'aksiyon-macera', name: 'Aksiyon ve Macera' },
    { slug: 'bilim-kurgu-fantastik', name: 'Bilim Kurgu ve Fantastik' },
    { slug: 'gizem', name: 'Gizem' },
    { slug: 'animasyon', name: 'Animasyon' },
    { slug: 'belgesel', name: 'Belgesel' },
    { slug: 'aile', name: 'Aile' },
    { slug: 'cocuk', name: 'Çocuk' },
    { slug: 'savas-politika', name: 'Savaş ve Politika' },
    { slug: 'vahsi-bati', name: 'Vahşi Batı' },
  ],
  book: BOOK_GENRES,
} as const satisfies Record<DiscoverType, readonly DiscoverOption[]>;

export type GenreSlug<T extends DiscoverType = DiscoverType> = (typeof GENRES)[T][number]['slug'];

/** Türkiye'de kataloğu dolu olanlar; yerli platformların TMDB verisi neredeyse boş. */
export const PROVIDERS = [
  { slug: 'netflix', name: 'Netflix' },
  { slug: 'disney-plus', name: 'Disney+' },
  { slug: 'prime-video', name: 'Prime Video' },
  { slug: 'hbo-max', name: 'HBO Max' },
  { slug: 'tv-plus', name: 'TV+' },
  { slug: 'tod', name: 'TOD' },
  { slug: 'mubi', name: 'MUBI' },
  { slug: 'crunchyroll', name: 'Crunchyroll' },
] as const satisfies readonly DiscoverOption[];

export type ProviderSlug = (typeof PROVIDERS)[number]['slug'];

/**
 * Aynı gruptan birden çok seçim "herhangi biri", gruplar arası "ve". Kitapta yalnız tür ve
 * sıralama var; platform, yerli, vizyon ve yıl boş gelir.
 */
export interface DiscoverQuery {
  type: DiscoverType;
  genres: GenreSlug[];
  providers: ProviderSlug[];
  /** Yalnız Türkçe yapımlar */
  local: boolean;
  /** Yalnız Türkiye'de vizyondaki filmler; dizide yok */
  inTheaters: boolean;
  from: number | null;
  to: number | null;
  sort: DiscoverSort;
  page: number;
}

/** `GET /api/discover/filters`: arayüzün panelde gösterdiği seçenekler */
export interface DiscoverFilters {
  genres: { readonly [T in DiscoverType]: readonly DiscoverOption[] };
  providers: readonly DiscoverOption[];
}

export function isGenreOf(type: DiscoverType, slug: string): slug is GenreSlug {
  return GENRES[type].some((genre) => genre.slug === slug);
}

/** TMDB'ye giden sorgu: film ya da dizi, kitaba özel sıralama olmadan. */
export type TitleQuery = DiscoverQuery & { type: TitleType; sort: TitleSort };
/** Open Library'ye giden sorgu */
export type BookQuery = DiscoverQuery & { type: 'book' };

export function isTitleQuery(query: DiscoverQuery): query is TitleQuery {
  return query.type !== 'book' && query.sort !== 'editions';
}
