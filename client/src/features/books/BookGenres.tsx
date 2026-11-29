import { useId } from 'react';
import { Link } from 'react-router';
import { RowHeader } from '../../components/PosterRow';
import { QueryError } from '../../components/QueryError';
import { revealFocused } from '../../lib/reveal-focused';
import { discoverLink } from '../discover/discover-state';
import { useDiscoverFilters } from '../discover/use-discover';

const TITLE = 'Türe göre gez';
// Tür sayısı kadar: geniş ekranda iskelet de iki satıra sarar, gelen çipler alttaki satırı itmez.
const SKELETON_COUNT = 12;

/**
 * Kitaplar sayfasından Keşfet'in kitap sekmesine: her tür bir bağlantı (kullanıcı kararı,
 * 2026-11-29). Çipler Keşfet'teki süzgeç çipleriyle aynı biçimde; burada seçim değil, gidilecek
 * yer oldukları için bağlantıdır. Telefonda tek satırda kayar, geniş ekranda sarar.
 */
const rowClass =
  'row-scroll -mx-4 mt-2.5 flex gap-1.5 overflow-x-auto overscroll-x-contain px-4 py-1.5 sm:mx-0 sm:px-1.5 lg:mt-4 lg:flex-wrap lg:overflow-visible lg:p-0';
const chipClass =
  'pressable flex h-9 shrink-0 items-center rounded-full px-3.5 text-[0.9375rem] whitespace-nowrap text-light shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-light/10';

export function BookGenres() {
  const headingId = useId();
  const filters = useDiscoverFilters();
  const moreTo = discoverLink('book');

  if (filters.isPending) {
    return (
      <section aria-busy="true" aria-label={`${TITLE} yükleniyor`}>
        <RowHeader title={TITLE} moreTo={moreTo} pending />
        <div aria-hidden="true" className={rowClass}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <div
              key={index}
              className="h-9 w-28 shrink-0 animate-pulse rounded-full bg-room-raised motion-reduce:animate-none"
            />
          ))}
        </div>
      </section>
    );
  }

  if (filters.isError) {
    return (
      <section aria-label={TITLE}>
        <RowHeader title={TITLE} />
        <div className="mt-4">
          <QueryError message={filters.error.message} onRetry={() => void filters.refetch()} />
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby={headingId}>
      <RowHeader title={TITLE} headingId={headingId} moreTo={moreTo} />
      <ul onFocus={revealFocused} className={rowClass}>
        {filters.data.genres.book.map((genre) => (
          <li key={genre.slug}>
            <Link to={discoverLink('book', { genres: [genre.slug] })} className={chipClass}>
              {genre.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
