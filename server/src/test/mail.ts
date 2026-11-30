import { vi } from 'vitest';
import { sendEmail, type Email } from '../lib/mailer.js';

/** Testte "gönderilen" e-postalar, gönderim sırasıyla (gönderim `src/test/database.ts`'te taklit). */
export const sentEmails = (): Email[] => vi.mocked(sendEmail).mock.calls.map(([email]) => email);

/** Bu adrese giden ve bağlantısı `path` sayfasını açan son e-postanın bağlantısı ve içindeki kod. */
function lastLink(to: string, path: string) {
  for (const email of sentEmails().toReversed()) {
    if (email.to !== to) continue;
    const href = email.text.match(/https?:\/\/\S+/)?.[0];
    if (!href) continue;
    const url = new URL(href);
    if (url.pathname === path) return { url, code: url.searchParams.get('kod') ?? '' };
  }
  throw new Error(`${to} adresine ${path} bağlantısı gitmedi`);
}

export const lastVerificationLink = (to: string) => lastLink(to, '/eposta-dogrula');

export const lastResetLink = (to: string) => lastLink(to, '/sifre-sifirla');
