import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { filmButton, smallQuietButton } from '../../components/button-styles';
import { CloseIcon } from '../../components/icons';
import { QueryError } from '../../components/QueryError';
import type { DiscoverFilters } from '../../lib/content';
import { formatInteger } from '../../lib/format';
import { useModal } from '../../lib/use-modal';
import {
  addedFilter,
  clearFilters,
  filterCount,
  filterLabel,
  hasFilter,
  removeFilter,
  TYPE_NOUNS,
  type DiscoverState,
  type FilterRef,
} from './discover-state';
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

  // Sonuç kalmazsa önerilecek süzgeç: en son eklenen.
  const [lastAdded, setLastAdded] = useState<FilterRef | null>(null);
  const change = (next: DiscoverState) => {
    const added = addedFilter(draft, next);
    if (added) setLastAdded(added);
    setDraft(next);
  };

  const count = useDiscoverTitles(counted);
  const root = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const applyButton = useRef<HTMLButtonElement>(null);
  useModal(root, closeButton, returnFocus, onClose);
  const headingId = useId();

  const noun = TYPE_NOUNS[draft.type];
  // Sayım sürerken eski sayı soluk durur: sayı seçimin sonucu değil, bir öncekinin.
  const settled = counted === draft && !count.isPlaceholderData;
  const total = count.data?.pages[0]?.totalResults;
  const zero = total === 0;
  const locked = zero && settled;
  const suggestion =
    locked && filters && lastAdded && hasFilter(draft, lastAdded) ? lastAdded : null;
  const suggestionLabel = suggestion && filters ? filterLabel(draft, suggestion, filters) : '';
  // Eski sayı sıfırken yeniden sayılıyorsa "Sonuç yok" yalan olurdu (örn. "Kaldır"dan hemen
  // sonra odak bu düğmeye gelir, ekran okuyucu onu okur).
  const label =
    total === undefined
      ? 'Sonuçları göster'
      : zero
        ? settled
          ? 'Sonuç yok'
          : 'Sayılıyor…'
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
            <FilterFields state={draft} filters={filters} onChange={change} />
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
          {locked && (
            <div role="status" className="mb-3 flex items-center justify-between gap-3">
              {suggestion ? (
                <>
                  {/* Ad dinamik: Türkçe ek almasın diye "Son seçim: …" kalıbı. */}
                  <p className="text-sm text-light-dim">
                    Bu seçimle {noun.one} yok. Son seçim:{' '}
                    <span className="font-medium text-light">{suggestionLabel}</span>
                  </p>
                  <button
                    type="button"
                    aria-label={`${suggestionLabel} süzgecini kaldır`}
                    onClick={() => {
                      // Önce çizilsin: ana düğmenin kilidi kalkmadan odak ona gidemez, bu düğme
                      // de kaybolacağı için odak boşa düşerdi.
                      flushSync(() => setDraft(removeFilter(draft, suggestion)));
                      applyButton.current?.focus();
                    }}
                    className={`${smallQuietButton} shrink-0`}
                  >
                    Kaldır
                  </button>
                </>
              ) : (
                <p className="text-sm text-light-dim">
                  Bu seçimle {noun.one} yok. Bir süzgeci kaldırmayı dene.
                </p>
              )}
            </div>
          )}
          <button
            ref={applyButton}
            type="button"
            disabled={locked}
            aria-busy={!settled}
            onClick={() => onApply(draft)}
            className={`${filmButton} w-full`}
          >
            <span
              className={`transition-opacity duration-150 ease-out motion-reduce:transition-none ${
                settled ? '' : 'opacity-60'
              }`}
            >
              {label}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
