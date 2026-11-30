import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import indexHtml from '../../index.html?raw';
import vercelJson from '../../../vercel.json?raw';
import { LightImage } from '../features/perde/LightImage';
import { apiFetch } from './api';

/** `index.html`'deki satır içi betik, olduğu gibi (CSP özeti bu metinden hesaplanır). */
const script = indexHtml.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '';

async function sha256Base64(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

interface FakeLink {
  rel?: string;
  as?: string;
  fetchPriority?: string;
  imageSrcset?: string;
  imageSizes?: string;
}

/** Betiği sahte bir sayfada çalıştırır: istekleri ve başa eklenen öğeleri kaydeder. */
function runScript(pathname: string, showcase: unknown) {
  const page: { __early?: Record<string, Promise<Response>> } = {};
  const appended: FakeLink[] = [];
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(showcase)));
  const document = {
    createElement: (): FakeLink => ({}),
    head: { append: (link: FakeLink) => appended.push(link) },
  };
  // Betik tarayıcıda genel nesnelerle çalışır; burada aynı adları taşıyan sahte nesneler verilir.
  new Function('location', 'window', 'fetch', 'document', script)(
    { pathname },
    page,
    fetchMock,
    document,
  );
  return { page, appended, fetchMock };
}

afterEach(() => {
  delete window.__early;
});

describe('index.html: ana sayfa verisinin erken istenmesi', () => {
  it('vitrini ister ve ilk yapımın perde görselini perdedeki <img> ile aynı srcset ve sizes ile ön yükler', async () => {
    const { page, appended, fetchMock } = runScript('/', [
      { backdrop: '/sahne.jpg' },
      { backdrop: '/ikinci.jpg' },
    ]);

    expect(fetchMock).toHaveBeenCalledWith('/api/discover/showcase', {
      credentials: 'same-origin',
    });
    expect(page.__early?.['/discover/showcase']).toBeInstanceOf(Promise);
    await vi.waitFor(() => expect(appended).toHaveLength(1));

    // Aynı değilse tarayıcı başka bir dosya seçer ve görsel iki kez iner.
    const { container } = render(<LightImage path="/sahne.jpg" variant="screen" />);
    const img = container.querySelector('img');
    expect(appended[0]).toEqual({
      rel: 'preload',
      as: 'image',
      fetchPriority: 'high',
      imageSrcset: img?.getAttribute('srcset'),
      imageSizes: img?.getAttribute('sizes'),
    });
  });

  it('başka sayfada hiçbir şey istemez', () => {
    const { page, fetchMock } = runScript('/film/27205', []);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(page.__early).toBeUndefined();
  });

  it('vitrin boşsa görsel ön yüklemez', async () => {
    const { page, appended } = runScript('/', []);

    await page.__early?.['/discover/showcase'];
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(appended).toHaveLength(0);
  });

  it('canlıdaki içerik güvenlik politikası (CSP) bu betiğe özetiyle izin verir', async () => {
    const vercel = JSON.parse(vercelJson) as {
      headers: { headers: { key: string; value: string }[] }[];
    };
    const csp = vercel.headers
      .flatMap((rule) => rule.headers)
      .find((header) => header.key === 'Content-Security-Policy')?.value;
    const hash = await sha256Base64(script);

    // Betik değişip özet güncellenmezse canlıda tarayıcı betiği çalıştırmaz (sessizce yavaşlar).
    expect(csp).toMatch(new RegExp(`script-src 'self' 'sha256-${hash.replace(/[+/]/g, '\\$&')}'`));
  });
});

describe('apiFetch ve erken istek', () => {
  it('erken başlatılmış yanıtı bir kez kullanır, sonra ağdan ister', async () => {
    window.__early = {
      '/discover/showcase': Promise.resolve(new Response(JSON.stringify(['erken']))),
    };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(['ağdan'])));
    vi.stubGlobal('fetch', fetchMock);

    expect(await apiFetch('/discover/showcase')).toEqual(['erken']);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await apiFetch('/discover/showcase')).toEqual(['ağdan']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('erken istek ağ hatasıyla düşerse her zamanki Türkçe hatayı verir', async () => {
    window.__early = { '/discover/showcase': Promise.reject(new TypeError('Failed to fetch')) };

    await expect(apiFetch('/discover/showcase')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });
});
