import type { Request } from 'express';
import type { SessionUser } from '../domain/user.js';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../lib/errors.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { prisma } from '../lib/prisma.js';
import { readSessionToken, type SessionToken } from '../lib/session.js';

export const sessionUserSelect = {
  id: true,
  username: true,
  email: true,
  displayName: true,
  avatarUrl: true,
  emailVerifiedAt: true,
} satisfies Prisma.UserSelect;

type SessionUserRow = Prisma.UserGetPayload<{ select: typeof sessionUserSelect }>;

/** Veritabanı satırı → yanıttaki kullanıcı. Doğrulama zamanı dışarıya yalnız evet/hayır olarak çıkar. */
export function toSessionUser({ emailVerifiedAt, ...user }: SessionUserRow): SessionUser {
  return { ...user, emailVerified: emailVerifiedAt !== null };
}

/** Oturum açtıran sorgular bunu seçer: oturum sürümü cookie'ye yazılır, yanıta çıkmaz. */
export const signInSelect = {
  ...sessionUserSelect,
  sessionVersion: true,
} satisfies Prisma.UserSelect;

/** Oturum açan kullanıcı ve cookie'deki bilete yazılacak oturum sürümü. */
export interface SignIn {
  user: SessionUser;
  sessionVersion: number;
}

export function toSignIn({
  sessionVersion,
  ...row
}: Prisma.UserGetPayload<{ select: typeof signInSelect }>): SignIn {
  return { user: toSessionUser(row), sessionVersion };
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
}

const USERNAME_TAKEN = 'Bu kullanıcı adı alınmış.';
const EMAIL_TAKEN = 'Bu e-posta ile kayıtlı bir hesap var.';

/** Kullanıcı adı veya e-posta kullanılıyorsa hangi alan olduğunu söyleyen 409 fırlatır. */
async function assertAvailable(username: string, email: string): Promise<void> {
  const existing = await prisma.user.findMany({
    where: { OR: [{ username }, { email }] },
    select: { username: true, email: true },
  });
  const fields: Record<string, string[]> = {};
  if (existing.some((user) => user.username === username)) fields.username = [USERNAME_TAKEN];
  if (existing.some((user) => user.email === email)) fields.email = [EMAIL_TAKEN];
  const messages = Object.values(fields).flat();
  if (messages.length > 0) {
    throw new AppError(409, 'ACCOUNT_EXISTS', messages.join(' '), fields);
  }
}

/** `username` ve `email` küçük harfe çevrilmiş gelir (route'taki Zod şeması). */
export async function registerUser(input: RegisterInput): Promise<SignIn> {
  await assertAvailable(input.username, input.email);
  const passwordHash = await hashPassword(input.password);
  try {
    const row = await prisma.user.create({
      data: { username: input.username, email: input.email, passwordHash },
      select: signInSelect,
    });
    return toSignIn(row);
  } catch (error) {
    // Kontrol ile kayıt arasında aynı adı başka biri almış olabilir; veritabanının unique
    // kısıtı bunu yakalar (P2002). Hangi alan olduğunu bulmak için kontrol tekrarlanır.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      await assertAvailable(input.username, input.email);
    }
    throw error;
  }
}

/**
 * `identifier` e-posta ya da kullanıcı adı olabilir (küçük harfe çevrilmiş).
 * Kullanıcı yoksa da şifre yanlışsa da aynı mesaj ve aynı süre: dışarıdan hangi
 * hesapların kayıtlı olduğu anlaşılamaz.
 */
export async function loginUser(identifier: string, password: string): Promise<SignIn> {
  const row = await prisma.user.findUnique({
    where: identifier.includes('@') ? { email: identifier } : { username: identifier },
    select: { ...signInSelect, passwordHash: true },
  });
  // Önce şifre kontrolü: `!row` önce bakılsaydı kayıtsız hesapta karşılaştırma atlanırdı.
  const valid = await verifyPassword(password, row?.passwordHash ?? null);
  if (!row || !valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Kullanıcı adı, e-posta veya şifre hatalı.');
  }
  const { passwordHash, ...user } = row;
  return toSignIn(user);
}

export interface Session {
  user: SessionUser;
  token: SessionToken;
}

/**
 * Cookie'deki oturumu ve kullanıcıyı döner. Bilet geçersizse, hesap silinmişse ya da bilet
 * şifre değişmeden önce verilmişse (oturum sürümü eski) `null`.
 */
export async function getSession(req: Request): Promise<Session | null> {
  const token = await readSessionToken(req);
  if (!token) return null;
  const row = await prisma.user.findUnique({
    where: { id: token.userId },
    select: signInSelect,
  });
  if (!row || row.sessionVersion !== token.version) return null;
  return { user: toSignIn(row).user, token };
}

/** Giriş gerektiren uçlar için: kullanıcı yoksa 401 fırlatır. */
export async function requireUser(req: Request): Promise<SessionUser> {
  const session = await getSession(req);
  if (!session) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Bu işlem için giriş yapmalısın.');
  }
  return session.user;
}

/**
 * Kütüphaneye yazan uçlar için: e-postasını doğrulamamış hesap kayıt yapamaz (403). Uydurma bir
 * e-postayla açılan hesap böylece işe yaramaz; giriş ve gezinme yine serbest.
 */
export async function requireVerifiedUser(req: Request): Promise<SessionUser> {
  const user = await requireUser(req);
  if (!user.emailVerified) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Kaydetmek için önce e-posta adresini doğrula.');
  }
  return user;
}
