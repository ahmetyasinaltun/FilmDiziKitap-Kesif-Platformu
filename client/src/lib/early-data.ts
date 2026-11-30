/**
 * `index.html`'deki küçük betik, ana sayfanın vitrin verisini uygulama kodu inerken ister: yavaş
 * bağlantıda veri, kod çalışmaya başladığında yolda ya da gelmiş olur. `apiFetch` aynı adresi
 * isteyince o yanıtı bir kez kullanır; sonraki istekler her zamanki gibi ağdan gider.
 */
declare global {
  interface Window {
    /** API yolu (`/api` öneki olmadan) → erken başlatılmış istek */
    __early?: Record<string, Promise<Response> | undefined>;
  }
}

export function takeEarlyResponse(path: string): Promise<Response> | undefined {
  const early = window.__early;
  const response = early?.[path];
  if (early && response) delete early[path];
  return response;
}
