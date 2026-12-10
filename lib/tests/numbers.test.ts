import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterNumber, count } from '../numbers.ts';

test('the chapter number and volume a name plainly holds', () => {
  const cases: [unknown, { number?: number; volume?: number }][] = [
    ['Chapter 23.5', { number: 23.5 }],
    ['Chapter 12', { number: 12 }],
    ['Ch.12', { number: 12 }],
    ['Ch. 012', { number: 12 }],
    ['chap 7', { number: 7 }],
    ['Vol.3 Ch.20', { volume: 3, number: 20 }],
    ['Volume 2 Chapter 7: The Title', { volume: 2, number: 7 }],
    ['Vol. 4', { volume: 4 }],
    ['第12話', { number: 12 }],
    ['第 12 话', { number: 12 }],
    ['第3巻', { volume: 3 }],
    ['第3巻 第20話', { volume: 3, number: 20 }],
    ['제 12화', { number: 12 }],
    ['12화', { number: 12 }],
    ['Episode 4', { number: 4 }],
    ['Ep. 4 - Beginnings', { number: 4 }],
    ['#15', { number: 15 }],
    ['12', { number: 12 }],
    [12, { number: 12 }],
    ['12.5', { number: 12.5 }],
    ['12: The End', { number: 12 }],
    ['12 - The End', { number: 12 }],
    ['Capítulo 8', { number: 8 }],
    ['Chapitre 8', { number: 8 }],
    ['Глава 8', { number: 8 }],
    ['Chapter 0: Prologue', { number: 0 }],
    ['Chapter 7: 100 Ways to Fall', { number: 7 }],
    ['Chapter 12 (2026-12-10)', { number: 12 }],
  ];
  for (const [name, want] of cases) assert.deepEqual(chapterNumber(name), want, String(name));
});

test('a year or a date is no chapter number', () => {
  for (const name of ['2026', '2026-12-10', '2026.12.10', '10/12/2026', '2026.12', '2026年12月10日', 'Summer 2026',
    'Special 2026 - New Year']) {
    assert.deepEqual(chapterNumber(name), {}, name);
  }
});

test('a name with no plain number is {}', () => {
  for (const name of [undefined, null, '', 'Prologue', 'Extra', 'Oneshot', 'The 100 Ways', 'March 3', 'Recap 3',
    'Step 4', {}]) {
    assert.deepEqual(chapterNumber(name), {}, String(name));
  }
});

test("a count in a site's wording", () => {
  const cases: [unknown, number][] = [
    ['1,234', 1234], ['1.2k', 1200], ['1.2K', 1200], ['3.4M', 3400000], ['12 pages', 12], ['1 234', 1234],
    ['1 234', 1234], ['1,234,567 views', 1234567], ['1.234', 1234], ['1,2k', 1200], ['2b', 2000000000],
    ['1.2万', 12000], ['12 mins', 12], ['  45  ', 45], [42, 42], [41.6, 42],
  ];
  for (const [said, n] of cases) assert.equal(count(said), n, String(said));
});

test('a count is undefined for nothing and for zero', () => {
  for (const v of [undefined, null, '', 'N/A', 'unknown', '-', 0, '0', '0 pages', -3, NaN, Infinity, 'pages', {}]) {
    assert.equal(count(v), undefined, String(v));
  }
});
