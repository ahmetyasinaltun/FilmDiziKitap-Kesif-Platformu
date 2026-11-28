import type { DiscoverSort } from '../../lib/content';
import { ChevronDownIcon } from '../../components/icons';
import { SORTS } from './discover-state';

/**
 * Görünüşü hap düğme, içi gerçek `select`: telefonda işletim sisteminin seçicisi açılır,
 * klavye ve ekran okuyucu tanıdık bir liste kutusu görür. Seçim anında uygulanır.
 */
export function SortSelect({
  value,
  onChange,
  className = '',
}: {
  value: DiscoverSort;
  onChange: (sort: DiscoverSort) => void;
  className?: string;
}) {
  const current = SORTS.find((sort) => sort.value === value) ?? SORTS[0];

  return (
    <div
      className={`pressable relative flex h-11 items-center justify-center gap-1.5 rounded-full px-4 text-light shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-light/10 has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-3 has-[select:focus-visible]:outline-film ${className}`}
    >
      <span aria-hidden="true" className="whitespace-nowrap">
        Sırala: <span className="font-medium">{current?.label}</span>
      </span>
      <ChevronDownIcon />
      <select
        aria-label="Sıralama"
        value={value}
        onChange={(event) => {
          const next = SORTS.find((sort) => sort.value === event.target.value);
          if (next) onChange(next.value);
        }}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {SORTS.map((sort) => (
          <option key={sort.value} value={sort.value}>
            {sort.label}
          </option>
        ))}
      </select>
    </div>
  );
}
