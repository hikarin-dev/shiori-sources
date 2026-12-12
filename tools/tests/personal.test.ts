// personal.test.ts — what of the owner a signed-in run meets stands in, everywhere and as it is written, and goes out
// as itself (runner/personal.ts). Every value here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACCOUNT, personal } from '../runner/personal.ts';

const ME = JSON.stringify({ data: { id: 48213, username: 'Made Up Person', slug: 'made-up-person', email: 'made.up@example.org', favourites: [{ name: 'Not Mine', id: 777 }] }, status: 'ok' });

test('whose account it is: its name, slug, email and id stand in wherever they stand alone, as written, as JSON writes them and in addresses; a list in its answer teaches nothing', () => {
  const mine = personal();
  mine.learn(ME);
  const body = '{"by":"Made Up Person","link":"https://example.org/u/made-up-person?u=48213&name=Made%20Up%20Person","mail":"made.up@example.org","n":148213,"also":"Not Mine 777","word":"Made Up Personal"}';
  const out = mine.scrub(body, false);
  assert.equal(out, `{"by":"${ACCOUNT}","link":"https://example.org/u/<account-2>?u=100000001&name=%3Caccount%3E","mail":"<account-3>","n":148213,"also":"Not Mine 777","word":"Made Up Personal"}`);
  assert.equal(mine.unscrub('https://example.org/users/100000001/u/<account-2>?q=%3Caccount%3E'), 'https://example.org/users/48213/u/made-up-person?q=Made%20Up%20Person', 'what goes out is the owner\'s own');
  mine.learn({ name: 'Another Name' });
  assert.equal(mine.scrub('Another Name', false), '<account-4>', 'a name the source answered, from where it read it');
});

test('a value is looked for as its UTF-8 in a body read as single bytes', () => {
  const mine = personal();
  mine.learn({ username: 'Mädchen Zwei' });
  const bytes = Buffer.from('{"user":"Mädchen Zwei"}', 'utf8').toString('latin1');
  assert.equal(Buffer.from(mine.scrub(bytes, false, true), 'latin1').toString('utf8'), `{"user":"${ACCOUNT}"}`);
});

test('a credential in an address a signed-in request was answered with stands in by its parameter and hash, and goes out as itself', () => {
  const mine = personal();
  const body = '{"url":"https://dl.example.org/a1.zip?u=1&sig=5f3a9c1e7b2d0a4c&expires=1893456000","next":"/list?token=abc.DEF-123&page=2","same":"x?Signature=5f3a9c1e7b2d0a4c"}';
  assert.equal(mine.scrub(body, false), body, 'not where it wasn\'t signed in');
  const out = mine.scrub(body, true);
  assert.doesNotMatch(out, /5f3a9c1e7b2d0a4c|abc\.DEF-123/);
  assert.match(out, /a1\.zip\?u=1&sig=sig-[0-9a-f]{8}&expires=1893456000/, 'what isn\'t a credential stays');
  assert.match(out, /\?token=token-[0-9a-f]{8}&page=2/);
  const sig = /sig=(sig-[0-9a-f]{8})/.exec(out)![1]!;
  assert.equal(mine.scrub(out, true), out, 'a stand-in stands');
  assert.equal(mine.unscrub(`https://dl.example.org/a1.zip?sig=${sig}`), 'https://dl.example.org/a1.zip?sig=5f3a9c1e7b2d0a4c');
});
