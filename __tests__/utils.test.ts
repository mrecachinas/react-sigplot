import { describe, expect, it } from 'vitest';
import { propChanged } from '../src/utils';

describe('propChanged', () => {
  it('compares opaque user_data by identity, even for cyclic objects', () => {
    const metadata = () => {
      const value: { self?: object } = {};
      value.self = value;
      return value;
    };
    const user_data = metadata();
    expect(propChanged({ user_data }, { user_data })).toBe(false);
    expect(propChanged({ user_data }, { user_data: metadata() })).toBe(true);
  });

  it('compares plain objects by value, including nested ones', () => {
    expect(
      propChanged({ a: 1, b: { c: [1, 2] } }, { a: 1, b: { c: [1, 2] } }),
    ).toBe(false);
    expect(propChanged({ a: 1 }, { a: 2 })).toBe(true);
    expect(propChanged({ a: 1 }, { a: 1, b: 2 })).toBe(true);
    expect(propChanged({ a: undefined }, { b: undefined })).toBe(true);
    expect(propChanged({ n: Number.NaN }, { n: Number.NaN })).toBe(false);
  });

  it('compares everything else by reference', () => {
    const fn = () => 0;
    expect(propChanged([1, 2], [1, 2])).toBe(true);
    expect(propChanged(new Float32Array([1]), new Float32Array([1]))).toBe(
      true,
    );
    expect(propChanged({ f: fn }, { f: fn })).toBe(false);
    expect(propChanged({ f: fn }, { f: () => 0 })).toBe(true);
    expect(propChanged(new Map(), new Map())).toBe(true);
    expect(propChanged('a', 'a')).toBe(false);
    expect(propChanged(undefined, {})).toBe(true);
  });
});
