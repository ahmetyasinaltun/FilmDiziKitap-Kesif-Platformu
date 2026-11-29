import { useId } from 'react';
import { ChevronDownIcon } from '../../components/icons';
import type { DiscoverFilters, DiscoverOption } from '../../lib/content';
import { MIN_YEAR, toggle, type DiscoverState } from './discover-state';

/** Telefondaki panel ve geniş ekrandaki sütun aynı alanları kullanır. */
interface FilterFieldsProps {
  state: DiscoverState;
  filters: DiscoverFilters;
  onChange: (next: DiscoverState) => void;
}

export function FilterFields({ state, filters, onChange }: FilterFieldsProps) {
  const genres = (
    <ChipGroup
      legend="Tür"
      options={filters.genres[state.type]}
      selected={state.genres}
      onToggle={(slug, on) => onChange({ ...state, genres: toggle(state.genres, slug, on) })}
    />
  );
  // Kitapta platform, yerli, vizyon ve yıl yok: Open Library'de bu bilgiler güvenilir değil.
  if (state.type === 'book') return <div className="space-y-7">{genres}</div>;

  return (
    <div className="space-y-7">
      {genres}
      <ChipGroup
        legend="Platform"
        options={filters.providers}
        selected={state.providers}
        onToggle={(slug, on) =>
          onChange({ ...state, providers: toggle(state.providers, slug, on) })
        }
      />
      <div>
        {/* Vizyon yalnız filmde var; dizide anahtar hiç görünmez. */}
        {state.type === 'movie' && (
          <Switch
            label="Yalnız vizyondakiler"
            checked={state.inTheaters}
            onChange={(inTheaters) => onChange({ ...state, inTheaters })}
          />
        )}
        <Switch
          label="Yalnız yerli yapımlar"
          checked={state.local}
          onChange={(local) => onChange({ ...state, local })}
        />
      </div>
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

function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      <span>{label}</span>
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

/** Aralık ters dönmesin: başlangıç bitişi geçerse bitiş de oraya gelir, tersi de öyle. */
function YearRange({
  from,
  to,
  onChange,
}: {
  from: number | null;
  to: number | null;
  onChange: (from: number | null, to: number | null) => void;
}) {
  return (
    <fieldset>
      <legend className={legendClass}>Yıl</legend>
      <div className="flex items-end gap-3">
        <YearSelect
          label="Başlangıç"
          value={from}
          onChange={(next) => onChange(next, next !== null && to !== null && next > to ? next : to)}
        />
        <span aria-hidden="true" className="pb-2.5 text-light-dim">
          –
        </span>
        <YearSelect
          label="Bitiş"
          value={to}
          onChange={(next) =>
            onChange(from !== null && next !== null && next < from ? next : from, next)
          }
        />
      </div>
    </fieldset>
  );
}

/**
 * Gerçek `select`: telefonda işletim sisteminin seçicisi açılır, uzun yıl listesi rahat kayar.
 * Tarayıcının kendi oku yerine Sırala'daki çizilmiş ok: aynı yüzeyde iki ayrı ok olmasın.
 */
function YearSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (year: number | null) => void;
}) {
  const id = useId();
  const latest = new Date().getFullYear() + 1;
  const years = Array.from({ length: latest - MIN_YEAR + 1 }, (_, index) => latest - index);

  return (
    <div className="flex-1">
      <label htmlFor={id} className="text-sm text-light-dim">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
          className="h-11 w-full cursor-pointer appearance-none border-b-2 border-light/40 bg-transparent pl-1 pr-7 text-base text-light focus-visible:border-film"
        >
          <option value="">Tümü</option>
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute inset-y-0 right-1 flex items-center text-light-dim">
          <ChevronDownIcon />
        </span>
      </div>
    </div>
  );
}
