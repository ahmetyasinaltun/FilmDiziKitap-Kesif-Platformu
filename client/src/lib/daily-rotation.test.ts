import { describe, expect, it } from 'vitest';
import { rotateDaily } from './daily-rotation';

const books = ['a', 'b', 'c', 'd'];
const day = (date: number, hour = 12) => new Date(2026, 10, date, hour);

describe('rotateDaily', () => {
  it('aynı gün içinde saat değişse de sıra aynı kalır', () => {
    expect(rotateDaily(books, day(28, 0))).toEqual(rotateDaily(books, day(28, 23)));
  });

  it('ertesi gün bir sıra kayar: bugünün ilki sona geçer', () => {
    const today = rotateDaily(books, day(28));
    const tomorrow = rotateDaily(books, day(29));

    expect(tomorrow).toEqual([...today.slice(1), today[0]]);
  });

  it('liste uzunluğu kadar gün sonra başa döner, her öğe bir kez başta durur', () => {
    const firsts = [28, 29, 30, 31].map((date) => rotateDaily(books, day(date))[0]);

    expect(new Set(firsts)).toEqual(new Set(books));
    expect(rotateDaily(books, day(32))).toEqual(rotateDaily(books, day(28)));
  });

  it('hiçbir öğeyi kaybetmez ve verilen listeyi değiştirmez', () => {
    const input = [...books];
    const rotated = rotateDaily(input, day(29));

    expect([...rotated].sort()).toEqual(books);
    expect(input).toEqual(books);
  });

  it('boş listede boş döner', () => {
    expect(rotateDaily([], day(28))).toEqual([]);
  });
});
