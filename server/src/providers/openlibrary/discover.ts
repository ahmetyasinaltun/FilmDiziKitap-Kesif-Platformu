/**
 * Keşfet'in kitap sekmesini Open Library arama parametrelerine çevirir. Saf fonksiyon: ağa
 * çıkmaz, testi kolay.
 */
import type { BookQuery, DiscoverSort, GenreSlug } from '../../domain/discover.js';

/**
 * Türkçe tür → Open Library konuları (`subject_key`). Konu etiketleri gürültülü olduğu için her
 * tür canlı veriyle seçildi (2026-11-29, Türkçe baskısı olan eserler, okur sayısına göre):
 * - Bir etiket yetmeyince birkaçı birleşir: Polisiye ve Gerilim tek başına 90 kitap veriyordu.
 * - "Tarih" (`history`) Sherlock Holmes ve Romeo ve Juliet getirdiği için yerine tarihi roman var.
 */
const BOOK_SUBJECTS: Record<GenreSlug<'book'>, readonly string[]> = {
  'turk-edebiyati': ['turkish_fiction'],
  klasikler: ['classic_literature', 'classics'],
  polisiye: ['detective_and_mystery_stories', 'thrillers', 'crime'],
  'bilim-kurgu': ['science_fiction'],
  fantastik: ['fantasy'],
  romantik: ['love_stories', 'romance'],
  korku: ['horror', 'horror_fiction'],
  distopya: ['dystopias'],
  'tarihi-roman': ['historical_fiction'],
  genclik: ['young_adult_fiction'],
  felsefe: ['philosophy'],
  psikoloji: ['psychology', 'self-help', 'success'],
};

/** Okur puanı yok: Open Library'de kitaplar 2-6 oyla puanlanıyor. */
const BOOK_SORTS: Partial<Record<DiscoverSort, string>> = {
  popular: 'readinglog',
  editions: 'editions',
  new: 'new',
};

export const BOOK_PAGE_SIZE = 20;

/**
 * `language:tur`: yalnız Türkçe baskısı olan eserler (kullanıcı kararı, 2026-11-29). Okur kitabı
 * Türkçe bulabilsin; ad ve kapak Türkçe baskıdan gelir. Aynı gruptan birden çok tür "herhangi
 * biri" (`OR`).
 */
export function bookSearchParams(query: BookQuery): Record<string, string> {
  const subjects = query.genres.flatMap(
    (slug) => (BOOK_SUBJECTS as Partial<Record<string, readonly string[]>>)[slug] ?? [],
  );
  const subjectClause = subjects.length > 0 ? `subject_key:(${subjects.join(' OR ')}) ` : '';
  return {
    q: `${subjectClause}language:tur`,
    sort: BOOK_SORTS[query.sort] ?? 'readinglog',
    page: String(query.page),
    limit: String(BOOK_PAGE_SIZE),
  };
}
