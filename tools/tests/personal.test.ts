// personal.test.ts — what of the owner a signed-in run meets stands in, everywhere and as it is written, and goes out
// as itself (runner/personal.ts). Every value here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACCOUNT, SESSION, personal } from '../runner/personal.ts';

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

test('a credential a signed-in page\'s script holds stands in by its name and hash, and goes out as itself', () => {
  const mine = personal();
  const page = '<script>var apiuid = 1234;\nvar apikey = "4f1e9a0b2c3d5e6f7a8b";\nconst Token=\'zz-TOK.en_99\';</script>\n<div data-x=\'{"csrf_token": "c5rfV4lu3==", "tokens": "not-this-one", "title": "Keep this text"}\'>';
  assert.equal(mine.scrub(page, false), page, 'not where it wasn\'t signed in');
  const out = mine.scrub(page, true);
  assert.doesNotMatch(out, /4f1e9a0b2c3d5e6f7a8b|zz-TOK\.en_99|c5rfV4lu3==/);
  assert.match(out, /var apikey = "apikey-[0-9a-f]{8}";/);
  assert.match(out, /const Token='token-[0-9a-f]{8}';/);
  assert.match(out, /"csrf_token": "csrf_token-[0-9a-f]{8}"/);
  assert.match(out, /"tokens": "not-this-one", "title": "Keep this text"/, 'another name, and what isn\'t a credential, stay');
  assert.equal(mine.scrub(out, true), out, 'a stand-in stands');
  const key = /apikey = "(apikey-[0-9a-f]{8})"/.exec(out)![1]!;
  assert.equal(mine.unscrub(`{"method":"gdata","apikey":"${key}"}`), '{"method":"gdata","apikey":"4f1e9a0b2c3d5e6f7a8b"}');
});

test('an item\'s own token, of hexadecimal digits, stands in as as many, so a source that checks its form reads it; and goes out as itself', () => {
  const mine = personal();
  const out = mine.scrub('{"tokenlist":[{"gid":7,"token":"5a39ee0803"}]}', true);
  const stand = /"token":"([0-9a-f]{10})"/.exec(out)?.[1];
  assert.ok(stand && stand !== '5a39ee0803', out);
  assert.equal(mine.scrub('{"token":"5a39ee0803"}', true, false, false, true), `{"token":"${stand}"}`, 'one met before, in what the source answered');
  mine.opened('/g/7/77aa99bb00/ {"token":"5a39ee0803"}');
  assert.equal(mine.scrub('var token = "77aa99bb00"', true), 'var token = "77aa99bb00"', 'one a request carries in the open stays, in every answer');
  assert.equal(mine.scrub('{"token":"5a39ee0803"}', true), `{"token":"${stand}"}`, 'one hidden before stays hidden');
  assert.equal(mine.scrub('{"token":"77aa99bb00"}', true, false, false, true), '{"token":"77aa99bb00"}', 'one no recording hid stays');
  assert.equal(mine.scrub(out, true), out, 'a stand-in stands');
  assert.equal(mine.unscrub(`/g/7/${stand}/`), '/g/7/5a39ee0803/');
});

test('the session\'s own values stand in from the first, a number as an account\'s id does, any other as <session>, and go out as themselves', () => {
  const mine = personal(['4821', 'made-up-pass-0123abcd', 'made-up-igneous', 'ab']);
  const body = 'member=4821; pass "made-up-pass-0123abcd" at /u/4821/x?i=made-up-igneous, 148213, ab';
  assert.equal(mine.scrub(body, false), `member=100000001; pass "${SESSION}" at /u/100000001/x?i=<session-2>, 148213, ab`, 'a value of 2 characters is too short to stand in');
  assert.equal(mine.unscrub(`/u/100000001?p=${SESSION}&i=<session-2>`), '/u/4821?p=made-up-pass-0123abcd&i=made-up-igneous');
  mine.learn({ id: 4821, name: 'Made Up Person', uid: 99912 });
  assert.equal(mine.scrub('4821 Made Up Person 99912', false), `100000001 ${ACCOUNT} 100000002`, 'what the account answer names again keeps its stand-in');
  assert.equal(mine.scrub('made-up-pass-0123abcd', false, true), SESSION, 'and in a body read as single bytes');
});

test('a pass in the path a signed-in request was redirected to stands in as pass and its hash wherever it\'s met, and goes out as itself; a short or plain segment stays', () => {
  const mine = personal();
  const pass = 'Zx9-madeUpPass_0123456789abcdefGHIJ';
  mine.redirected(`https://dl.example.org/zip/${pass}?n=1`);
  mine.redirected('https://dl.example.org/zip/a1/abcdefghijklmnopqrstuvwxyz/2024');
  const out = mine.scrub(`location: https://dl.example.org/zip/${pass} and ${pass}; /zip/a1/abcdefghijklmnopqrstuvwxyz/2024`, false);
  assert.match(out, /^location: https:\/\/dl\.example\.org\/zip\/(pass-[0-9a-f]{8}) and \1; \/zip\/a1\/abcdefghijklmnopqrstuvwxyz\/2024$/, 'letters alone, or a short segment, are no pass');
  assert.equal(mine.scrub(out, true), out, 'a stand-in stands');
  const stand = /(pass-[0-9a-f]{8})/.exec(out)![1]!;
  assert.equal(mine.unscrub(`https://dl.example.org/zip/${stand}`), `https://dl.example.org/zip/${pass}`);
  assert.equal(personal().scrub(pass, true), pass, 'never learnt, it is not looked for');
});

test('in a page\'s markup a value is found as markup escapes it too, and its stand-in is written escaped, so the page reads it as the text it is', () => {
  const mine = personal();
  mine.learn({ name: 'Made & Up' });
  const page = '<span>Made & Up</span><a title="Made &amp; Up" href="/u/Made%20%26%20Up">';
  assert.equal(mine.scrub(page, true, false, true), '<span>&lt;account&gt;</span><a title="&lt;account&gt;" href="/u/%3Caccount%3E">');
  assert.equal(mine.scrub('{"name":"Made & Up"}', true), `{"name":"${ACCOUNT}"}`, 'JSON as before');
});

test('a form\'s proof of its session stands in on any page, signed in or not, by its hash, and goes out as itself', () => {
  const mine = personal();
  const page = '<meta name="csrf-token" content="made-up_proof-1234"><input type="hidden" name="_csrf" value="made-up_proof-1234"><input name="q" value="a long enough search">';
  const out = mine.scrub(page, false, false, true);
  assert.match(out, /^<meta name="csrf-token" content="(csrf-[0-9a-f]{8})"><input type="hidden" name="_csrf" value="\1"><input name="q" value="a long enough search">$/);
  assert.equal(mine.unscrub(out), page);
});
