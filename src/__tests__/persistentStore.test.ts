// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { codecs, persistent } from '../utils/persistentStore';

describe('persistentStore', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the legacy on-disk formats', () => {
    expect(codecs.boolean.stringify(true)).toBe('true');
    expect(codecs.boolean.parse('false')).toBe(false);
    expect(codecs.string.parse('ES')).toBe('ES');
    expect(codecs.json<{ a: number }>().parse('{"a":1}')).toEqual({ a: 1 });
  });

  it('shares one instance per key and notifies subscribers', () => {
    const a = persistent('test-key', codecs.string, 'x');
    const b = persistent('test-key', codecs.string, 'ignored');
    expect(a).toBe(b);

    let calls = 0;
    const unsubscribe = a.subscribe(() => calls++);
    b.set('y');
    expect(a.get()).toBe('y');
    expect(localStorage.getItem('test-key')).toBe('y');
    expect(calls).toBe(1);

    a.reset();
    expect(a.get()).toBe('x');
    expect(localStorage.getItem('test-key')).toBeNull();
    unsubscribe();
  });

  it('falls back to the default for unreadable JSON', () => {
    localStorage.setItem('bad-json', '{oops');
    const value = persistent('bad-json', codecs.json<number[]>(), []);
    expect(value.get()).toEqual([]);
  });
});
