import type { UseInfiniteQueryResult, UseQueryResult } from '@tanstack/react-query';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { contentPath, type ContentSummary } from '../lib/content';
import { formatTmdbRating } from '../lib/format';
import { softHyphenate } from '../lib/hyphenate';
import { posterSources, tmdbImage, tmdbSrcSet } from '../lib/tmdb-image';
import { QueryError } from './QueryError';
import { revealFocused } from '../lib/reveal-focused';

const SKELETON_COUNT = 6;
const scrollClass =
  'row-scroll -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 py-1.5 sm:mx-0 sm:px-1.5 lg:grid lg:gap-5 lg:overflow-visible lg:p-0';

const TYPE_LABELS = { movie: 'Film', tv: 'Dizi', book: 'Kitap' };

type CardItem = Pick<
  ContentSummary,
  'type' | 'id' | 'title' | 'year' | 'poster' | 'authorNames' | 'rating'
>;

/** Film ve dizi künyesi: ["Film", "2014", "TMDB 8,5"]. Kitabın puanı TMDB'nin değildir, buraya girmez. */
function titleFacts(item: CardItem, showType: boolean): string[] {
  return [
    showType ? TYPE_LABELS[item.type] : null,
    item.year != null ? String(item.year) : null,
    item.rating != null ? formatTmdbRating(item.rating) : null,
  ].filter((part) => part !== null);
}

const bookLine = (item: CardItem) => item.authorNames?.join(', ') ?? item.year;

function detailLine(item: CardItem, showType: boolean) {
  return item.type === 'book' ? bookLine(item) : titleFacts(item, showType).join(' · ');
}

const factClass = 'text-sm text-light-dim';

/**
 * Künye satırı, önce parçaların arasından kırılır. Telefondaki üç sütunluk ızgarada
 * "Film · 2014 · TMDB 8,5" tek satıra sığmaz; satır kısaltılsaydı kesilen kısım puan olurdu.
 * Dar kartta puan bütün olarak alt satıra iner. Tek bir parça bile sığmıyorsa (iki kat yazı
 * boyunda) parça kendi içinde kırılır, yine kesilmez.
 *
 * Ayraç her parçanın başında durur ve satır, ayraç genişliği kadar sola taşar. Kutunun taşanı
 * kestiği için her satırın ilk ayracı görünmez: "Film · 2014" / "TMDB 8,5". Ekran okuyucu bu
 * düzeni değil, tek parça metni okur. Kutu `relative`: gizli metin konumunu kutudan alır;
 * almasaydı kaydırılan afiş satırının dışına çıkıp sayfayı yana taşırırdı (ölçüldü).
 */
function FactLine({ parts }: { parts: string[] }) {
  if (parts.length === 0) return null;

  return (
    <p className={`relative overflow-hidden ${factClass}`}>
      <span className="sr-only">{parts.join(' · ')}</span>
      <span aria-hidden="true" className="-ml-[0.9em] flex flex-wrap">
        {parts.map((part) => (
          <span key={part} className="relative pl-[0.9em] wrap-anywhere">
            <span className="absolute left-0 w-[0.9em] text-center">·</span>
            {part}
          </span>
        ))}
      </span>
    </p>
  );
}

function CardFacts({ item, showType, note }: { item: CardItem; showType: boolean; note?: string }) {
  // Kütüphane notu ve kitabın yazarları serbest uzunlukta; tek satırda kalır, sığmazsa kısalır.
  if (note !== undefined || item.type === 'book') {
    const text = note ?? bookLine(item);
    return text ? <p className={`line-clamp-1 ${factClass}`}>{text}</p> : null;
  }
  return <FactLine parts={titleFacts(item, showType)} />;
}

/**
 * 2:3 görsel kutusu. Ad her zaman altta durur, görsel gelirse üstünü örter. Open Library kapağı
 * geç verebiliyor ya da kapak yoksa görünmez bir görsel dönüyor; kutu yine de boş kalmaz.
 */
export function CoverFrame({
  title,
  className = '',
  compact = false,
  children,
}: {
  title: string;
  className?: string;
  /** Küçük kutularda ad daha küçük yazılır */
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`relative aspect-[2/3] overflow-hidden bg-room-raised ${className}`}>
      <span
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-center overflow-hidden p-2 text-center font-display leading-snug hyphens-auto break-words ${compact ? 'text-sm' : ''}`}
      >
        <span className={compact ? 'line-clamp-4' : 'line-clamp-5'}>{softHyphenate(title)}</span>
      </span>
      {children}
    </div>
  );
}

interface PosterCardProps {
  item: CardItem;
  /** Karışık sonuçlarda "Film" / "Dizi" etiketi */
  showType?: boolean;
  /** Varsayılan alt satırın yerine (örn. kütüphanede kullanıcının puanı) */
  note?: string;
  /** Sıralı raflarda yerinin numarası ("En iyi filmler") */
  rank?: number;
}

export function PosterCard({ item, showType = false, note, rank }: PosterCardProps) {
  const name = (
    // `relative`: gizli numara konumunu başlıktan alır; almasaydı kaydırılan satırın dışına çıkıp
    // sayfayı yana taşırırdı (telefonda 440 piksel, ölçüldü).
    <h3 className="relative line-clamp-2 font-medium leading-snug hyphens-auto break-words">
      {/* Boşluk gizli metnin dışında: içindeki boşluk erişilebilir adda düşüyor ("1.The…"). */}
      {rank !== undefined && (
        <>
          <span className="sr-only">{rank}.</span>{' '}
        </>
      )}
      {softHyphenate(item.title)}
    </h3>
  );

  return (
    <Link to={contentPath(item.type, item.id)} className="group block">
      <CoverFrame title={item.title}>
        {item.poster && (
          <img
            {...posterSources(item.poster)}
            sizes="(min-width: 64rem) 11rem, 10rem"
            loading="lazy"
            decoding="async"
            alt=""
            className="relative size-full object-cover brightness-90 transition-[filter] duration-200 group-hover:brightness-110"
          />
        )}
      </CoverFrame>
      {rank === undefined ? (
        <div className="mt-2">
          {name}
          <CardFacts item={item} showType={showType} note={note} />
        </div>
      ) : (
        // Numara afişin değil adın yanında: afiş öbür satırlardakiyle aynı boyda kalır. Gloock
        // rakamlarının genişliği farklı ("1" 13px, "9" 25px, yani 0,62em). Sabit ve sağa hizalı
        // yuva olmasaydı ad her kartta afişin kenarından başka uzaklıkta başlardı.
        <div className="mt-2 flex gap-1.5">
          <span
            aria-hidden="true"
            className="-mt-0.5 w-[0.65em] shrink-0 text-right font-display text-[2rem] leading-none text-light-dim sm:text-[2.5rem]"
          >
            {rank}
          </span>
          <div className="min-w-0">
            {name}
            <CardFacts item={item} showType={showType} note={note} />
          </div>
        </div>
      )}
    </Link>
  );
}

/** Küçük perde: sahne görseli ve altyazı olarak ad. Ana sahnenin diliyle konuşur. */
function ScreenCard({ item }: { item: ContentSummary }) {
  const image = item.backdrop ?? item.poster;
  const details = detailLine(item, false);

  return (
    <Link
      to={contentPath(item.type, item.id)}
      className="group relative block aspect-video overflow-hidden bg-room-raised"
    >
      {image && (
        <img
          src={tmdbImage(image, 'w780')}
          srcSet={tmdbSrcSet(image, ['w300', 'w780'])}
          sizes="(min-width: 64rem) 23rem, 20rem"
          loading="lazy"
          decoding="async"
          alt=""
          className="size-full object-cover object-[center_30%] brightness-90 transition-[filter] duration-200 group-hover:brightness-110"
        />
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-room/80 to-transparent px-3 pb-3 pt-12 text-center">
        <h3 className="subtitle-text line-clamp-2 text-lg font-medium leading-snug">
          {item.title}
        </h3>
        {details && <p className="subtitle-text text-sm">{details}</p>}
      </div>
    </Link>
  );
}

const LAYOUTS = {
  poster: {
    Card: PosterCard,
    columns: 'lg:grid-cols-6',
    cell: 'w-36 shrink-0 snap-start sm:w-40 lg:w-auto',
    ratio: 'aspect-[2/3]',
  },
  screen: {
    Card: ScreenCard,
    columns: 'lg:grid-cols-3',
    cell: 'w-72 shrink-0 snap-start sm:w-80 lg:w-auto',
    ratio: 'aspect-video',
  },
};

type RowLayout = keyof typeof LAYOUTS;

interface RowOptions {
  layout?: RowLayout;
  /** Satırın devamı (Keşfet'te aynı liste); başlığın sağında "Tümünü gör" */
  moreTo?: string;
  /** Başlığın altında sönük tek satır: sıralamanın neye göre yapıldığı */
  note?: string;
  /** Sıra numaralı afişler (yalnız afiş düzeninde); liste `ol` olur */
  ranked?: boolean;
}

interface PosterRowProps extends RowOptions {
  title: string;
  items: ContentSummary[];
}

const headingClass = 'font-display text-[1.75rem] leading-tight';
// Boşluk 0,75rem: 320px'te "Popüler diziler" (188px) ile bağlantı (84px) 1rem boşlukla kutuyu
// (288px) tam dolduruyor ve bağlantı yalnız o satırda alta iniyordu (ölçüldü).
const headerClass = 'flex flex-wrap items-baseline justify-between gap-x-3';
const moreClass = 'inline-flex min-h-11 shrink-0 items-center';

interface RowHeaderProps {
  title: string;
  headingId?: string;
  moreTo?: string;
  note?: string;
  /** Yükleniyor: aynı yapı görünmez çizilir, başlığın yerinde nabız */
  pending?: boolean;
}

/**
 * Başlık, "Tümünü gör" ve not. İskelet aynı bileşeni görünmez çizer, yükseklik birebir aynı
 * kalır ve veri gelince alttaki satırlar kaymaz (Sabit Yuva Kuralı). Eski 36px'lik iskelet
 * çubuğu, 44px'lik bağlantı ve 20px'lik not yüzünden alttaki her şeyi 35px'e kadar itiyordu.
 */
export function RowHeader({ title, headingId, moreTo, note, pending = false }: RowHeaderProps) {
  if (pending) {
    return (
      <div aria-hidden="true">
        <div className={headerClass}>
          <span className={`relative ${headingClass}`}>
            <span className="invisible">{title}</span>
            <span className="absolute inset-x-0 inset-y-0.5 animate-pulse bg-room-raised motion-reduce:animate-none" />
          </span>
          {moreTo && <span className={`invisible ${moreClass}`}>Tümünü gör</span>}
        </div>
        {note && <p className="invisible text-sm">{note}</p>}
      </div>
    );
  }

  return (
    <>
      <div className={headerClass}>
        <h2 id={headingId} className={headingClass}>
          {title}
        </h2>
        {moreTo && (
          <Link
            to={moreTo}
            className={`${moreClass} text-light-dim underline underline-offset-4 transition-colors duration-200 hover:text-light`}
          >
            Tümünü gör<span className="sr-only">: {title}</span>
          </Link>
        )}
      </div>
      {note && <p className="text-sm text-light-dim">{note}</p>}
    </>
  );
}

export function PosterRow({
  title,
  items,
  layout = 'poster',
  moreTo,
  note,
  ranked = false,
}: PosterRowProps) {
  const headingId = useId();
  const { Card, columns, cell } = LAYOUTS[layout];
  if (items.length === 0) return null;

  const List = ranked ? 'ol' : 'ul';
  return (
    <section aria-labelledby={headingId}>
      <RowHeader title={title} headingId={headingId} moreTo={moreTo} note={note} />
      <List onFocus={revealFocused} className={`mt-2.5 lg:mt-4 ${scrollClass} ${columns}`}>
        {items.map((item, index) => (
          <li key={`${item.type}-${item.id}`} className={cell}>
            {ranked ? <PosterCard item={item} rank={index + 1} /> : <Card item={item} />}
          </li>
        ))}
      </List>
    </section>
  );
}

interface QueryPosterRowProps extends RowOptions {
  title: string;
  /** Tek sayfalık liste ya da Keşfet listesinin ilk sayfası (`useDiscoverRow`) */
  query: UseQueryResult<ContentSummary[]> | UseInfiniteQueryResult<ContentSummary[]>;
  limit: number;
}

export function QueryPosterRow({
  title,
  query,
  limit,
  layout = 'poster',
  ...options
}: QueryPosterRowProps) {
  if (query.isPending) {
    const { columns, cell, ratio } = LAYOUTS[layout];
    return (
      <section aria-busy="true" aria-label={`${title} yükleniyor`}>
        <RowHeader title={title} moreTo={options.moreTo} note={options.note} pending />
        <div className={`mt-2.5 lg:mt-4 ${scrollClass} ${columns}`}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <div key={index} className={cell}>
              <div className={`${ratio} animate-pulse bg-room-raised motion-reduce:animate-none`} />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (query.isError) {
    return (
      <section aria-label={title}>
        <h2 className={`mb-4 ${headingClass}`}>{title}</h2>
        <QueryError message={query.error.message} onRetry={() => void query.refetch()} />
      </section>
    );
  }

  return (
    <PosterRow title={title} items={query.data.slice(0, limit)} layout={layout} {...options} />
  );
}
