import type { SessionUser } from '../domain/user.js';
import { AppError } from '../lib/errors.js';
import { sendEmail, SENDER_NAME } from '../lib/mailer.js';
import { prisma } from '../lib/prisma.js';
import { sessionUserSelect, toSessionUser } from './auth.js';
import { authLink, findAuthToken, issueAuthToken } from './auth-tokens.js';
import { actionEmail } from './email-template.js';

const VALID_HOURS = 24;
const PURPOSE = 'VERIFY_EMAIL';

/** Yeni bir doğrulama bağlantısı üretip e-postayla gönderir; önceki bağlantılar geçersiz olur. */
export async function sendVerificationEmail(user: Pick<SessionUser, 'id' | 'email' | 'username'>) {
  const token = await issueAuthToken(user.id, PURPOSE, VALID_HOURS * 60);
  const link = authLink('/eposta-dogrula', token);
  await sendEmail({ to: user.email, ...verificationEmail(user.username, link) });
}

/**
 * Bağlantıdaki kodu doğrular ve hesabı doğrulanmış yapar. Kod tek kullanımlıktır; süresi
 * dolmuş, kullanılmış ya da hiç var olmamış kod aynı mesajı alır.
 */
export async function verifyEmail(token: string): Promise<SessionUser> {
  const row = await findAuthToken(token, PURPOSE);
  if (!row) {
    throw new AppError(
      400,
      'INVALID_TOKEN',
      'Doğrulama bağlantısı geçersiz ya da süresi dolmuş. Yeni bir bağlantı iste.',
    );
  }

  const [, user] = await prisma.$transaction([
    prisma.authToken.deleteMany({ where: { userId: row.userId, purpose: PURPOSE } }),
    prisma.user.update({
      where: { id: row.userId },
      data: { emailVerifiedAt: new Date() },
      select: sessionUserSelect,
    }),
  ]);
  return toSessionUser(user);
}

export function verificationEmail(username: string, link: string) {
  return actionEmail({
    subject: `${SENDER_NAME}: e-posta adresini doğrula`,
    username,
    intro: `${SENDER_NAME} hesabın hazır. İzlediklerini ve okuduklarını kaydedebilmek için e-posta adresini doğrula`,
    button: 'E-postamı doğrula',
    link,
    footer: `Bağlantı ${VALID_HOURS} saat geçerli. Bu hesabı sen açmadıysan bu e-postayı yok sayabilirsin.`,
  });
}
