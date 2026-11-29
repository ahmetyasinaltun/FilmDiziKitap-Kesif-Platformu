import { Link, useSearchParams } from 'react-router';
import { pillLink, posterGrid, quietButton } from '../../components/button-styles';
import { PosterCard } from '../../components/PosterRow';
import { QueryError } from '../../components/QueryError';
import { SortSelect } from '../../components/SortSelect';
import type { LibraryItem, LibrarySort } from '../../lib/content';
import { formatInteger } from '../../lib/format';
import { revealFocused } from '../../lib/reveal-focused';
import {
  SORT_OPTIONS,
  SORT_PARAM,
  STATUS_FILTERS,
  TYPE_FILTERS,
  useShelfList,
} from './shelf-filters';

type Shelf = ReturnType<typeof useShelfList>;

function itemNote(item: LibraryItem, own: boolean): string {
  if (item.status === 'planned') return 'Sırada';
  if (!item.rating) return 'Bitti';
  return own ? `Puanın: ${item.rating}` : `Puanı: ${item.rating}`;
}

function FilterRow({
  label,
  name,
  options,
}: {
  label: string;
  name: string;
  options: { param: string | null; label: string }[];
}) {
  const [params] = useSearchParams();
  const current = params.get(name);

  return (
    <nav aria-label={label}>
      <ul onFocus={revealFocused} className="row-scroll -m-1.5 flex gap-1 overflow-x-auto p-1.5">
        {options.map((option) => {
          const next = new URLSearchParams(params);
          if (option.param) next.set(name, option.param);
          else next.delete(name);
          const selected = option.param === current;

          return (
            <li key={option.label}>
              <Link
                to={{ search: next.toString() }}
                replace
                preventScrollReset
                aria-current={selected ? 'page' : undefined}
                className={pillLink(selected)}
              >
                {option.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Sıra adreste durur; süzgeç bağlantıları gibi geçmişe adım eklemez, sayfa yukarı kaymaz. */
function ShelfSort({ value }: { value: LibrarySort }) {
  const [params, setParams] = useSearchParams();

  return (
    <SortSelect
      options={SORT_OPTIONS}
      value={value}
      onChange={(sort) => {
        const next = new URLSearchParams(params);
        const param = SORT_OPTIONS.find((option) => option.value === sort)?.param;
        if (param) next.set(SORT_PARAM, param);
        else next.delete(SORT_PARAM);
        setParams(next, { replace: true, preventScrollReset: true });
      }}
    />
  );
}

function LibraryList({ shelf, own }: { shelf: Shelf; own: boolean }) {
  const { list, filtered } = shelf;
  const items = list.data?.pages.flatMap((page) => page.results) ?? [];

  if (list.isPending) {
    return (
      <div aria-hidden="true" className={posterGrid}>
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="aspect-[2/3] animate-pulse bg-room-raised motion-reduce:animate-none"
          />
        ))}
      </div>
    );
  }

  // Kullanıcı yoksa (404) profil sayfası rafın yerine "bulunamadı" gösterir.
  if (list.isError && items.length === 0) {
    return <QueryError message={list.error.message} onRetry={() => void list.refetch()} />;
  }

  if (items.length === 0 && !list.isPlaceholderData) {
    if (filtered) return <p className="py-8 text-lg text-light-dim">Bu seçimde kayıt yok.</p>;
    if (!own) return <p className="py-8 text-lg text-light-dim">Bu kütüphane henüz boş.</p>;
    return (
      <div className="py-8">
        <p className="text-lg">Kütüphanen henüz boş.</p>
        <p className="mt-1 text-light-dim">
          Beğendiğin bir şeyi bulup “İzleyeceğim” ya da “Okuyacağım” dediğinde burada görünür.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/" className={quietButton}>
            Film ve dizilere bak
          </Link>
          <Link to="/kitap" className={quietButton}>
            Kitaplara bak
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-busy={list.isFetching}
      className={`transition-opacity duration-200 ${list.isPlaceholderData ? 'opacity-60' : ''}`}
    >
      {/* Kart adları h3: sayfa yapısı h1 → h2 → h3 kalsın. */}
      <h2 className="sr-only">Kayıtlar</h2>
      <ul className={posterGrid}>
        {items.map((item) => (
          <li key={`${item.content.type}-${item.content.id}`}>
            <PosterCard item={{ ...item.content, rating: null }} note={itemNote(item, own)} />
          </li>
        ))}
      </ul>
      {list.hasNextPage && (
        <button
          type="button"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
          className={`${quietButton} mx-auto mt-10`}
        >
          {list.isFetchingNextPage ? 'Yükleniyor…' : 'Daha fazla göster'}
        </button>
      )}
    </div>
  );
}

/**
 * Süzgeçler, sıra ve kayıt ızgarası. `own` kendi kütüphanen: boş durumda yönlendirme ve "Puanın".
 * Sıra seçimi liste yüklenirken de yerinde durur: seçimden sonra odak kaybolmasın.
 */
export function LibraryShelf({ username, own }: { username: string; own: boolean }) {
  const shelf = useShelfList(username);
  const { list, sort } = shelf;
  const total = list.data?.pages[0]?.totalResults ?? 0;
  // Boş rafta sıralanacak bir şey yok; boş durum metni konuşur.
  const empty = list.isSuccess && !list.isPlaceholderData && total === 0;

  return (
    <>
      <div className="mt-6 flex flex-col gap-1 sm:flex-row sm:justify-between">
        <FilterRow label="Tür" name="tur" options={TYPE_FILTERS} />
        <FilterRow label="Durum" name="durum" options={STATUS_FILTERS} />
      </div>
      {!empty && (
        <div className="mt-6 flex min-h-11 items-center justify-between gap-4">
          <div>
            <p role="status" className="text-light-dim">
              {list.isSuccess ? `${formatInteger(total)} kayıt` : ' '}
            </p>
            {sort === 'rating' && <p className="text-sm text-light-dim">Puansız kayıtlar sonda.</p>}
          </div>
          <ShelfSort value={sort} />
        </div>
      )}
      <div className={empty ? 'mt-6' : 'mt-4'}>
        <LibraryList shelf={shelf} own={own} />
      </div>
    </>
  );
}
