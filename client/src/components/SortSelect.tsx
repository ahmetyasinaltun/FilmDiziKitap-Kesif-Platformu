import { ChevronDownIcon } from './icons';

export interface SortSelectOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Görünüşü hap düğme, içi gerçek `select`: telefonda işletim sisteminin seçicisi açılır,
 * klavye ve ekran okuyucu tanıdık bir liste kutusu görür. Seçim anında uygulanır. Keşfet ve
 * kütüphane aynı parçayı kullanır; seçenekler çağırandan gelir.
 */
export function SortSelect<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: {
  options: readonly SortSelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const current = options.find((option) => option.value === value) ?? options[0];

  return (
    <div
      className={`pressable relative flex h-11 items-center justify-center gap-1.5 rounded-full px-4 text-light shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-light/10 has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-3 has-[select:focus-visible]:outline-film ${className}`}
    >
      <span aria-hidden="true" className="whitespace-nowrap">
        {/* Telefonda yalnız değer: Keşfet'te iki eşit hapın yarısına "Sırala: TMDB puanı"
            sığmıyordu (390px'te 143px yer, yazı 144px; 320px'te 108px). Ekran okuyucu "Sıralama" okur. */}
        <span className="max-sm:hidden">Sırala: </span>
        <span className="font-medium">{current?.label}</span>
      </span>
      <ChevronDownIcon />
      <select
        aria-label="Sıralama"
        value={value}
        onChange={(event) => {
          const next = options.find((option) => option.value === event.target.value);
          if (next) onChange(next.value);
        }}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
