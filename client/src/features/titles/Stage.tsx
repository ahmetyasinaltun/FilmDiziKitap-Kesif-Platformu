import { Fragment, useCallback, useRef, useState, type ReactNode, type Ref } from 'react';
import { Link } from 'react-router';
import { filmButton } from '../../components/button-styles';
import { LibraryControl, LibraryRating } from '../library/LibraryControl';
import { Perde, RoomLight } from '../perde/Perde';
import { useRoomLight } from '../perde/use-room-light';
import { contentPath, type TitleDetail, type TitleSummary } from '../../lib/content';
import { discoverLink } from '../discover/discover-state';
import { isInTheaters, metaLine, metaParts, scoreLine, whereLine } from './decision';
import { vitrinTitleSize } from './title-size';

function DecisionSubtitle({
  detail,
  failed,
}: {
  detail: TitleDetail | undefined;
  failed: boolean;
}) {
  if (failed) {
    return (
      <p className="subtitle-text text-center text-[0.9375rem] font-medium sm:text-xl">
        Puan ve platform bilgisi şu an alınamadı.
      </p>
    );
  }

  if (!detail) {
    return (
      <div aria-hidden="true" className="flex flex-col items-center gap-2">
        <div className="h-4 w-3/5 animate-pulse bg-light/20 motion-reduce:animate-none sm:h-6" />
        <div className="h-4 w-2/5 animate-pulse bg-light/20 motion-reduce:animate-none sm:h-6" />
      </div>
    );
  }

  const score = scoreLine(detail);
  return (
    <p className="subtitle-text text-center text-[0.9375rem] font-medium leading-snug sm:text-xl lg:text-[1.6875rem] lg:leading-[1.32]">
      {score && (
        <>
          {score}
          <br />
        </>
      )}
      {whereLine(detail.watchProviders, isInTheaters(detail))}
    </p>
  );
}

/**
 * Detay sayfasının künyesi: türler Keşfet'te o türü açar. Keşfet'te sunulmayan tür (TV filmi)
 * düz metin kalır. Bağlantılar altı çizili: sönük satırın içinde yalnız renk farkı (1,7:1)
 * bağlantıyı belli etmeye yetmez.
 */
function DetailMeta({ detail }: { detail: TitleDetail }) {
  const { facts, genres } = metaParts(detail);
  return (
    <p>
      {facts.join(' · ')}
      {facts.length > 0 && genres.length > 0 && ' · '}
      {genres.map((genre, index) => (
        <Fragment key={genre.id}>
          {index > 0 && ', '}
          {genre.slug ? (
            <Link
              to={discoverLink(detail.type, { genres: [genre.slug] })}
              className="underline decoration-light/40 underline-offset-4 transition-colors duration-200 hover:text-light hover:decoration-light"
            >
              {genre.name}
            </Link>
          ) : (
            genre.name
          )}
        </Fragment>
      ))}
    </p>
  );
}

interface ActionsProps {
  type: TitleSummary['type'];
  id: string;
  compact: boolean;
  trailerKey: string | null;
  /** Detay gelene kadar düğme yerini korur; yoksa seçim anında düğmeler yer değiştirirdi. */
  loading: boolean;
  onPlay: () => void;
  trailerButton: Ref<HTMLButtonElement>;
}

function Actions({ type, id, compact, trailerKey, loading, onPlay, trailerButton }: ActionsProps) {
  return (
    <div className="flex shrink-0 flex-wrap gap-3 lg:justify-end lg:pt-3">
      {(trailerKey || loading) && (
        <button
          ref={trailerButton}
          type="button"
          onClick={onPlay}
          disabled={!trailerKey}
          className={filmButton}
        >
          Fragmanı izle
        </button>
      )}
      <LibraryControl type={type} id={id} compact={compact} />
    </div>
  );
}

interface StageProps {
  summary: Pick<
    TitleSummary,
    'type' | 'id' | 'title' | 'localTitle' | 'year' | 'poster' | 'backdrop'
  >;
  /** Yüklenene kadar altyazı ve künye yer tutucu gösterir. */
  detail: TitleDetail | undefined;
  detailStatus: 'pending' | 'error' | 'success';
  /** Ana sayfada başlık ayrıntıya götürür; detay sayfasında sayfanın ana başlığıdır. */
  linkToDetail?: boolean;
  /** Perdenin altındaki film sırası */
  children?: ReactNode;
}

/** Perde, başlık ve eylemler: ana sayfa vitrini ile detay sayfasının ortak sahnesi. */
export function Stage({
  summary,
  detail,
  detailStatus,
  linkToDetail = false,
  children,
}: StageProps) {
  const image = summary.backdrop ?? detail?.backdrop ?? summary.poster;
  useRoomLight(image ?? null);

  // Başka yapıma geçilince fragman kendiliğinden kapanır.
  const [trailerOf, setTrailerOf] = useState<string | null>(null);
  const trailerButton = useRef<HTMLButtonElement>(null);
  // Odak fragman düğmesine Perde içinde döner: sayfa erişilebilir hale geldikten sonra.
  const closeTrailer = useCallback(() => setTrailerOf(null), []);
  const trailerKey = detail?.trailer?.key ?? null;
  const playing = trailerOf === summary.id ? trailerKey : null;

  const localTitle = detail?.localTitle ?? summary.localTitle;
  const detailPath = contentPath(summary.type, summary.id);

  return (
    <section aria-label={linkToDetail ? 'Öne çıkan yapım' : undefined} className="relative">
      <RoomLight path={image ?? null} />

      <div className="perde-width relative">
        <Perde
          path={image ?? null}
          title={summary.title}
          playingTrailer={playing}
          onCloseTrailer={closeTrailer}
          returnFocus={trailerButton}
        >
          <DecisionSubtitle detail={detail} failed={detailStatus === 'error'} />
        </Perde>

        <div className="page-gutter mt-5 flex flex-col gap-5 sm:mt-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 lg:flex-1">
            {linkToDetail ? (
              <h2 className="flex h-14 items-end sm:h-[4.5rem] lg:h-[4.875rem]">
                <Link
                  to={detailPath}
                  title={summary.title}
                  className={`block truncate py-1 font-display leading-[1.15] tracking-[-0.01em] hover:underline hover:underline-offset-4 ${vitrinTitleSize(summary.title)}`}
                >
                  {summary.title}
                </Link>
              </h2>
            ) : (
              <h1 className="font-display text-[2.5rem] leading-[1.05] tracking-[-0.01em] sm:text-[3.5rem] lg:text-[4.25rem]">
                {summary.title}
              </h1>
            )}
            {/* Başlık orijinal adsa Türkçe ad altında: Türkçe adla arayan doğru yapımda olduğunu anlar.
                Vitrinde yok, başlık yuvası sabit yükseklikte. */}
            {!linkToDetail && localTitle && (
              <p className="mt-2 text-light-dim sm:text-lg">Türkçe adı: {localTitle}</p>
            )}
            <div className="mt-2 flex items-baseline gap-4 text-light-dim sm:text-lg">
              {/* Vitrinde künye tek satırlık sabit yuvada: bağlantı olsaydı kırpılırdı. */}
              {linkToDetail ? (
                <p className="min-w-0 truncate">{detail ? metaLine(detail) : summary.year}</p>
              ) : detail ? (
                <DetailMeta detail={detail} />
              ) : (
                <p>{summary.year}</p>
              )}
              {linkToDetail && (
                <Link
                  to={detailPath}
                  className="shrink-0 text-light underline underline-offset-4 hover:no-underline"
                >
                  Ayrıntılar
                </Link>
              )}
            </div>
          </div>

          <Actions
            key={summary.id}
            type={summary.type}
            id={summary.id}
            compact={linkToDetail}
            trailerKey={trailerKey}
            loading={detailStatus === 'pending'}
            onPlay={() => setTrailerOf(summary.id)}
            trailerButton={trailerButton}
          />
        </div>

        {!linkToDetail && (
          <div className="page-gutter lg:flex lg:justify-end">
            <LibraryRating type={summary.type} id={summary.id} />
          </div>
        )}

        {children}
      </div>
    </section>
  );
}

const pulse = 'animate-pulse bg-room-raised motion-reduce:animate-none';

/**
 * Sahneyle aynı yuvalar: perde, başlık yuvası, künye ve düğme satırı. Eksik bir yuva, veri
 * gelince altındaki her şeyi aşağı iter; ana sayfada bu 250 piksellik bir kayma demekti.
 */
export function StageSkeleton({ children }: { children?: ReactNode }) {
  return (
    <div aria-busy="true" aria-label="Yükleniyor" className="perde-width">
      <div className={`aspect-[16/10] sm:aspect-[2.39/1] ${pulse}`} />
      <div className="page-gutter mt-5 flex flex-col gap-5 sm:mt-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 lg:flex-1">
          <div className="flex h-14 items-end sm:h-[4.5rem] lg:h-[4.875rem]">
            <div className={`h-10 w-2/3 max-w-96 sm:h-12 ${pulse}`} />
          </div>
          <div className="mt-2 flex h-6 items-center sm:h-7">
            <div className={`h-4 w-1/2 max-w-72 ${pulse}`} />
          </div>
        </div>
        <div className="flex shrink-0 gap-3 lg:pt-3">
          <div className={`h-12 w-40 rounded-full sm:h-[3.375rem] sm:w-48 ${pulse}`} />
          <div className={`h-12 w-36 rounded-full sm:h-[3.375rem] sm:w-44 ${pulse}`} />
        </div>
      </div>
      {children}
    </div>
  );
}
