// The scaffold, writing into a temporary folder: what it writes, what it refuses, and that what it writes
// can't pass as a finished source. Every title starts with the point it proves.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scaffold } from '../scaffold.ts';
import { lintPackage, PLACEHOLDER } from '../lint.ts';
import { manifestFaults } from '../host.ts';

const roots: string[] = [];
after(() => { for (const root of roots) rmSync(root, { recursive: true, force: true }); });
const fresh = () => { const root = mkdtempSync(join(tmpdir(), 'scaffold-')); roots.push(root); return root; };

test('S1.2 a scaffold writes the manifest, options.json, source.ts, capture.ts, an empty cases/ and NOTES.md, and nothing else', () => {
  const root = fresh();
  const written = scaffold(root, 'sample', { kind: 'series' });
  assert.deepEqual(written, ['packages/sample/manifest.json', 'packages/sample/options.json', 'packages/sample/source.ts', 'packages/sample/capture.ts', 'packages/sample/cases/', 'packages/sample/NOTES.md']);
  const dir = join(root, 'packages', 'sample');
  assert.deepEqual(readdirSync(dir).sort(), ['NOTES.md', 'capture.ts', 'cases', 'manifest.json', 'options.json', 'source.ts']);
  assert.deepEqual(readdirSync(join(dir, 'cases')), []);
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  assert.equal(manifest.id, 'sample');
  assert.equal(manifest.kind, 'series');
  assert.ok(manifest.refs.chapter, 'a series has a chapter\'s ref rule to fill');
  const notes = readFileSync(join(dir, 'NOTES.md'), 'utf8');
  assert.match(notes, /^## References$/m);
  assert.match(notes, /^## What's odd$/m);
});

test('S1.6 a scaffold refuses an id that is not valid, and one that is there already', () => {
  const root = fresh();
  for (const id of ['', 'A', 'Sample', '-sample', 'sam ple', 'sam_ple', 'x', 'a'.repeat(64)]) {
    assert.throws(() => scaffold(root, id, { kind: 'works' }), /isn't an id/, id);
  }
  scaffold(root, 'sample', { kind: 'works' });
  assert.throws(() => scaffold(root, 'sample', { kind: 'works' }), /there already/);
  assert.throws(() => scaffold(root, 'other', { kind: 'many' as never }), /isn't a kind/);
  assert.equal(existsSync(join(root, 'packages', 'other')), false);
});

test('S1.5 notes written while researching, before the scaffold, are kept as they are', () => {
  const root = fresh();
  mkdirSync(join(root, 'packages', 'sample'), { recursive: true });
  writeFileSync(join(root, 'packages', 'sample', 'NOTES.md'), '# sample\n\n## References\n\n- Its docs: https://example.org/docs\n');
  const written = scaffold(root, 'sample', { kind: 'works' });
  assert.ok(!written.includes('packages/sample/NOTES.md'));
  assert.match(readFileSync(join(root, 'packages', 'sample', 'NOTES.md'), 'utf8'), /example\.org\/docs/);
});

test('S1.1 a fresh scaffold\'s manifest is strict JSON that fails the schema until it is filled in', () => {
  const root = fresh();
  scaffold(root, 'sample', { kind: 'works' });
  const text = readFileSync(join(root, 'packages', 'sample', 'manifest.json'), 'utf8');
  const faults = manifestFaults(JSON.parse(text));
  for (const field of ['home', 'icon', 'adult', 'languages[0]', 'hosts[0]', 'pace.basis.from', 'lists[0]']) {
    assert.ok(faults.some((f) => f.at === field), `${field} is still to fill`);
  }
  assert.ok(text.split(PLACEHOLDER).length > 8, 'each value to give says so');
});

test('S1.2 S1.5 a fresh scaffold fails the lint until it is filled in, and its code breaks no rule of its own', () => {
  const root = fresh();
  scaffold(root, 'sample', { kind: 'both' });
  const dir = join(root, 'packages', 'sample');
  const found = lintPackage(dir);
  assert.deepEqual([...new Set(found.map((f) => `${f.point} ${f.file}`))].sort(), ['S1.2 capture.ts', 'S1.2 manifest.json', 'S1.2 options.json', 'S1.2 source.ts', 'S1.5 NOTES.md']);
  // The source's calls fail as `changed` until they're written: once their messages are, it's clean.
  const source = join(dir, 'source.ts');
  writeFileSync(source, readFileSync(source, 'utf8').replaceAll(`${PLACEHOLDER}: `, ''));
  const capture = join(dir, 'capture.ts');
  writeFileSync(capture, readFileSync(capture, 'utf8').replaceAll(`${PLACEHOLDER}: `, ''));
  assert.deepEqual(lintPackage(dir).filter((f) => f.file.endsWith('.ts')), []);
  assert.match(readFileSync(source, 'utf8'), /list: async \(\) => fail\('changed'/);
});

test('S10.1 a site of a family is scaffolded as a manifest naming its family, with no source.ts', () => {
  const root = fresh();
  assert.throws(() => scaffold(root, 'sample', { kind: 'works', family: 'kin' }), /no family "kin"/);
  mkdirSync(join(root, 'families', 'kin'), { recursive: true });
  writeFileSync(join(root, 'families', 'kin', 'family.json'), JSON.stringify({ kind: 'works' }));
  const written = scaffold(root, 'sample', { kind: 'works', family: 'kin' });
  assert.ok(!written.some((f) => f.endsWith('.ts')));
  const manifest = JSON.parse(readFileSync(join(root, 'packages', 'sample', 'manifest.json'), 'utf8'));
  assert.equal(manifest.family, 'kin');
  assert.equal(manifest.kind, undefined, 'the family\'s kind is taken as it is');
  const found = lintPackage(join(root, 'packages', 'sample'));
  assert.deepEqual([...new Set(found.map((f) => `${f.point} ${f.file}`))].sort(), ['S1.2 manifest.json', 'S1.2 options.json', 'S1.5 NOTES.md']);
});
