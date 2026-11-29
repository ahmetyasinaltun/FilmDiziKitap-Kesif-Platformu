import { CloseIcon } from '../../components/icons';
import type { DiscoverFilters, DiscoverOption } from '../../lib/content';
import { clearFilters, yearLabel, type DiscoverState } from './discover-state';

const nameOf = (options: readonly DiscoverOption[], slug: string) =>
  options.find((option) => option.slug === slug)?.name ?? slug;

/**
 * Seçili süzgeçler listenin üstünde: her biri tek dokunuşla kalkar, paneli açmaya gerek kalmaz.
 * Satır sarar, kaymaz; odak halkası kırpılmaz.
 */
export function ActiveFilters({
  state,
  filters,
  onChange,
}: {
  state: DiscoverState;
  filters: DiscoverFilters;
  onChange: (next: DiscoverState) => void;
}) {
  const years = yearLabel(state.from, state.to);
  const items = [
    ...state.genres.map((slug) => ({
      key: `tur-${slug}`,
      label: nameOf(filters.genres[state.type], slug),
      remove: () => onChange({ ...state, genres: state.genres.filter((item) => item !== slug) }),
    })),
    ...state.providers.map((slug) => ({
      key: `platform-${slug}`,
      label: nameOf(filters.providers, slug),
      remove: () =>
        onChange({ ...state, providers: state.providers.filter((item) => item !== slug) }),
    })),
    ...(state.inTheaters
      ? [
          {
            key: 'vizyon',
            label: 'Vizyonda',
            remove: () => onChange({ ...state, inTheaters: false }),
          },
        ]
      : []),
    ...(state.local
      ? [{ key: 'yerli', label: 'Yerli yapım', remove: () => onChange({ ...state, local: false }) }]
      : []),
    ...(years
      ? [{ key: 'yil', label: years, remove: () => onChange({ ...state, from: null, to: null }) }]
      : []),
  ];

  if (items.length === 0) return null;

  return (
    <ul aria-label="Seçili süzgeçler" className="flex flex-wrap items-center gap-1.5">
      {items.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            onClick={item.remove}
            aria-label={`${item.label} süzgecini kaldır`}
            className="pressable flex h-9 cursor-pointer items-center gap-1 rounded-full bg-light pl-3.5 pr-2.5 text-[0.9375rem] font-medium text-room hover:bg-light/90"
          >
            {item.label}
            <CloseIcon size={16} />
          </button>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={() => onChange(clearFilters(state))}
          className="flex h-9 cursor-pointer items-center px-2 text-[0.9375rem] text-light-dim underline underline-offset-4 hover:text-light"
        >
          Temizle
        </button>
      </li>
    </ul>
  );
}
