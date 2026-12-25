// tools/review.ts — what a recording says of people other than the owner, for its author to read before a commit
// (tester.md, Recordings). A recording keeps the site's answer whole, so an answer that lists who bought a chapter, who
// commented or who uploaded keeps those people's names and ids as the site gave them. The tools can't tell which the
// source reads, so they find them and say so: each field of a JSON text (an answer, or JSON in a page) whose name says
// it names or identifies someone, holding something, each email address, and each internet address (a check's page may
// hold that of whoever asked). The author clears by hand what no case reads, and marks the rest reviewed; a recording
// reviewed is listed again only once what it holds changes.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Exchange, Recording } from './replay/shapes.ts';

// Field names (in lower case, without _ or -) whose value names or lists people; those whose value is someone's id;
// and those of the first that a number in is a count, not anyone.
const NAMES = new Set(['whobought', 'boughtby', 'buyer', 'buyers', 'purchaser', 'purchasers', 'commenter', 'commenters', 'comments',
  'commentauthor', 'user', 'users', 'username', 'uploader', 'uploadedby', 'account', 'member', 'owner', 'login', 'email', 'ip',
  'ipaddress', 'followers', 'readers', 'postedby']);
const IDS = new Set(['userid', 'uploaderid', 'accountid', 'memberid', 'ownerid', 'buyerid', 'commenterid']);
const COUNTS = new Set(['comments', 'followers', 'readers', 'users']);
// What stands in for the owner's own (runner/personal.ts): never anyone's.
const STAND_IN = /^(?:<[a-z]+(?:-\d+)?>|1000000\d\d)$/;
const KEY = /"([A-Za-z_][A-Za-z0-9_-]{0,40})"\s*:\s*/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?!(?:png|jpe?g|gif|webp|avif|svg|js|css)\b)[A-Za-z]{2,}/g;
// An address on the internet: four numbers (not a version, `Name/1.2.3.4`), or a long one of hexadecimal groups. One of a
// network's own (10., 127., 169.254., 172.16–31., 192.168., 0.) says nothing of anyone.
const ADDRESS = /(?<![\w./-])(?!0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\w/-]|\.\d)|(?<![\w:])[23][0-9a-f]{3}(?::[0-9a-f]{1,4}){2,7}(?:::?[0-9a-f]{0,4})*(?![\w:])/gi;
// In a page's markup: a comment, by an element's own number (`id="comment_123"`, `data-comment-id="123"`), and a member, by a
// link to their page.
const COMMENT = /<[a-z][^>]*\s(?:id|name|data-[a-z-]*comment[a-z-]*)="(?:[^"]*comment[^"\d]*)?\d{1,}"/gi;
const MEMBER = /href="[^"]*\/(?:users?|profiles?|members?)\/[^"/?#{$][^"]*"/gi;
const TEXT = /\.(?:json|html|xml|js|txt)$/;

/** Whether the value written at `at` of `text` holds something: a text, a list or an object not empty, or a number. */
function holds(text: string, at: number, key: string): boolean {
  const rest = text.slice(at, at + 200);
  if (rest.startsWith('"')) {
    const value = /^"((?:[^"\\]|\\.)*)"/.exec(rest)?.[1]?.trim() ?? '';
    return value !== '' && !STAND_IN.test(value);
  }
  if (rest.startsWith('[')) return !/^\[\s*\]/.test(rest);
  // (A visitor's own answer may hold a user who is no one: a guest.)
  if (rest.startsWith('{')) return !/^\{\s*\}|^\{\s*"role"\s*:\s*"guest"/i.test(rest);
  if (/^-?\d/.test(rest)) return !COUNTS.has(key) && !STAND_IN.test(/^\d+/.exec(rest)?.[0] ?? '') && !/^0\b/.test(rest);
  return false;
}

/** What `text` says of people: each field found by its name, and `email`, with how many times. */
export function peopleIn(text: string, markup = false): Record<string, number> {
  const found: Record<string, number> = {};
  for (const match of text.matchAll(KEY)) {
    const key = match[1]!.toLowerCase().replace(/[_-]/g, '');
    if ((NAMES.has(key) || IDS.has(key)) && holds(text, match.index + match[0].length, key)) found[match[1]!] = (found[match[1]!] ?? 0) + 1;
  }
  if (markup) {
    const comments = (text.match(COMMENT) ?? []).filter((tag) => /comment/i.test(tag)).length, members = text.match(MEMBER)?.length ?? 0;
    if (comments) found['a comment on the page'] = comments;
    if (members) found['a link to a member'] = members;
  }
  const emails = text.match(EMAIL)?.length ?? 0;
  if (emails) found['an email address'] = (found['an email address'] ?? 0) + emails;
  const addresses = text.match(ADDRESS)?.length ?? 0;
  if (addresses) found['an internet address'] = addresses;
  return found;
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex');
const reviewedFile = (dir: string) => join(dir, 'reviewed.json');
const reviewed = (dir: string): Record<string, string> => (existsSync(reviewedFile(dir)) ? JSON.parse(readFileSync(reviewedFile(dir), 'utf8')) as Record<string, string> : {});

/** Each recording and exchange in `dir` that says something of people, with what, and the hash of what it holds. */
export function namingPeople(dir: string): { name: string; found: Record<string, number>; hash: string }[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).sort().flatMap((file) => {
    const kind = /^(.+)\.(recording|exchange)\.json$/.exec(file);
    if (!kind) return [];
    let text: string, markup = false;
    if (kind[2] === 'exchange') text = JSON.stringify((JSON.parse(readFileSync(join(dir, file), 'utf8')) as Exchange).answer);
    else {
      const body = (JSON.parse(readFileSync(join(dir, file), 'utf8')) as Recording).answer.body;
      if (!body || !TEXT.test(body) || !existsSync(join(dir, body))) return [];
      text = readFileSync(join(dir, body), 'utf8');
      markup = body.endsWith('.html');
    }
    const found = peopleIn(text, markup);
    return Object.keys(found).length ? [{ name: kind[1]!, found, hash: sha(text) }] : [];
  });
}
/** Those of namingPeople not reviewed as they are now. */
export function toReview(dir: string): { name: string; found: Record<string, number> }[] {
  const seen = reviewed(dir);
  return namingPeople(dir).filter((one) => seen[one.name] !== one.hash).map(({ name, found }) => ({ name, found }));
}
/** Marks every recording of `dir` that says something of people reviewed as it is now (`reviewed.json`), and gives their names. */
export function markReviewed(dir: string): string[] {
  const all = namingPeople(dir);
  if (all.length || existsSync(reviewedFile(dir))) writeFileSync(reviewedFile(dir), `${JSON.stringify(Object.fromEntries(all.map((one) => [one.name, one.hash])), null, 2)}\n`);
  return all.map((one) => one.name);
}
