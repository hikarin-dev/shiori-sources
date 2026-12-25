import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { markReviewed, peopleIn, toReview } from '../review.ts';
import { writeExchange, writeRecording } from '../store.ts';

test('what a recording says of people: a field that names or identifies someone and holds something, and an email address', () => {
  const answer = JSON.stringify({
    chapter: { title: 'Chapter 3', who_bought: [{ user_id: 51234, role: 'Member' }], comments: 12, chapters_to_be_freed: [] },
    uploader: 'someone', uploadedBy: '', userId: 0, owner: '<account>', account_id: 100000001, followers: 40, members: ['a'],
    contact: 'write to reader.name@mail.example.com', cover: 'https://img.example.org/cover@2x.png',
  });
  assert.deepEqual(peopleIn(answer), { who_bought: 1, user_id: 1, uploader: 1, 'an email address': 1 },
    'empty, a count, a stand-in for the owner and a picture\'s name are none');
  assert.deepEqual(peopleIn('<a href="/u/1">x</a><script>var data = {"users": [{"username": "x2"}], "uploader": null};</script>'), { users: 1, username: 1 }, 'JSON in a page too');
  assert.deepEqual(peopleIn('{"who_bought":[],"user":{}}'), {}, 'cleared');
  assert.deepEqual(peopleIn('{"isLoggedIn":false,"user":{"role":"Guest"}}'), {}, 'a visitor is no one');
  const page = '<div class="c1" id="comment_123">nice</div><a href="/user/9/someone">x</a><textarea name="comment"></textarea>';
  assert.deepEqual(peopleIn(page, true), { 'a comment on the page': 1, 'a link to a member': 1 }, 'an empty box to write in is no comment');
  assert.deepEqual(peopleIn(page), {}, 'markup is read in a page alone');
  assert.deepEqual(peopleIn('{"metadata":{"X-Real-Ip":"8.8.4.4"},"from":"2606:4700:4700::1111"}'), { 'an internet address': 2 }, 'as a check\'s page keeps the asker\'s');
  assert.deepEqual(peopleIn('{"host":"192.168.0.1","up":"127.0.0.1","app":"Chrome/149.0.7300.12","at":"12:30:45","v":"1.2.3"}'), {}, 'one of this computer\'s own network, a version and a time are none');
});

test('a recording that names people is listed until it is marked reviewed, and again once what it holds changes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sources-review-'));
  try {
    const asked = (path: string) => ({ method: 'GET' as const, url: `https://api.example.org/${path}`, headers: {} });
    const answer = (text: string) => ({ status: 200, url: 'https://api.example.org/', headers: { 'content-type': 'application/json' }, bytes: new TextEncoder().encode(text) });
    const bought = writeRecording(dir, dir, asked('chapter'), answer('{"who_bought":[{"id":1}]}'), []);
    writeRecording(dir, dir, asked('plain'), answer('{"title":"x"}'), []);
    const page = writeExchange(dir, { page: 'p', route: 'r', value: 1 }, { ok: true, value: { uploader: 'someone' } });
    assert.deepEqual(toReview(dir), [{ name: bought.name, found: { who_bought: 1 } }, { name: page.name, found: { uploader: 1 } }]);
    assert.deepEqual(markReviewed(dir), [bought.name, page.name]);
    assert.deepEqual(toReview(dir), []);
    writeFileSync(join(dir, bought.answer.body!), '{"who_bought":[{"id":2}]}');
    assert.deepEqual(toReview(dir), [{ name: bought.name, found: { who_bought: 1 } }], 'changed since');
    writeFileSync(join(dir, bought.answer.body!), '{"who_bought":[]}');
    assert.deepEqual(toReview(dir), [], 'cleared by hand');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
