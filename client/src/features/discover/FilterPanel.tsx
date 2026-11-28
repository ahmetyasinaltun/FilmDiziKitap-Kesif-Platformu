import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { filmButton } from '../../components/button-styles';
import { CloseIcon } from '../../components/icons';
import { QueryError } from '../../components/QueryError';
import type { DiscoverFilters } from '../../lib/content';
import { formatInteger } from '../../lib/format';
import { useModal } from '../../lib/use-modal';
import { clearFilters, filterCount, TYPE_NOUNS, type DiscoverState } from './discover-state';
import { FilterFields } from './FilterFields';
import { useDiscoverTitles } from './use-discover';

/** Seçim bitince say: her dokunuşta istek gitmesin. */
const COUNT_DELAY_MS = 300;

interface FilterPanelProps {
  state: DiscoverState;
  filters: DiscoverFilters | undefined;
  filtersError: string | null;
  onRetryFilters: () => void;
  onApply: (next: DiscoverState) => void;
  onClose: () => void;
  /** Kapanınca odağın döneceği "Filtrele" düğmesi */
  returnFocus: RefObject<HTMLElement | null>;
}

/**
 * Telefon ve tablette süzgeç paneli. Seçimler önce taslakta durur; liste ancak "N filmi göster"
 * ile değişir, arkadaki sayfa her dokunuşta yeniden dizilmez. Sayaç listeyle aynı sorgu
 * anahtarını kullanır: uygulayınca sonuçlar önbellekten anında gelir.
 */
export function FilterPanel({
  state,
  filters,
  filtersError,
  onRetryFilters,
  onApply,
  onClose,
  returnFocus,
}: FilterPanelProps) {
  const [draft, setDraft] = useState(state);
  const [counted, setCounted] = useState(state);
  useEffect(() => {
    if (counted === draft) return;
    const timer = setTimeout(() => setCounted(draft), COUNT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, counted]);

  const count = useDiscoverTitles(counted);
  const root = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useModal(root, closeButton, returnFocus, onClose);
  const headingId = useId();

  const noun = TYPE_NOUNS[draft.type];
  const settled = counted === draft && !count.isPlaceholderData;
  const total = count.data?.pages[0]?.totalResults;
  const empty = settled && total === 0;
  const label =
    total === undefined
      ? 'Sonuçları göster'
      : empty
        ? 'Sonuç yok'
        : `${formatInteger(total)} ${noun.accusative} göster`;

  return (
    <div ref={root} className="panel-fade fixed inset-0 z-30">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-room/80" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="absolute inset-x-0 bottom-0 top-12 flex flex-col bg-room-raised sm:inset-y-0 sm:left-auto sm:w-[26rem]"
      >
        <div className="flex items-center gap-1 py-2 pl-4 pr-2">
          <h2 id={headingId} className="font-display text-[1.75rem] leading-tight">
            Filtrele
          </h2>
          <div className="ml-auto flex items-center gap-1">
            {filterCount(draft) > 0 && (
              <button
                type="button"
                onClick={() => setDraft(clearFilters(draft))}
                className="flex h-11 cursor-pointer items-center px-3 text-light-dim hover:text-light"
              >
                Temizle
              </button>
            )}
            <button
              ref={closeButton}
              type="button"
              aria-label="Kapat"
              onClick={onClose}
              className="pressable grid size-11 cursor-pointer place-items-center rounded-full bg-light/10 hover:bg-light/15"
            >
              <CloseIcon />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-2">
          {filters ? (
            <FilterFields state={draft} filters={filters} onChange={setDraft} />
          ) : filtersError ? (
            <QueryError message={filtersError} onRetry={onRetryFilters} />
          ) : (
            <div aria-hidden="true" className="space-y-3">
              {Array.from({ length: 4 }, (_, index) => (
                <div
                  key={index}
                  className="h-9 animate-pulse rounded-full bg-light/10 motion-reduce:animate-none"
                />
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-line px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          {empty && (
            <p role="status" className="mb-2 text-sm text-light-dim">
              Bu seçimle {noun.one} yok. Bir süzgeci kaldırmayı dene.
            </p>
          )}
          <button
            type="button"
            disabled={empty}
            aria-busy={!settled}
            onClick={() => onApply(draft)}
            className={`${filmButton} w-full`}
          >
            {label}
          </button>
        </div>
      </div>
    </div>
  );
}
