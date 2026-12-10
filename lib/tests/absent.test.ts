import { test } from 'node:test';
import assert from 'node:assert/strict';
import { text, lines, compact } from '../absent.ts';

test('text cleans whitespace', () => {
  assert.equal(text('  A \n  title\t here '), 'A title here');
  assert.equal(text('a b​'), 'a b');
  assert.equal(text(12), '12');
});

test('text is undefined for nothing and for placeholders', () => {
  for (const v of [undefined, null, '', '   ', 'unknown', 'Unknown', 'N/A', 'n/a', '-', '—', 'none', 'None', '?',
    'null', NaN, true, {}, []]) {
    assert.equal(text(v), undefined, String(v));
  }
  assert.equal(text('Unknown Author'), 'Unknown Author');
});

test('lines keeps line breaks and folds blank lines to one', () => {
  assert.equal(lines('  First  line \r\nsecond\n\n\n\n  Next   paragraph  \n'), 'First line\nsecond\n\nNext paragraph');
  assert.equal(lines('\n \n'), undefined);
  assert.equal(lines('N/A'), undefined);
  assert.equal(lines(undefined), undefined);
});

test('compact drops every field that is nothing', () => {
  const tags: ({ name: string } | undefined)[] = [undefined, { name: 'a' }, undefined];
  const out = compact({
    ref: '12', title: 'T', description: text('unknown'), cover: null, alt: '', blank: '  ', list: [], gone: [undefined],
    tags, counts: {}, kept: { pages: 3 }, zero: 0, no: false, nan: NaN,
  });
  assert.deepEqual(out, { ref: '12', title: 'T', tags: [{ name: 'a' }], kept: { pages: 3 }, zero: 0, no: false });
});
