// Ko'plik shakllari. Rus tilida 3 shakl: 1 слово, 2 слова, 5 слов.
export function ru(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export const en = (n, one, other) => (Math.abs(n) === 1 ? one : other);
