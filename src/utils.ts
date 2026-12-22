/**
 * Copies options before handing them to sigplot, which mutates its inputs
 * (deleting `name`, setting `pipe`, filling in defaults such as `xlab` and
 * `colors.fg`). Plain objects and arrays are copied deeply; `user_data` is
 * passed through by reference because sigplot stores it on the layer.
 */
export function copyOf<T extends object>(value: T): T;
export function copyOf<T extends object>(value: T | undefined): T | undefined;
export function copyOf<T extends object>(value: T | undefined): T | undefined {
  return value === undefined ? undefined : (copyPlain(value) as T);
}

function copyPlain(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copyPlain);
  if (!isPlainObject(value)) return value;
  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    copy[key] = key === 'user_data' ? item : copyPlain(item);
  }
  return copy;
}

const hasOwn = Object.prototype.hasOwnProperty;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function sameValue(a: unknown, b: unknown, key?: string): boolean {
  if (Object.is(a, b)) return true;
  if (key === 'user_data') return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every((key) => hasOwn.call(b, key) && sameValue(a[key], b[key], key))
    );
  }
  return false;
}

/**
 * Whether a prop changed. Plain objects (options) are compared by value, so
 * inline `options={{ ... }}` aren't re-applied on every render. Everything
 * else, including data arrays, callbacks, and headers, by reference.
 */
export function propChanged(prev: unknown, next: unknown): boolean {
  if (Object.is(prev, next)) return false;
  return !(isPlainObject(prev) && isPlainObject(next) && sameValue(prev, next));
}

/** Keys whose values differ. A missing key and `undefined` are the same. */
export function changedKeys(prev: object = {}, next: object = {}): string[] {
  const a = prev as Record<string, unknown>;
  const b = next as Record<string, unknown>;
  return Object.keys({ ...a, ...b }).filter(
    (key) => !sameValue(a[key], b[key], key),
  );
}
