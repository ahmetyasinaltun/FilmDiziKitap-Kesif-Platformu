import type { Email } from '../lib/mailer.js';

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

interface ActionEmail {
  subject: string;
  username: string;
  /** Düğmeden önceki cümleler, son noktalama olmadan (düz metinde ":" ile bağlantıya bağlanır) */
  intro: string;
  /** Düğmenin yazısı */
  button: string;
  link: string;
  /** Son paragraf: bağlantının süresi ve "sen istemediysen" notu */
  footer: string;
}

/**
 * Tek düğmeli e-posta (doğrulama, şifre sıfırlama). Düz metin ve HTML sürümü birlikte: HTML
 * göstermeyen e-posta programları da bağlantıyı görür. Renkler satır içinde, çünkü e-posta
 * programlarının çoğu `<style>` etiketini ve CSS değişkenlerini okumaz.
 */
export function actionEmail({
  subject,
  username,
  intro,
  button,
  link,
  footer,
}: ActionEmail): Omit<Email, 'to'> {
  const text = [`Merhaba ${username},`, '', `${intro}:`, link, '', footer].join('\n');

  const safeLink = escapeHtml(link);
  const html = `<!doctype html>
<html lang="tr">
  <body style="margin:0;padding:24px;background:#f4efe6;font-family:Arial,Helvetica,sans-serif;color:#17110a">
    <p style="margin:0 0 16px">Merhaba ${escapeHtml(username)},</p>
    <p style="margin:0 0 24px">${escapeHtml(intro)}.</p>
    <p style="margin:0 0 24px">
      <a href="${safeLink}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#17110a;color:#f4efe6;text-decoration:none;font-weight:bold">${escapeHtml(button)}</a>
    </p>
    <p style="margin:0 0 8px;font-size:14px">Düğme çalışmazsa bu adresi tarayıcına yapıştır:</p>
    <p style="margin:0 0 24px;font-size:14px;word-break:break-all"><a href="${safeLink}" style="color:#17110a">${safeLink}</a></p>
    <p style="margin:0;font-size:14px">${escapeHtml(footer)}</p>
  </body>
</html>`;

  return { subject, text, html };
}
