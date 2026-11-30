import { createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import type { AuthTokenPurpose } from '../generated/prisma/enums.js';
import { prisma } from '../lib/prisma.js';

/**
 * E-postadaki tek kullanımlık bağlantıların kodları (doğrulama, şifre sıfırlama).
 * Veritabanında kodun kendisi değil SHA-256 özeti durur: kod sızan bir veritabanından üretilemez.
 * Kod 256 bit rastgele olduğu için bcrypt gibi yavaş bir özet gerekmez; tahmin edilecek bir şey yok.
 */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Yeni bir kod üretir ve aynı amaçlı önceki kodları siler: "tekrar gönder"e basan kişinin elinde
 * yalnızca son e-postadaki bağlantı çalışır.
 */
export async function issueAuthToken(
  userId: string,
  purpose: AuthTokenPurpose,
  validMinutes: number,
): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await prisma.$transaction([
    prisma.authToken.deleteMany({ where: { userId, purpose } }),
    prisma.authToken.create({
      data: {
        userId,
        purpose,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + validMinutes * 60 * 1000),
      },
    }),
  ]);
  return token;
}

/**
 * Bağlantı adresi `APP_URL` ayarından kurulur, isteğin `Host` başlığından asla: başlığı değiştiren
 * bir saldırgan, kurbanın e-postasına kendi sitesine giden bir bağlantı gönderemesin.
 */
export function authLink(path: string, token: string): string {
  const link = new URL(path, env.APP_URL);
  link.searchParams.set('kod', token);
  return link.toString();
}

/** Kodun sahibi; kod yoksa, amacı farklıysa ya da süresi dolmuşsa `null`. */
export async function findAuthToken(
  token: string,
  purpose: AuthTokenPurpose,
): Promise<{ userId: string } | null> {
  const row = await prisma.authToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { userId: true, purpose: true, expiresAt: true },
  });
  if (!row || row.purpose !== purpose || row.expiresAt <= new Date()) return null;
  return { userId: row.userId };
}
