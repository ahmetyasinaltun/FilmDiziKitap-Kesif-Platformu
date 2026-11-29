/**
 * Keşfet süzgeçleri: ürünün kendi sözlüğü. Adreste Türkçe kısa adlar (slug) durur
 * (`/kesfet?tur=gerilim&platform=netflix`); sağlayıcı kimlikleri sağlayıcı katmanında eşlenir.
 * Tablo bilerek sabit: TMDB bir türün adını değiştirse de paylaşılan bağlantılar bozulmaz.
 */

export const DISCOVER_TYPES = ['movie', 'tv'] as const;
export type DiscoverType = (typeof DISCOVER_TYPES)[number];

/** popular: şu an en popüler · rating: TMDB puanı (oy eşikli) · new: en yeni */
export const DISCOVER_SORTS = ['popular', 'rating', 'new'] as const;
export type DiscoverSort = (typeof DISCOVER_SORTS)[number];

export interface DiscoverOption {
  slug: string;
  name: string;
}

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

/** Aynı gruptan birden çok seçim "herhangi biri", gruplar arası "ve". */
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
