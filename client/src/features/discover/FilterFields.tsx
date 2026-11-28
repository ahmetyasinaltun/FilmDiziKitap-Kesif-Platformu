import { useId } from 'react';
import type { DiscoverFilters, DiscoverOption } from '../../lib/content';
import { MIN_YEAR, toggle, type DiscoverState } from './discover-state';

/** Telefondaki panel ve geniş ekrandaki sütun aynı alanları kullanır. */
interface FilterFieldsProps {
  state: DiscoverState;
  filters: DiscoverFilters;
  onChange: (next: DiscoverState) => void;
}

export function FilterFields({ state, filters, onChange }: FilterFieldsProps) {
  return (
    <div className="space-y-7">
      <ChipGroup
        legend="Tür"
        options={filters.genres[state.type]}
        selected={state.genres}
        onToggle={(slug, on) => onChange({ ...state, genres: toggle(state.genres, slug, on) })}
      />
      <ChipGroup
        legend="Platform"
        options={filters.providers}
        selected={state.providers}
        onToggle={(slug, on) =>
          onChange({ ...state, providers: toggle(state.providers, slug, on) })
        }
      />
      <LocalSwitch checked={state.local} onChange={(local) => onChange({ ...state, local })} />
      <YearRange
        from={state.from}
        to={state.to}
        onChange={(from, to) => onChange({ ...state, from, to })}
      />
    </div>
  );
}

const legendClass = 'mb-3 text-sm font-medium text-light-dim';

/** Gerçek onay kutuları: klavye ve ekran okuyucu için tanıdık davranış, görünüşü hap. */
function ChipGroup({
  legend,
  options,
  selected,
  onToggle,
}: {
  legend: string;
  options: readonly DiscoverOption[];
  selected: string[];
  onToggle: (slug: string, on: boolean) => void;
}) {
  return (
    <fieldset>
      <legend className={legendClass}>{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const checked = selected.includes(option.slug);
          return (
            <label key={option.slug} className="relative">
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => onToggle(option.slug, event.target.checked)}
                className="peer sr-only"
              />
              <span
                className={`pressable flex h-9 cursor-pointer items-center rounded-full px-3.5 text-[0.9375rem] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-film ${
                  checked
                    ? 'bg-light font-medium text-room'
                    : 'text-light shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-light/10'
                }`}
              >
                {option.name}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function LocalSwitch({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      <span>Yalnız yerli yapımlar</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      {/* Anahtar düğmesi kaymaz, yer değiştirir: sitede kayan hareket yok (DESIGN.md). */}
      <span
        aria-hidden="true"
        className={`flex h-7 w-12 shrink-0 items-center rounded-full p-[3px] transition-colors duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-film ${
          checked ? 'justify-end bg-light' : 'justify-start bg-light/15'
        }`}
      >
        <span className={`size-[1.375rem] rounded-full ${checked ? 'bg-room' : 'bg-light'}`} />
      </span>
    </label>
  );
}

const selectClass =
  'h-11 w-full cursor-pointer border-b-2 border-light/40 bg-transparent px-1 text-base text-light focus-visible:border-film';

/** Gerçek `select`: telefonda işletim sisteminin seçicisi açılır, uzun yıl listesi rahat kayar. */
function YearRange({
  from,
  to,
  onChange,
}: {
  from: number | null;
  to: number | null;
  onChange: (from: number | null, to: number | null) => void;
}) {
  const id = useId();
  const latest = new Date().getFullYear() + 1;
  const years = Array.from({ length: latest - MIN_YEAR + 1 }, (_, index) => latest - index);
  const parse = (value: string) => (value ? Number(value) : null);

  return (
    <fieldset>
      <legend className={legendClass}>Yıl</legend>
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <label htmlFor={`${id}-from`} className="text-sm text-light-dim">
            Başlangıç
          </label>
          <select
            id={`${id}-from`}
            value={from ?? ''}
            onChange={(event) => {
              const next = parse(event.target.value);
              // Aralık ters dönmesin: başlangıç bitişi geçerse bitiş de oraya gelir.
              onChange(next, next !== null && to !== null && next > to ? next : to);
            }}
            className={selectClass}
          >
            <option value="">Tümü</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
        <span aria-hidden="true" className="pb-2.5 text-light-dim">
          –
        </span>
        <div className="flex-1">
          <label htmlFor={`${id}-to`} className="text-sm text-light-dim">
            Bitiş
          </label>
          <select
            id={`${id}-to`}
            value={to ?? ''}
            onChange={(event) => {
              const next = parse(event.target.value);
              onChange(from !== null && next !== null && next < from ? next : from, next);
            }}
            className={selectClass}
          >
            <option value="">Tümü</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
      </div>
    </fieldset>
  );
}
