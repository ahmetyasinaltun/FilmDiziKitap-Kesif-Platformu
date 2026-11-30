import { SignJWT } from 'jose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { AppError } from '../lib/errors.js';
import type * as passwordModule from '../lib/password.js';
import { sendEmail } from '../lib/mailer.js';
import { db } from '../test/database.js';
import { lastResetLink, lastVerificationLink, sentEmails } from '../test/mail.js';
import { sessionCookie, signUp } from '../test/session.js';

/**
 * Yarış testi için buluşma noktası: `meet` sayısı kadar istek şifreyi özetleyene kadar hiçbiri
 * devam etmez. Özetleme kod bulunduktan sonra yapıldığından, bırakıldıklarında hepsi kodu geçerli
 * görmüş olur ve veritabanına birlikte gider. Varsayılan (0) beklemez.
 */
const barrier = vi.hoisted(() => ({ meet: 0, waiting: [] as (() => void)[] }));

vi.mock('../lib/password.js', async (importOriginal) => {
  const real = await importOriginal<typeof passwordModule>();
  return {
    ...real,
    hashPassword: async (password: string) => {
      const hash = await real.hashPassword(password);
      if (barrier.meet > 0) {
        await new Promise<void>((resolve) => {
          barrier.waiting.push(resolve);
          if (barrier.waiting.length === barrier.meet) barrier.waiting.forEach((go) => go());
        });
      }
      return hash;
    },
  };
});

const EMAIL = 'ahmet@ornek.com';
const OLD_PASSWORD = 'gizli-sifre-123';
const NEW_PASSWORD = 'yeni-sifre-456';
const INVALID_LINK =
  'Şifre sıfırlama bağlantısı geçersiz ya da süresi dolmuş. Yeni bir bağlantı iste.';

// Her teste yeni uygulama: genel hız sınırı (dakikada 120) bellekte, uygulama örneğine bağlı.
let app = createApp();

const forgot = (email: string) => request(app).post('/api/auth/forgot-password').send({ email });
const reset = (token: string, password = NEW_PASSWORD) =>
  request(app).post('/api/auth/reset-password').send({ token, password });
const login = (password: string) =>
  request(app).post('/api/auth/login').send({ identifier: 'ahmet', password });
const me = (cookie: string) => request(app).get('/api/auth/me').set('Cookie', cookie);
const cookieOf = (res: request.Response) => sessionCookie(res).split(';')[0] as string;

const signUpAhmet = (options?: { verified: boolean }) =>
  signUp(app, { username: 'ahmet', email: EMAIL, password: OLD_PASSWORD }, options);

/** Hesap açar, sıfırlama bağlantısı ister ve bağlantıdaki kodu döner. */
async function resetCode() {
  await signUpAhmet();
  await forgot(EMAIL).expect(204);
  return lastResetLink(EMAIL).code;
}

beforeEach(async () => {
  await db.reset();
  vi.mocked(sendEmail).mockReset();
  app = createApp();
  barrier.meet = 0;
  barrier.waiting = [];
});

describe('POST /api/auth/forgot-password', () => {
  it('kayıtlı adrese sıfırlama bağlantısı gönderir; veritabanında kodun yalnız özeti durur', async () => {
    await signUpAhmet();

    // Adres kayıttaki gibi yazılmak zorunda değil.
    const res = await forgot(' Ahmet@Ornek.com ');

    expect(res.status).toBe(204);
    const { url, code } = lastResetLink(EMAIL);
    expect(`${url.origin}${url.pathname}`).toBe('http://localhost:5173/sifre-sifirla');
    expect(code).toMatch(/^[\w-]{43}$/);
    expect(sentEmails().at(-1)?.html).toContain(url.toString());

    const { rows } = await db.query<{ purpose: string; tokenHash: string }>(
      `SELECT purpose, "tokenHash" FROM "AuthToken" WHERE purpose = 'RESET_PASSWORD'`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).not.toContain(code);
  });

  it('kayıtsız adres de aynı yanıtı alır; e-posta gitmez (kayıtlı adresler buradan öğrenilemez)', async () => {
    await signUpAhmet();
    vi.mocked(sendEmail).mockClear();

    const known = await forgot(EMAIL);
    const unknown = await forgot('yok@ornek.com');

    expect(unknown.status).toBe(known.status);
    expect(unknown.body).toEqual(known.body);
    expect(sentEmails().map((email) => email.to)).toEqual([EMAIL]);
  });

  it('yeni bağlantı öncekini geçersiz kılar', async () => {
    const first = await resetCode();
    await forgot(EMAIL).expect(204);
    const second = lastResetLink(EMAIL).code;

    expect(second).not.toBe(first);
    expect((await reset(first)).status).toBe(400);
    expect((await reset(second)).status).toBe(200);
  });

  it('bir adrese saatte en fazla 3 sıfırlama e-postası gider, adres farklı yazılsa da', async () => {
    await signUpAhmet();
    vi.mocked(sendEmail).mockClear();

    for (const email of [EMAIL, 'AHMET@ornek.com', ' ahmet@ORNEK.com']) {
      await forgot(email).expect(204);
    }
    const blocked = await forgot(EMAIL);
    const otherAddress = await forgot('baska@ornek.com');

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.message).toMatch(/^Bu adres için çok fazla/);
    expect(otherAddress.status).toBe(204);
    expect(sentEmails()).toHaveLength(3);
    // Sayaç tablosunda adresin kendisi durmaz.
    const { rows } = await db.query<{ key: string }>(`SELECT key FROM "RateLimit"`);
    expect(rows.some((row) => row.key.includes('ornek.com'))).toBe(false);
  });

  it('e-posta servisi düşerse 503 döner (kullanıcı boşuna e-posta beklemesin)', async () => {
    await signUpAhmet();
    vi.mocked(sendEmail).mockRejectedValue(
      new AppError(503, 'EMAIL_UNAVAILABLE', 'E-posta şu an gönderilemedi.'),
    );

    const res = await forgot(EMAIL);

    expect(res.status).toBe(503);
  });

  it('geçersiz adresi alan hatasıyla reddeder', async () => {
    const res = await forgot('ahmet');

    expect(res.status).toBe(400);
    expect(res.body.error.fields.email).toEqual(['Geçerli bir e-posta adresi gir.']);
  });
});

describe('POST /api/auth/reset-password', () => {
  it('yeni şifreyi kaydeder ve bu cihazda oturum açar; eski şifre artık çalışmaz', async () => {
    const code = await resetCode();

    const res = await reset(code);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: 'ahmet', email: EMAIL });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.sessionVersion).toBeUndefined();
    expect((await me(cookieOf(res))).body.user.username).toBe('ahmet');
    expect((await login(OLD_PASSWORD)).status).toBe(401);
    expect((await login(NEW_PASSWORD)).status).toBe(200);
  });

  it('diğer cihazlardaki oturumları kapatır', async () => {
    const { cookie: phone } = await signUpAhmet();
    const laptop = cookieOf(await login(OLD_PASSWORD).expect(200));
    await forgot(EMAIL).expect(204);

    const res = await reset(lastResetLink(EMAIL).code);

    expect((await me(phone)).body).toEqual({ user: null });
    expect((await me(laptop)).body).toEqual({ user: null });
    expect((await me(cookieOf(res))).body.user.username).toBe('ahmet');
  });

  it('kod tek kullanımlık', async () => {
    const code = await resetCode();
    await reset(code).expect(200);

    const res = await reset(code, 'baska-bir-sifre-789');

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'INVALID_TOKEN', message: INVALID_LINK });
    expect((await login(NEW_PASSWORD)).status).toBe(200);
  });

  it('aynı kodla aynı anda gelen iki istekten yalnız biri geçer', async () => {
    const code = await resetCode();
    barrier.meet = 2;

    const results = await Promise.all([
      reset(code, 'birinci-sifre-111'),
      reset(code, 'ikinci-sifre-222'),
    ]);

    expect(results.map((res) => res.status).sort()).toEqual([200, 400]);
    const { rows } = await db.query<{ sessionVersion: number }>(
      `SELECT "sessionVersion" FROM "User"`,
    );
    expect(rows[0]?.sessionVersion).toBe(1);
  });

  it('süresi dolmuş, uydurma ya da e-posta doğrulama kodunu kabul etmez', async () => {
    const code = await resetCode();
    await db.query(`UPDATE "AuthToken" SET "expiresAt" = now() - interval '1 minute'`);
    await signUp(app, { username: 'ayse', email: 'ayse@ornek.com' }, { verified: false });
    const verificationCode = lastVerificationLink('ayse@ornek.com').code;

    for (const token of [code, 'a'.repeat(43), verificationCode]) {
      const res = await reset(token);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({ code: 'INVALID_TOKEN', message: INVALID_LINK });
    }
    expect((await login(OLD_PASSWORD)).status).toBe(200);
  });

  it('kısa şifreyi alan hatasıyla reddeder ve kodu harcamaz', async () => {
    const code = await resetCode();

    const short = await reset(code, 'kisa');

    expect(short.status).toBe(400);
    expect(short.body.error.fields.password).toEqual(['Şifre en az 8 karakter olmalı.']);
    expect((await reset(code)).status).toBe(200);
  });

  it('doğrulanmamış hesabı doğrulanmış yapar: bağlantıyı açan adresin sahibi', async () => {
    await signUpAhmet({ verified: false });
    await forgot(EMAIL).expect(204);

    const res = await reset(lastResetLink(EMAIL).code);

    expect(res.body.user.emailVerified).toBe(true);
    // Bekleyen doğrulama bağlantısı da silinir: işi bitti.
    const { rows } = await db.query(`SELECT 1 FROM "AuthToken"`);
    expect(rows).toHaveLength(0);
  });
});

describe('oturum sürümü', () => {
  const secret = new TextEncoder().encode(process.env.JWT_SECRET);

  it('sürüm alanı olmayan eski bilet (bu özellikten önce verilmiş) şifre değişene kadar geçerli', async () => {
    const { user } = await signUpAhmet();
    const legacy = await new SignJWT()
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime('7d')
      .sign(secret);

    expect((await me(`session=${legacy}`)).body.user.username).toBe('ahmet');

    await forgot(EMAIL).expect(204);
    await reset(lastResetLink(EMAIL).code).expect(200);

    expect((await me(`session=${legacy}`)).body).toEqual({ user: null });
  });
});
