import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seconds } from '../dates.ts';

const utc = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => Date.UTC(y, mo - 1, d, h, mi, s) / 1000;
const DEC10 = utc(2026, 12, 10);
const now = utc(2026, 12, 10, 12);

test('timestamps in seconds or milliseconds, as numbers or numeric text', () => {
  assert.equal(seconds(1765324800), 1765324800);
  assert.equal(seconds(1765324800123), 1765324800);
  assert.equal(seconds('1765324800'), 1765324800);
  assert.equal(seconds('1765324800123'), 1765324800);
  assert.equal(seconds(1765324800.9), 1765324800);
});

test('a small number is no timestamp', () => {
  assert.equal(seconds(0), undefined);
  assert.equal(seconds(2026), undefined);
  assert.equal(seconds('2026'), undefined);
  assert.equal(seconds('20261210'), undefined);
  assert.equal(seconds(-5), undefined);
  assert.equal(seconds(NaN), undefined);
});

test('ISO 8601, with and without a zone', () => {
  assert.equal(seconds('2026-12-10T14:30:00Z'), utc(2026, 12, 10, 14, 30));
  assert.equal(seconds('2026-12-10T14:30:00.123Z'), utc(2026, 12, 10, 14, 30));
  assert.equal(seconds('2026-12-10T14:30:00+09:00'), utc(2026, 12, 10, 5, 30));
  assert.equal(seconds('2026-12-10T14:30:00-0500'), utc(2026, 12, 10, 19, 30));
  assert.equal(seconds('2026-12-10T14:30:00'), utc(2026, 12, 10, 14, 30));
  assert.equal(seconds('2026-12-10 14:30'), utc(2026, 12, 10, 14, 30));
  assert.equal(seconds('2026-12-10'), DEC10);
});

test('a wording with no zone is read in the site zone', () => {
  assert.equal(seconds('2026-12-10 14:30', { zone: 540 }), utc(2026, 12, 10, 5, 30));
  assert.equal(seconds('2026-12-10', { zone: -300 }), utc(2026, 12, 10, 5));
  // A wording that names its zone keeps it.
  assert.equal(seconds('2026-12-10T14:30:00Z', { zone: 540 }), utc(2026, 12, 10, 14, 30));
});

test('English month names', () => {
  assert.equal(seconds('Dec 10, 2026'), DEC10);
  assert.equal(seconds('Dec. 10, 2026'), DEC10);
  assert.equal(seconds('10 December 2026'), DEC10);
  assert.equal(seconds('December 10th, 2026'), DEC10);
  assert.equal(seconds('10th of December, 2026'), DEC10);
  assert.equal(seconds('10-Dec-2026'), DEC10);
  assert.equal(seconds('Sept 1, 2026'), utc(2026, 9, 1));
  assert.equal(seconds('6 Oct 2026'), utc(2026, 10, 6));
  assert.equal(seconds('Wednesday, December 10, 2026'), DEC10);
  assert.equal(seconds('Wed, 10 Dec 2026 14:30:00 GMT'), utc(2026, 12, 10, 14, 30));
  assert.equal(seconds('Dec 10, 2026, 2:30 PM'), utc(2026, 12, 10, 14, 30));
  assert.equal(seconds('December 10, 2026 at 12:05 am'), utc(2026, 12, 10, 0, 5));
});

test('numeric dates', () => {
  assert.equal(seconds('2026/12/10'), DEC10);
  assert.equal(seconds('2026.12.10'), DEC10);
  assert.equal(seconds('2026. 12. 10.'), DEC10);
  assert.equal(seconds('2026-1-5'), utc(2026, 1, 5));
});

test('a year-last numeric date is read by order, and is undefined where it is ambiguous', () => {
  assert.equal(seconds('10/12/2026', { order: 'dmy' }), DEC10);
  assert.equal(seconds('10/12/2026', { order: 'mdy' }), utc(2026, 10, 12));
  assert.equal(seconds('10/12/2026'), undefined);
  assert.equal(seconds('10/12/2026', { order: 'ymd' }), undefined);
  // Unambiguous without an order: 25 can't be a month.
  assert.equal(seconds('25/12/2026'), utc(2026, 12, 25));
  assert.equal(seconds('12/25/2026'), utc(2026, 12, 25));
  // An order that doesn't fit is no reading.
  assert.equal(seconds('12/25/2026', { order: 'dmy' }), undefined);
  assert.equal(seconds('10.12.2026', { order: 'dmy' }), DEC10);
});

test('East Asian dates', () => {
  assert.equal(seconds('2026年12月10日'), DEC10);
  assert.equal(seconds('2026年12月10日(水)'), DEC10);
  assert.equal(seconds('２０２６年１２月１０日'), DEC10);
  assert.equal(seconds('2026年12月10日 14:30'), utc(2026, 12, 10, 14, 30));
  assert.equal(seconds('2026년 12월 10일'), DEC10);
  assert.equal(seconds('2026년 12월 10일 (수)'), DEC10);
});

test('impossible dates are undefined', () => {
  for (const v of ['2026-02-30', '2026-13-01', '2026-12-10 25:00', 'Dec 32, 2026', 'Foo 10, 2026', '2026-12-10 13:00 pm',
    '2026-12-10 14:30 (JST)', '2026-12-10 and more']) {
    assert.equal(seconds(v), undefined, v);
  }
});

test('relative wordings in English', () => {
  const cases: [string, number][] = [
    ['3 hours ago', 3 * 3600], ['an hour ago', 3600], ['a day ago', 86400], ['2 days ago', 2 * 86400],
    ['5 mins ago', 300], ['5m ago', 300], ['1 hr. ago', 3600], ['10 seconds ago', 10], ['2 weeks ago', 14 * 86400],
    ['3 months ago', 90 * 86400], ['1 year ago', 365 * 86400], ['just now', 0], ['a few seconds ago', 0],
    ['today', 0], ['yesterday', 86400], ['last week', 7 * 86400], ['Yesterday', 86400], ['3 HOURS AGO', 3 * 3600],
  ];
  for (const [said, ago] of cases) assert.equal(seconds(said, { now }), now - ago, said);
});

test('relative wordings in other languages', () => {
  const cases: [string, number][] = [
    ['3時間前', 3 * 3600], ['5分前', 300], ['2日前', 2 * 86400], ['1週間前', 7 * 86400], ['3ヶ月前', 90 * 86400],
    ['1年前', 365 * 86400], ['昨日', 86400], ['たった今', 0],
    ['3天前', 3 * 86400], ['3 小时前', 3 * 3600], ['10分钟前', 600], ['2个月前', 60 * 86400], ['昨天', 86400], ['刚刚', 0],
    ['3시간 전', 3 * 3600], ['3 시간 전', 3 * 3600], ['2일 전', 2 * 86400], ['5분 전', 300], ['어제', 86400], ['방금 전', 0],
    ['3 jam lalu', 3 * 3600], ['3 jam yang lalu', 3 * 3600], ['2 hari lalu', 2 * 86400], ['kemarin', 86400],
    ['hace 3 horas', 3 * 3600], ['hace un día', 86400], ['hace 2 semanas', 14 * 86400], ['ayer', 86400],
    ['há 3 horas', 3 * 3600], ['Há 2 dias', 2 * 86400], ['3 horas atrás', 3 * 3600], ['ontem', 86400],
    ['il y a 3 heures', 3 * 3600], ['il y a un jour', 86400], ['Il y a 2 mois', 60 * 86400], ['hier', 86400],
    ["aujourd’hui", 0],
    ['3 часа назад', 3 * 3600], ['5 дней назад', 5 * 86400], ['час назад', 3600], ['2 недели назад', 14 * 86400],
    ['вчера', 86400],
  ];
  for (const [said, ago] of cases) assert.equal(seconds(said, { now }), now - ago, said);
});

test('a relative wording needs now, and never reads the clock', () => {
  assert.equal(seconds('3 hours ago'), undefined);
  assert.equal(seconds('yesterday'), undefined);
  assert.equal(seconds('3時間前'), undefined);
  // `now` is taken as given, however far from the real clock.
  assert.equal(seconds('1 day ago', { now: 1e9 }), 1e9 - 86400);
});

test('anything else is undefined', () => {
  for (const v of [undefined, null, '', '   ', 'unknown', 'N/A', '-', 'soon', 'December 2026', '2026-12', '3 hours',
    '3 bananas ago', '3 constructor ago', 'constructor', 'hace 3 plátanos', '12', {}, [], true]) {
    assert.equal(seconds(v, { now }), undefined, String(v));
  }
});
