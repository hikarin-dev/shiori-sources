import { test } from 'node:test';
import assert from 'node:assert/strict';
import { people, mergePeople } from '../people.ts';

const names = (v: unknown) => people(v)?.map((p) => p.name);

test('one text naming several people', () => {
  assert.deepEqual(names('Ann, Bo & Cy'), ['Ann', 'Bo', 'Cy']);
  assert.deepEqual(names('Ann / Bo'), ['Ann', 'Bo']);
  assert.deepEqual(names('アン・ボー'), ['アン・ボー'], 'a middle dot joins the parts of one name');
  assert.deepEqual(names('Ann; Bo'), ['Ann', 'Bo']);
  assert.deepEqual(names('Ann and Bo'), ['Ann', 'Bo']);
  assert.deepEqual(names('Ann × Bo'), ['Ann', 'Bo']);
  assert.deepEqual(names('アン、ボー'), ['アン', 'ボー']);
});

test('a letter x is part of a name, not a separator', () => {
  assert.deepEqual(names('Max x Rex'), ['Max x Rex']);
  assert.deepEqual(names('Alexandra'), ['Alexandra']);
  assert.deepEqual(names('Brandon'), ['Brandon']);
});

test('a list of texts, one name each, cleaned', () => {
  assert.deepEqual(names(['  Ann ', 'Bo\n', '', undefined, 'unknown', 'Ann']), ['Ann', 'Bo']);
});

test('roles are given to every name; no name twice', () => {
  assert.deepEqual(people('Ann, Bo, ann', ['art']), [{ name: 'Ann', roles: ['art'] }, { name: 'Bo', roles: ['art'] }]);
  assert.deepEqual(people('Ann'), [{ name: 'Ann' }]);
  assert.deepEqual(people('Ann', []), [{ name: 'Ann' }]);
});

test('none is undefined', () => {
  for (const v of [undefined, null, '', '  ', 'N/A', 'Unknown', [], [''], ' , & ', 42]) {
    assert.equal(people(v), undefined, String(v));
  }
});

test('mergePeople joins the roles of a name given twice', () => {
  const merged = mergePeople(people('Ann', ['story']), people('Ann, Bo', ['art']), undefined, people('Cy'));
  assert.deepEqual(merged, [{ name: 'Ann', roles: ['story', 'art'] }, { name: 'Bo', roles: ['art'] }, { name: 'Cy' }]);
  assert.deepEqual(mergePeople(people('Cy'), people('cy', ['translator'])), [{ name: 'Cy', roles: ['translator'] }]);
  assert.equal(mergePeople(undefined, []), undefined);
});

test('mergePeople leaves the lists it is given as they were', () => {
  const a = people('Ann', ['story'])!;
  mergePeople(a, people('Ann', ['art']));
  assert.deepEqual(a, [{ name: 'Ann', roles: ['story'] }]);
});
