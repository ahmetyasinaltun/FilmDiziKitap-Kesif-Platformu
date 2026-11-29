import type { MediaType, Paginated } from '../domain/content.js';
import type {
  ContentRef,
  LibraryEntry,
  LibraryItem,
  LibrarySort,
  LibraryStatus,
} from '../domain/library.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { LibraryStatus as DbStatus } from '../generated/prisma/enums.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { contentWhere, ensureContent, toContentCard } from './content-records.js';

/** 2, 3, 4 ve 6 sütunlu ızgaraya tam bölünür. */
const LIBRARY_PAGE_SIZE = 24;

const toDbStatus = (status: LibraryStatus) => status.toUpperCase() as DbStatus;
const fromDbStatus = (status: DbStatus) => status.toLowerCase() as LibraryStatus;

interface EntryRow {
  status: DbStatus;
  rating: number | null;
  finishedAt: Date | null;
  updatedAt: Date;
}

function toEntry(row: EntryRow): LibraryEntry {
  return {
    status: fromDbStatus(row.status),
    rating: row.rating,
    finishedAt: row.finishedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface EntryInput {
  status: LibraryStatus;
  /** Verilmezse mevcut puan korunur; `null` puanı siler. */
  rating?: number | null;
}

/**
 * Durum değişikliğinin yan etkileri tek yerde:
 * - "izleyeceğim"e dönen içeriğin puanı ve bitiş tarihi silinir (izlenmemiş bir şeyin puanı olmaz)
 * - "izledim"e geçişte bitiş tarihi yazılır; zaten izlenmişse tarih ve puan korunur
 */
function nextEntryState(existing: EntryRow | null, input: EntryInput, now: Date) {
  const status = toDbStatus(input.status);
  if (status === 'PLANNED') return { status, rating: null, finishedAt: null };
  return {
    status,
    rating: input.rating !== undefined ? input.rating : (existing?.rating ?? null),
    finishedAt: existing?.status === 'COMPLETED' ? existing.finishedAt : now,
  };
}

/** Kullanıcının bu içerikle ilişkisi; kütüphanesinde değilse `null`. */
export async function getEntry(userId: string, ref: ContentRef): Promise<LibraryEntry | null> {
  const row = await prisma.libraryEntry.findFirst({
    where: { userId, content: contentWhere(ref) },
  });
  return row ? toEntry(row) : null;
}

/** Kütüphaneye ekler ya da durumunu/puanını günceller (aynı istek iki kez gelse de sonuç aynı). */
export async function saveEntry(
  userId: string,
  ref: ContentRef,
  input: EntryInput,
): Promise<LibraryEntry> {
  const content = await ensureContent(ref);
  const where = { userId_contentId: { userId, contentId: content.id } };
  const existing = await prisma.libraryEntry.findUnique({ where });
  const data = nextEntryState(existing, input, new Date());
  const row = await prisma.libraryEntry.upsert({
    where,
    create: { userId, contentId: content.id, ...data },
    update: data,
  });
  return toEntry(row);
}

/** Kütüphaneden çıkarır. Zaten yoksa da sorun değil. */
export async function removeEntry(userId: string, ref: ContentRef): Promise<void> {
  await prisma.libraryEntry.deleteMany({ where: { userId, content: contentWhere(ref) } });
}

export interface LibraryFilter {
  type?: MediaType;
  status?: LibraryStatus;
  sort: LibrarySort;
  page: number;
}

const DB_TYPES = { movie: 'MOVIE', tv: 'TV', book: 'BOOK' } as const;

/**
 * Eşitlikte son söz kimliğin: sıra her istekte aynı kalsın, sayfa değişince bir kayıt iki kez
 * gelmesin ya da atlanmasın (aynı puanlı iki kayıt gibi).
 */
const ORDER_BY = {
  added: [{ createdAt: 'desc' }, { id: 'desc' }],
  rating: [{ rating: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }, { id: 'desc' }],
} satisfies Record<Exclude<LibrarySort, 'title'>, Prisma.LibraryEntryOrderByWithRelationInput[]>;

/**
 * Ad sırasındaki sayfanın kimlikleri. Türkçe alfabe için `COLLATE "tr-x-icu"` gerekiyor:
 * veritabanının varsayılanı (C.UTF-8) harfleri kod sırasına dizer, "Çalıkuşu" ve "Şeker
 * Portakalı" Z'den sonra, küçük harfle başlayan ad bütün büyüklerden sonra gelir. Prisma'nın
 * `orderBy`'ında karşılaştırma kuralı seçilemediği için bu sorgu SQL; süzgeçler `where` ile aynı.
 */
async function pageIdsByTitle(userId: string, { type, status, page }: LibraryFilter) {
  const dbStatus = status ? toDbStatus(status) : null;
  const dbType = type ? DB_TYPES[type] : null;
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT e.id
    FROM "LibraryEntry" e
    JOIN "Content" c ON c.id = e."contentId"
    WHERE e."userId" = ${userId}
      AND (${dbStatus}::"LibraryStatus" IS NULL OR e.status = ${dbStatus}::"LibraryStatus")
      AND (${dbType}::"ContentType" IS NULL OR c.type = ${dbType}::"ContentType")
    ORDER BY c.title COLLATE "tr-x-icu", c.year NULLS LAST, e.id
    LIMIT ${LIBRARY_PAGE_SIZE} OFFSET ${(page - 1) * LIBRARY_PAGE_SIZE}`;
  return rows.map((row) => row.id);
}

/** Bir sayfanın kayıtları, istenen sırayla. */
async function pageRows(
  userId: string,
  where: Prisma.LibraryEntryWhereInput,
  filter: LibraryFilter,
) {
  if (filter.sort !== 'title') {
    return prisma.libraryEntry.findMany({
      where,
      orderBy: ORDER_BY[filter.sort],
      skip: (filter.page - 1) * LIBRARY_PAGE_SIZE,
      take: LIBRARY_PAGE_SIZE,
      include: { content: true },
    });
  }
  const ids = await pageIdsByTitle(userId, filter);
  const rows = await prisma.libraryEntry.findMany({
    where: { id: { in: ids } },
    include: { content: true },
  });
  const order = new Map(ids.map((id, index) => [id, index]));
  return rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

/** Bir kullanıcının kütüphanesi (herkese açık); varsayılan sıra son eklenen önce. */
export async function listLibrary(
  username: string,
  filter: LibraryFilter,
): Promise<Paginated<LibraryItem>> {
  const user = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'Böyle bir kullanıcı yok.');

  const { type, status, page } = filter;
  const where = {
    userId: user.id,
    ...(status && { status: toDbStatus(status) }),
    ...(type && { content: { type: DB_TYPES[type] } }),
  } satisfies Prisma.LibraryEntryWhereInput;
  const [total, rows] = await Promise.all([
    prisma.libraryEntry.count({ where }),
    pageRows(user.id, where, filter),
  ]);

  return {
    page,
    totalPages: Math.ceil(total / LIBRARY_PAGE_SIZE),
    totalResults: total,
    results: rows.map((row) => ({ ...toEntry(row), content: toContentCard(row.content) })),
  };
}
