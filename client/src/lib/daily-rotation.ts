const DAY_MS = 24 * 60 * 60 * 1000;

/** Yerel takvime göre gün sayısı: gece yarısı bir artar, gün içinde saat ne olursa olsun aynıdır. */
function dayNumber(date: Date) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

/**
 * Listeyi her gün bir sıra kaydırır: bugün başta duran öğe yarın sona geçer, ikinci öğe başa
 * gelir. Sırası nadiren değişen bir raftan kurulan vitrin her gün aynı öğeyle açılmasın diye.
 * Rastgele değil: aynı gün herkes aynı sırayı görür, ek istek gerekmez.
 */
export function rotateDaily<T>(items: readonly T[], date: Date): T[] {
  if (items.length === 0) return [];
  const start = dayNumber(date) % items.length;
  return [...items.slice(start), ...items.slice(0, start)];
}
