import { AppError } from '../lib/errors.js';
import { sendEmail, SENDER_NAME } from '../lib/mailer.js';
import { hashPassword } from '../lib/password.js';
import { prisma } from '../lib/prisma.js';
import { signInSelect, toSignIn, type SignIn } from './auth.js';
import { authLink, findAuthToken, hashToken, issueAuthToken } from './auth-tokens.js';
import { actionEmail } from './email-template.js';

/** Kısa tutulur: bağlantı bir hesabın anahtarı; e-posta kutusunda ne kadar az durursa o kadar iyi. */
const VALID_MINUTES = 60;
const PURPOSE = 'RESET_PASSWORD';

const invalidLink = () =>
  new AppError(
    400,
    'INVALID_TOKEN',
    'Şifre sıfırlama bağlantısı geçersiz ya da süresi dolmuş. Yeni bir bağlantı iste.',
  );

/**
 * Adres kayıtlıysa sıfırlama bağlantısı gönderir, değilse hiçbir şey yapmaz. Uç iki durumda da
 * aynı yanıtı verir: buradan hangi adreslerin kayıtlı olduğu öğrenilemez. Yeni bağlantı
 * öncekini geçersiz kılar.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, username: true },
  });
  if (!user) return;

  const token = await issueAuthToken(user.id, PURPOSE, VALID_MINUTES);
  const link = authLink('/sifre-sifirla', token);
  await sendEmail({ to: user.email, ...passwordResetEmail(user.username, link) });
}

/**
 * Bağlantıdaki kodla yeni şifreyi kaydeder. Aynı işlemde:
 * - oturum sürümü artar: bütün cihazlardaki eski oturumlar kapanır (uç bu cihaza yenisini verir);
 * - e-posta doğrulanmış sayılır: bağlantıyı açan kişi adresin sahibi olduğunu kanıtladı;
 * - kullanıcının bekleyen sıfırlama ve doğrulama kodları silinir.
 */
export async function resetPassword(token: string, password: string): Promise<SignIn> {
  const found = await findAuthToken(token, PURPOSE);
  if (!found) throw invalidLink();
  // bcrypt yavaş (canlıda ~450 ms): veritabanı işlemini o kadar açık tutmamak için önce yapılır.
  const passwordHash = await hashPassword(password);

  const row = await prisma.$transaction(async (tx) => {
    // Kod silinerek harcanır. Aynı kodla aynı anda gelen iki istekten yalnız biri satırı siler;
    // öbürü satırın kilidini bekler, sonra silinecek bir şey bulamaz ve reddedilir.
    const { count } = await tx.authToken.deleteMany({
      where: { tokenHash: hashToken(token), purpose: PURPOSE, expiresAt: { gt: new Date() } },
    });
    if (count === 0) throw invalidLink();

    await tx.authToken.deleteMany({ where: { userId: found.userId } });
    await tx.user.updateMany({
      where: { id: found.userId, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    });
    return tx.user.update({
      where: { id: found.userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
      select: signInSelect,
    });
  });
  return toSignIn(row);
}

export function passwordResetEmail(username: string, link: string) {
  return actionEmail({
    subject: `${SENDER_NAME}: şifreni sıfırla`,
    username,
    intro: 'Şifreni sıfırlamak için bir istek aldık. Yeni şifreni belirlemek için bağlantıyı aç',
    button: 'Yeni şifre belirle',
    link,
    footer:
      'Bağlantı 1 saat geçerli ve bir kez kullanılabilir. Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; şifren değişmez.',
  });
}
