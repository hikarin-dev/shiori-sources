// Only what runs without a DOM: `absolute`. `parse`, `first`, `all`, `attr` and `plain` need a browser's
// DOMParser and are proved in the browser run. `plain`'s folding of lines is `lines`, tested in absent.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { absolute, plain } from '../html.ts';

const base = 'https://example.test/series/12/';

test('absolute reads an address against its page, as https', () => {
  assert.equal(absolute('/cover.jpg', base), 'https://example.test/cover.jpg');
  assert.equal(absolute('page-2', base), 'https://example.test/series/12/page-2');
  assert.equal(absolute('//cdn.example.test/a.webp', base), 'https://cdn.example.test/a.webp');
  assert.equal(absolute('  https://other.test/x?a=1&b=2  ', base), 'https://other.test/x?a=1&b=2');
  assert.equal(absolute('http://cdn.example.test/a.png', base), 'https://cdn.example.test/a.png');
});

test('absolute is undefined for nothing and for other schemes', () => {
  for (const v of [undefined, null, '', '   ', 'javascript:void(0)', 'data:image/png;base64,AAAA', 'mailto:a@b.test']) {
    assert.equal(absolute(v, base), undefined, String(v));
  }
  assert.equal(absolute('a', 'not an address'), undefined);
});

test('plain is undefined for nothing without needing a DOM', () => {
  assert.equal(plain(null), undefined);
  assert.equal(plain(undefined), undefined);
});
