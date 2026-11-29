import type { DiscoverSort, DiscoverType } from '../../lib/content';
import { ChevronDownIcon } from '../../components/icons';
import { sortsFor } from './discover-state';

/**
 * Görünüşü hap düğme, içi gerçek `select`: telefonda işletim sisteminin seçicisi açılır,
 * klavye ve ekran okuyucu tanıdık bir liste kutusu görür. Seçim anında uygulanır.
 */
export function SortSelect({
  type,
  value,
  onChange,
  className = '',
}: {
  /** Kitapta seçenekler farklı: en çok okunan, en çok baskı, en yeni */
  type: DiscoverType;
  value: DiscoverSort;
  onChange: (sort: DiscoverSort) => void;
  className?: string;
}) {
  const sorts = sortsFor(type);
  const current = sorts.find((sort) => sort.value === value) ?? sorts[0];

  return (
    <div
      className={`pressable relative flex h-11 items-center justify-center gap-1.5 rounded-full px-4 text-light shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-light/10 has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-3 has-[select:focus-visible]:outline-film ${className}`}
    >
      <span aria-hidden="true" className="whitespace-nowrap">
        {/* Telefonda yalnız değer: iki eşit hapın yarısına "Sırala: TMDB puanı" sığmıyordu
            (390px'te 143px yer, yazı 144px; 320px'te 108px). Ekran okuyucu "Sıralama" okur. */}
        <span className="max-sm:hidden">Sırala: </span>
        <span className="font-medium">{current?.label}</span>
      </span>
      <ChevronDownIcon />
      <select
        aria-label="Sıralama"
        value={value}
        onChange={(event) => {
          const next = sorts.find((sort) => sort.value === event.target.value);
          if (next) onChange(next.value);
        }}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {sorts.map((sort) => (
          <option key={sort.value} value={sort.value}>
            {sort.label}
          </option>
        ))}
      </select>
    </div>
  );
}
