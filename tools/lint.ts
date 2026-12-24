// tools/lint.ts — a package's authored files read as text, and what they break of the points the lint proves
// (points.json, proof "lint"): the files it holds, what its code reaches for, the headers it sets, text run as
// code, cookies and keys, its site page's routes, what may be a copy of a site's own client, and its notes.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { parse } from 'acorn';
import { SOURCE_HEADERS, withFamily, type Json } from './host.ts';

/** One thing a file breaks. `review`: it fails nothing and waits for no one: what looks carried from a site's client, listed (S5.2). */
export interface LintFinding { point: string; file: string; line?: number; says: string; review?: true }

/** What the scaffold leaves where the author has yet to write something. Any left is unfinished. */
export const PLACEHOLDER = 'TODO(scaffold)';

// ── What a file may reach for ──

// Ways to send something out of the frame or the page (S4.1). S1.3 names them too.
const SENDS = ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'RTCPeerConnection',
  'webkitRTCPeerConnection', 'RTCDataChannel', 'Image', 'Audio', 'open', 'importScripts', 'sendBeacon'];
const WAITS = ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'setImmediate', 'requestAnimationFrame',
  'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'scheduler'];
const KEEPS = ['localStorage', 'sessionStorage', 'indexedDB', 'caches', 'cookieStore', 'showOpenFilePicker', 'showSaveFilePicker',
  'showDirectoryPicker'];
// The site's own storage, which `page.ts` may read in the site's page (a token the site's check left there) and never
// write: `getItem(…)`, `key(…)` and `length` alone.
const SITE_STORAGE = ['localStorage', 'sessionStorage'];
const STORAGE_READS = ['getItem', 'key', 'length'];
// A host's own: an extension's, a desktop app's, Node's, or the browser's beyond what the frame offers.
const HOSTED = ['chrome', 'browser', 'process', 'require', 'module', 'exports', '__dirname', '__filename', 'Deno', 'Bun', 'Worker',
  'SharedWorker', 'BroadcastChannel', 'MessageChannel', 'OffscreenCanvas', 'createImageBitmap', 'Notification', 'alert', 'confirm',
  'prompt'];
// The page's own messages: a source's frame has none to use, and `page.ts` answers only over its channel.
const MESSAGES = ['postMessage', 'addEventListener', 'removeEventListener', 'onmessage'];
// The global object and the page around it. `page.ts` lives in the site's page and may use them.
const GLOBAL = ['globalThis', 'window', 'self', 'parent', 'top', 'frames', 'opener', 'document', 'location', 'navigator'];
const EVALS = ['eval', 'Function', 'WebAssembly'];

const CREDENTIAL_HEADERS = ['cookie', 'set-cookie', 'authorization', 'proxy-authorization'];
const CREDENTIAL = /^(?:password|passwd|pwd|cookie|api[-_]?key|access[-_]?token|auth[-_]?token|session[-_]?id|secret)$/i;
const CREDENTIAL_PARAM = /[?&](?:password|passwd|pwd|api[-_]?key|access[-_]?token|auth[-_]?token|session[-_]?id)=/i;

// What looks like a copy of a site's client (S5.2): a table of numbers this long, this many bit operations in
// one function, and text this long and this varied.
const TABLE = 32;
const BITS = 24;
const KEY_LENGTH = 24;
const KEY_ENTROPY = 4;

const says = {
  sends: (name: string) => `"${name}" sends something out: every request goes through h.fetch, h.picture, h.page or h.tell`,
  waits: (name: string) => `"${name}" waits: a source never waits, the library schedules everything`,
  keeps: (name: string) => `"${name}" keeps something: a source keeps nothing, bar h.cache`,
  storage: (name: string) => `uses "${name}" other than to read it: page.ts reads the site's own storage (getItem, key, length) and never writes it`,
  hosted: (name: string) => `"${name}" is a host's: a source reaches nothing but its handles and the helpers`,
  global: (name: string) => `"${name}" reaches past the frame: a source has its handles and nothing else`,
  evals: (name: string) => `"${name}" runs text as code: a source reads the values it needs out of a script as text`,
  messages: (name: string) => `"${name}" uses the page's own messages: page.ts answers only over the channel it is handed`,
  listens: (name: string) => `"${name}" listens to the page: capture.ts is asked, and only reads the page as it stands`,
};

// ── Reading code ──

/** A node of the tree acorn reads, loosely typed: the lint reads many kinds of node by their fields. */
interface N { type: string; start: number; end: number; loc?: { start: { line: number } }; [field: string]: any }
interface At { node: N; path: N[] }
interface Code { program: N; nodes: At[]; free: At[] }

const SCOPES = new Set(['Program', 'BlockStatement', 'StaticBlock', 'ForStatement', 'ForInStatement', 'ForOfStatement',
  'SwitchStatement', 'CatchClause', 'FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ClassExpression']);
const FUNCTIONS = new Set(['Program', 'FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const isNode = (value: unknown): value is N => !!value && typeof value === 'object' && typeof (value as N).type === 'string';
const nearest = (path: N[], kinds: Set<string>): N => path.findLast((node) => kinds.has(node.type))!;
const lineOf = (node: N) => node.loc?.start.line;

/** The file's types taken out as Node does, then its tree: every node with its ancestors, and each name it uses that it never declares. */
function readCode(text: string): Code {
  const program = parse(stripTypeScriptTypes(text, { mode: 'strip' }), { ecmaVersion: 'latest', sourceType: 'module', locations: true }) as unknown as N;
  const declared = new Map<N, Set<string>>();
  const nodes: At[] = [], used: At[] = [];
  const declare = (scope: N, name: string) => { if (!declared.has(scope)) declared.set(scope, new Set()); declared.get(scope)!.add(name); };

  // A name bound by a pattern lands in `into`. An assignment's target (`into` null) declares nothing.
  const bind = (node: N, path: N[], into: N | null): void => {
    if (node.type === 'Identifier') { if (into) declare(into, node.name); }
    else if (node.type === 'ObjectPattern') {
      for (const p of node.properties) {
        if (p.type === 'RestElement') bind(p.argument, path, into);
        else { if (p.computed) visit(p.key, path); bind(p.value, path, into); }
      }
    } else if (node.type === 'ArrayPattern') { for (const e of node.elements) if (e) bind(e, path, into); }
    else if (node.type === 'RestElement') bind(node.argument, path, into);
    else if (node.type === 'AssignmentPattern') { bind(node.left, path, into); visit(node.right, path); }
    else visit(node, path);
  };
  const visit = (node: N, path: N[]): void => {
    nodes.push({ node, path });
    const here = [...path, node];
    switch (node.type) {
      case 'Identifier': used.push({ node, path }); return;
      case 'VariableDeclaration': {
        const into = nearest(here, node.kind === 'var' ? FUNCTIONS : SCOPES);
        for (const d of node.declarations) { bind(d.id, here, into); if (d.init) visit(d.init, here); }
        return;
      }
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression':
        if (node.id) declare(node.type === 'FunctionDeclaration' ? nearest(path, SCOPES) : node, node.id.name);
        for (const p of node.params) bind(p, here, node);
        visit(node.body, here);
        return;
      case 'ClassDeclaration': case 'ClassExpression':
        if (node.id) declare(node.type === 'ClassDeclaration' ? nearest(path, SCOPES) : node, node.id.name);
        if (node.superClass) visit(node.superClass, here);
        visit(node.body, here);
        return;
      case 'CatchClause': if (node.param) bind(node.param, here, node); visit(node.body, here); return;
      case 'ImportDeclaration': for (const s of node.specifiers) declare(program, s.local.name); return;
      case 'AssignmentExpression': bind(node.left, here, null); visit(node.right, here); return;
      case 'ForInStatement': case 'ForOfStatement':
        if (node.left.type === 'VariableDeclaration') visit(node.left, here); else bind(node.left, here, null);
        visit(node.right, here); visit(node.body, here);
        return;
      case 'MemberExpression': visit(node.object, here); if (node.computed) visit(node.property, here); return;
      case 'Property': case 'MethodDefinition': case 'PropertyDefinition':
        if (node.computed) visit(node.key, here);
        if (node.value) visit(node.value, here);
        return;
      case 'LabeledStatement': visit(node.body, here); return;
      case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': case 'ExportAllDeclaration': return;
      case 'ExportNamedDeclaration':
        if (node.declaration) visit(node.declaration, here);
        if (!node.source) for (const s of node.specifiers) visit(s.local, here);
        return;
    }
    for (const [field, value] of Object.entries(node)) {
      if (field === 'loc') continue;
      if (Array.isArray(value)) { for (const v of value) if (isNode(v)) visit(v, here); }
      else if (isNode(value)) visit(value, here);
    }
  };
  visit(program, []);
  const free = used.filter(({ node, path }) => !path.some((scope) => declared.get(scope)?.has(node.name)));
  return { program, nodes, free };
}

const nameOf = (node: N | undefined): string | undefined =>
  !node ? undefined : node.type === 'Identifier' ? node.name : node.type === 'Literal' && typeof node.value === 'string' ? node.value : undefined;
/** A member's name, written `.name` or `['name']`. */
const memberName = (node: N): string | undefined => (node.computed ? (node.property.type === 'Literal' ? nameOf(node.property) : undefined) : nameOf(node.property));
/** A property's key, where it's written out. */
const keyOf = (node: N): string | undefined => (node.computed ? (node.key.type === 'Literal' ? nameOf(node.key) : undefined) : nameOf(node.key));
const stringOf = (node: N): string | undefined =>
  node.type === 'Literal' && typeof node.value === 'string' ? node.value
    : node.type === 'TemplateLiteral' ? node.quasis.map((q: N) => q.value.cooked ?? q.value.raw).join(' ') : undefined;

function entropy(text: string): number {
  const counts = new Map<string, number>();
  for (const ch of text) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let bits = 0;
  for (const n of counts.values()) bits -= (n / text.length) * Math.log2(n / text.length);
  return bits;
}
/** A run of text that reads as a key: long hex, or long, varied text of letters in both cases and digits. */
function keyIn(text: string): string | undefined {
  return text.match(new RegExp(`[A-Za-z0-9+/_-]{${KEY_LENGTH},}={0,2}`, 'g'))?.find((run) =>
    (/^[0-9a-f]{32,}$/i.test(run) && /\d/.test(run) && /[a-f]/i.test(run))
    || (/[a-z]/.test(run) && /[A-Z]/.test(run) && /\d/.test(run) && entropy(run) >= KEY_ENTROPY));
}

// ── One code file ──

type Push = (point: string | string[], says: string, line?: number, review?: true) => void;
interface Pages { name: string; run?: string; routes?: string[] }
interface CodeContext {
  /** `frame` for source.ts and site.ts, which run in the walled frame; `page` for page.ts, in the site's page; `shown` for capture.ts, which only reads that page. */
  where: 'frame' | 'page' | 'shown';
  file: string;                    // its absolute path, to read its imports against
  helpers: string;                 // lib/index.ts, the one file a package imports
  opens?: 'defineSource' | 'defineSite' | 'defineCapture';
  secrets: Set<string>;
  pages: Pages[];
}

function lintCode(text: string, c: CodeContext, push: Push): void {
  let code: Code;
  try { code = readCode(text); } catch (thrown) {
    const e = thrown as Error & { loc?: { line: number } };
    push('S1.2', `can't be read as TypeScript Node runs as it stands: ${e.message.split('\n')[0]}`, e.loc?.line);
    return;
  }
  const frame = c.where === 'frame';

  // `node` (the name, or the global object's member that names it), at `path`, read and nothing more: `.getItem(…)`,
  // `.key(…)`, `.length` not assigned to.
  const onlyRead = (node: N, path: N[]) => {
    const member = path.at(-1), use = path.at(-2);
    if (member?.type !== 'MemberExpression' || member.object !== node) return false;
    const name = memberName(member);
    if (!name || !STORAGE_READS.includes(name)) return false;
    if (name === 'length') return !(use?.type === 'AssignmentExpression' && use.left === member) && use?.type !== 'UpdateExpression';
    return use?.type === 'CallExpression' && use.callee === member;
  };
  // Names used and never declared: the globals the file reaches for. `at`: where the name is used, for what page.ts may read.
  const reach = (name: string, line?: number, at?: At) => {
    if (c.where === 'page' && SITE_STORAGE.includes(name)) { if (!at || !onlyRead(at.node, at.path)) push('S1.3', says.storage(name), line); }
    else if (SENDS.includes(name)) push(['S4.1', 'S1.3'], says.sends(name), line);
    else if (WAITS.includes(name)) push('S1.3', says.waits(name), line);
    else if (KEEPS.includes(name)) push(name === 'cookieStore' ? ['S1.3', 'S7.3'] : 'S1.3', says.keeps(name), line);
    else if (EVALS.includes(name)) push(['S4.5', 'S1.3'], says.evals(name), line);
    else if (HOSTED.includes(name)) push('S1.3', says.hosted(name), line);
    else if (MESSAGES.includes(name)) push(c.where === 'page' ? 'S5.1' : 'S1.3', c.where === 'page' ? says.messages(name) : says.hosted(name), line);
    else if (frame && GLOBAL.includes(name)) push(['S4.1', 'S1.3'], says.global(name), line);
  };
  const free = new Set(code.free.map((at) => at.node));
  for (const at of code.free) reach(at.node.name, lineOf(at.node), at);

  const bits = new Map<N, number>();
  for (const { node, path } of code.nodes) {
    const line = lineOf(node);
    switch (node.type) {
      case 'ImportDeclaration': case 'ExportNamedDeclaration': case 'ExportAllDeclaration': {
        const from = node.source?.value;
        if (typeof from !== 'string') break;
        if (!/^\.\.?\//.test(from)) push('S1.3', `imports "${from}": a source reaches nothing but its handles and the helpers`, line);
        else if (resolve(dirname(c.file), from) !== c.helpers) push('S1.2', `imports "${from}": the code is one module, and imports only the helpers (lib/index.ts)`, line);
        break;
      }
      case 'ImportExpression': push(['S1.3', 'S4.1'], 'imports at run time: a source loads no code', line); break;
      case 'MetaProperty': if (node.meta.name === 'import') push('S1.3', 'reads import.meta, which is a host\'s', line); break;
      case 'MemberExpression': {
        const name = memberName(node);
        if (!name) break;
        const parent = path.at(-1);
        if (name === 'cookie') push('S7.3', 'reaches a cookie: a source never reads or sends one', line);
        else if (name === 'constructor') push(['S4.5', 'S1.3'], 'reads ".constructor", a way to make code out of text', line);
        else if (name === 'sendBeacon') push(['S4.1', 'S1.3'], says.sends(name), line);
        else if (name === 'subtle') push('S5.2', 'uses crypto.subtle: is this a site\'s signer, copied?', line, true);
        else if (CREDENTIAL_HEADERS.includes(name.toLowerCase()) && node.computed) push('S7.3', `reads the header "${name}": a source never reads a cookie or a key`, line);
        // In the page, the global object's own members are the same globals by another name.
        if (!frame && node.object.type === 'Identifier' && free.has(node.object) && GLOBAL.includes(node.object.name)) {
          if (c.where === 'page' && (name === 'onmessage' || name === 'postMessage')) push('S5.1', says.messages(name), line);
          else if (c.where === 'shown' || (name !== 'addEventListener' && name !== 'removeEventListener')) reach(name, line, { node, path });
        }
        if ((name === 'addEventListener' || name === 'removeEventListener') && parent?.type === 'CallExpression' && parent.callee === node) {
          const event = nameOf(parent.arguments[0]);
          if (c.where === 'shown') push('S1.3', says.listens(name), line);
          else if (event === undefined || event === 'message') push(frame ? 'S1.3' : 'S5.1', says.messages(name), line);
        }
        break;
      }
      case 'CallExpression': {
        const callee = node.callee;
        const name = callee.type === 'Identifier' ? callee.name : callee.type === 'MemberExpression' ? memberName(callee) : undefined;
        const first = node.arguments[0] ? nameOf(node.arguments[0]) : undefined;
        if (name === 'setting' && first !== undefined && c.secrets.has(first)) push('S7.3', `asks for the secret setting "${first}": the gate sends a key, and no source reads one`, line);
        if ((name === 'set' || name === 'append') && first !== undefined && CREDENTIAL.test(first)) push('S7.3', `sets "${first}": a source never sends a password, a cookie or a key`, line);
        if (frame && name === 'fetch') {
          const headers = node.arguments[1]?.type === 'ObjectExpression' ? node.arguments[1].properties.find((p: N) => p.type === 'Property' && keyOf(p) === 'headers') : undefined;
          if (headers && headers.value.type !== 'ObjectExpression') push('S4.2', 'sets its headers from a value: they are written out where they are set, so the lint can read them', line);
        }
        break;
      }
      case 'Property': {
        const key = keyOf(node);
        if (frame && key === 'headers' && node.value.type === 'ObjectExpression') {
          for (const h of node.value.properties as N[]) {
            const header = h.type === 'Property' ? keyOf(h) : undefined;
            if (header === undefined) push('S4.2', 'names its headers in full, so the lint can read them', lineOf(h));
            else if (!(SOURCE_HEADERS as readonly string[]).includes(header.toLowerCase())) {
              push('S4.2', `sets the header "${header}": a source sets only accept, x-requested-with and range`, lineOf(h));
              if (CREDENTIAL_HEADERS.includes(header.toLowerCase())) push('S7.3', `sends "${header}": the gate attaches the session and the key, never a source`, lineOf(h));
            }
          }
        }
        if ((key === 'form' || key === 'json') && node.value.type === 'ObjectExpression') {
          for (const p of node.value.properties as N[]) {
            const field = p.type === 'Property' ? keyOf(p) : undefined;
            if (field !== undefined && CREDENTIAL.test(field)) push('S7.3', `sends "${field}": a source never sends a password, a cookie or a key`, lineOf(p));
          }
        }
        break;
      }
      case 'Literal': case 'TemplateLiteral': {
        const text = stringOf(node);
        if (text === undefined) break;
        if (CREDENTIAL_PARAM.test(text)) push('S7.3', 'sends a password, a session or a key as a parameter: a source never does', line);
        const key = keyIn(text);
        if (key) push('S5.2', `holds text that looks like a key (${key.slice(0, 12)}…): is it copied out of a site's code?`, line, true);
        break;
      }
      case 'ArrayExpression': case 'ObjectExpression': {
        const values: (N | null)[] = node.type === 'ArrayExpression' ? node.elements : node.properties.map((p: N) => (p.type === 'Property' ? p.value : null));
        const isNumber = (v: N | null) => !!v && (v.type === 'Literal' && typeof v.value === 'number'
          || v.type === 'UnaryExpression' && v.operator === '-' && v.argument.type === 'Literal' && typeof v.argument.value === 'number');
        if (values.length >= TABLE && values.every(isNumber)) push('S5.2', `holds a table of ${values.length} numbers: is it copied out of a site's code?`, line, true);
        break;
      }
      case 'BinaryExpression': case 'AssignmentExpression': case 'UnaryExpression':
        if (/^(?:\^|<<|>>>?|&|\|)=?$|^~$/.test(node.operator)) {
          const owner = nearest(path, FUNCTIONS);
          bits.set(owner, (bits.get(owner) ?? 0) + 1);
        }
        break;
    }
  }
  for (const [owner, count] of bits) {
    if (count >= BITS) push('S5.2', `does ${count} bit operations in one function: is it a site's hash, cipher or decoder, copied?`, lineOf(owner), true);
  }

  // The module's shape (S1.2).
  const body = code.program.body as N[];
  if (c.opens) {
    const exported = body.find((s) => s.type === 'ExportDefaultDeclaration')?.declaration as N | undefined;
    const opens = !!exported && (exported.type === 'CallExpression' && nameOf(exported.callee) === c.opens
      || FUNCTIONS.has(exported.type));
    if (!opens) push('S1.2', `has no default export of its open: it's \`export default ${c.opens}(${c.where === 'shown' ? 'at' : '(h, site)'} => …)\``);
  }
  if (c.where === 'page') lintRoutes(code, body, c.pages, push);
}

/** S5.1, as far as text tells: each page's function is exported, it names the routes listed, and it serves no other. */
function lintRoutes(code: Code, body: N[], pages: Pages[], push: Push): void {
  const exported = new Set<string>();
  for (const s of body) {
    if (s.type !== 'ExportNamedDeclaration') continue;
    const d = s.declaration as N | null;
    if (d?.id) exported.add(d.id.name);
    for (const v of d?.declarations ?? []) if (v.id.type === 'Identifier') exported.add(v.id.name);
    for (const spec of s.specifiers ?? []) { const name = nameOf(spec.exported); if (name) exported.add(name); }
  }
  const running = pages.filter((p) => p.run);
  for (const page of running) if (!exported.has(page.run!)) push('S5.1', `doesn't export "${page.run}", which the page "${page.name}" runs`);
  for (const name of exported) if (!running.some((p) => p.run === name)) push('S5.1', `exports "${name}", which no page of the manifest runs`);

  const listed = new Set(running.flatMap((p) => p.routes ?? []));
  const named = new Set<string>();
  for (const { node } of code.nodes) {
    if (node.type === 'Literal' && typeof node.value === 'string') named.add(node.value);
    if (node.type === 'Property' || node.type === 'MethodDefinition') { const key = keyOf(node); if (key) named.add(key); }
  }
  for (const page of running) for (const route of page.routes ?? []) if (!named.has(route)) push('S5.1', `never names the route "${route}" that the page "${page.name}" lists`);

  // A route it tells apart by name must be one the manifest lists.
  const isRoute = (node: N) => /^route$/i.test(node.type === 'Identifier' ? node.name : node.type === 'MemberExpression' ? memberName(node) ?? '' : '');
  const served = (literal: N | null | undefined) => {
    const route = literal ? nameOf(literal) : undefined;
    if (literal?.type === 'Literal' && route !== undefined && !listed.has(route)) push('S5.1', `serves the route "${route}", which the manifest doesn't list`, lineOf(literal));
  };
  for (const { node } of code.nodes) {
    if (node.type === 'SwitchStatement' && isRoute(node.discriminant)) for (const k of node.cases) served(k.test);
    if (node.type === 'BinaryExpression' && /^[!=]==?$/.test(node.operator)) {
      if (isRoute(node.left)) served(node.right);
      else if (isRoute(node.right)) served(node.left);
    }
  }
}

// ── The notes (S1.5) ──

function lintNotes(text: string, cited: string[], push: Push): void {
  const lines = text.split(/\r?\n/);
  const at = lines.findIndex((l) => /^#{1,6}\s+references?\b/i.test(l));
  if (at < 0) { push('S1.5', 'has no "References" heading, under which each reference is named with its address'); return; }
  const level = /^#+/.exec(lines[at]!)![0].length;
  let end = lines.findIndex((l, i) => i > at && (/^(#{1,6})\s/.exec(l)?.[1]?.length ?? 7) <= level);
  if (end < 0) end = lines.length;

  const entries: { line: number; text: string }[] = [];
  for (let i = at + 1; i < end; i++) {
    const l = lines[i]!;
    if (/^(?:[-*+]|\d+[.)])\s+/.test(l)) entries.push({ line: i + 1, text: l });
    else if (entries.length && l.trim()) entries.at(-1)!.text += `\n${l}`;
  }
  if (!entries.length) push('S1.5', 'names no reference under "References": one to a list item, each with its address', at + 1);
  for (const e of entries) if (!/https?:\/\/\S/.test(e.text)) push('S1.5', 'names a reference without its address', e.line);
  const section = lines.slice(at, end).join('\n');
  for (const url of cited) if (!section.includes(url)) push('S1.5', `the manifest gives ${url} as the basis of its pace, and the references don't name it`);
}

// ── A package ──

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v);
const asList = (v: unknown): Loose[] => (Array.isArray(v) ? v.filter(isObject) : []);

/** Every finding for one package, `packages/<id>`, or for a family's folder, `families/<family>`. */
export function lintPackage(dir: string): LintFinding[] {
  dir = resolve(dir);
  const root = resolve(dir, '..', '..');
  const found: LintFinding[] = [];
  const pusher = (file: string): Push => (point, says, line, review) => {
    for (const p of Array.isArray(point) ? point : [point]) {
      found.push({ point: p, file, ...(line !== undefined ? { line } : {}), says, ...(review ? { review } : {}) });
    }
  };
  const has = (name: string) => existsSync(join(dir, name));
  const isFamily = has('family.json');
  const manifestFile = isFamily ? 'family.json' : 'manifest.json';

  // The manifest, read only for what the code is held to. Its schema is checked elsewhere.
  const readJson = (file: string, push: Push): Loose | undefined => {
    try {
      const value = JSON.parse(readFileSync(file, 'utf8')) as unknown;
      if (isObject(value)) return value;
      push('S1.2', 'is a JSON object');
    } catch (thrown) { push('S1.2', `isn't strict JSON: ${(thrown as Error).message}`); }
    return undefined;
  };
  let manifest: Loose = {};
  if (has(manifestFile)) manifest = readJson(join(dir, manifestFile), pusher(manifestFile)) ?? {};
  const family = !isFamily && typeof manifest.family === 'string' ? manifest.family : undefined;
  const familyDir = family ? join(root, 'families', family) : undefined;
  if (familyDir) {
    if (!existsSync(join(familyDir, 'family.json'))) pusher(manifestFile)('S1.2', `names the family "${family}", and families/${family}/family.json isn't there`);
    else {
      const shared = readJson(join(familyDir, 'family.json'), pusher(`../../families/${family}/family.json`));
      if (shared) manifest = withFamily(manifest as Record<string, Json>, shared as Record<string, Json>) as Loose;
    }
  }
  const pages: Pages[] = asList(manifest.pages).map((p) => ({
    name: String(p.name), ...(typeof p.run === 'string' ? { run: p.run } : {}),
    ...(Array.isArray(p.routes) ? { routes: p.routes.filter((r): r is string => typeof r === 'string') } : {}),
  }));
  const runs = pages.some((p) => p.run);
  const settings = asList(manifest.settings);
  const auth = isObject(manifest.auth) && isObject(manifest.auth.key) ? manifest.auth.key : undefined;
  const secrets = new Set([...settings.filter((s) => s.kind === 'secret').map((s) => String(s.id)), ...(typeof auth?.setting === 'string' ? [auth.setting] : [])]);

  // The files (S1.2).
  const files: Record<string, { needed: boolean; dir?: true } | string> = isFamily
    ? { 'family.json': { needed: true }, 'source.ts': { needed: true }, 'cases': { needed: true, dir: true }, 'NOTES.md': { needed: false },
      'capture.ts': { needed: false },
      'page.ts': runs ? { needed: true } : 'page.ts is for a family whose pages run a function',
      'manifest.json': 'a family holds family.json; each of its sites is a package with its own manifest.json',
      'site.ts': 'site.ts is a site\'s own, in its package', 'live.json': 'live.json is a site\'s own: a family\'s pass proves nothing about a site' }
    : {
      'manifest.json': { needed: true }, 'NOTES.md': { needed: true }, 'options.json': { needed: true }, 'live.json': { needed: false }, 'bench.json': { needed: false },
      'cases': { needed: !family, dir: true },
      'source.ts': family ? `a site of a family has no source.ts of its own: the family's code is in families/${family}/` : { needed: true },
      'site.ts': family ? { needed: false } : 'site.ts is for a site of a family',
      'capture.ts': { needed: false },
      'page.ts': runs ? { needed: !(familyDir && existsSync(join(familyDir, 'page.ts'))) } : 'page.ts is for a source whose manifest declares pages that run a function',
    };
  const entries = existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : [];
  for (const entry of entries) {
    const rule = files[entry.name];
    const push = pusher(entry.isDirectory() ? `${entry.name}/` : entry.name);
    if (rule === undefined) push('S1.2', `${entry.name} isn't a file a package holds (package.md, What a package is)`);
    else if (typeof rule === 'string') push('S1.2', rule);
    else if (!!rule.dir !== entry.isDirectory()) push('S1.2', `${entry.name} is ${rule.dir ? 'a folder' : 'a file'}`);
  }
  for (const [name, rule] of Object.entries(files)) {
    if (typeof rule !== 'string' && rule.needed && !entries.some((e) => e.name === name)) {
      pusher(rule.dir ? `${name}/` : name)('S1.2', `${name}${rule.dir ? '/' : ''} is needed`);
      if (name === 'NOTES.md') pusher(name)('S1.5', 'NOTES.md names each reference the source was researched from, and it isn\'t there');
    }
  }

  // The code.
  const helpers = join(root, 'lib', 'index.ts');
  const code: [string, CodeContext['where'], CodeContext['opens']][] = [
    ['source.ts', 'frame', 'defineSource'], ['site.ts', 'frame', 'defineSite'], ['page.ts', 'page', undefined], ['capture.ts', 'shown', 'defineCapture']];
  for (const [name, where, opens] of code) {
    if (!has(name) || typeof files[name] === 'string') continue;
    lintCode(readFileSync(join(dir, name), 'utf8'), { where, file: join(dir, name), helpers, ...(opens ? { opens } : {}), secrets, pages }, pusher(name));
  }

  // The notes.
  if (has('NOTES.md')) {
    const cited = [manifest.pace, ...asList(manifest.buckets)].flatMap((p) => {
      const basis = isObject(p) && isObject(p.basis) ? p.basis : undefined;
      return basis && (basis.from === 'published' || basis.from === 'reference') && typeof basis.url === 'string' ? [basis.url] : [];
    });
    lintNotes(readFileSync(join(dir, 'NOTES.md'), 'utf8'), cited, pusher('NOTES.md'));
  }

  // What the scaffold left to fill.
  for (const name of [manifestFile, 'source.ts', 'site.ts', 'page.ts', 'capture.ts', 'options.json', 'NOTES.md']) {
    if (!has(name)) continue;
    const lines = readFileSync(join(dir, name), 'utf8').split('\n');
    const left = lines.filter((l) => l.includes(PLACEHOLDER)).length;
    if (left) pusher(name)(name === 'NOTES.md' ? 'S1.5' : 'S1.2', `still holds ${left} of the scaffold's placeholders (${PLACEHOLDER}): fill each in`, lines.findIndex((l) => l.includes(PLACEHOLDER)) + 1);
  }
  return found;
}

/**
 * The calls a site's `site.ts` replaces (S10.1), read from it as written: the keys of the object its `defineSite`
 * function answers, as an expression or the last `return` of its body. Empty where it has no `site.ts`; null where the
 * calls can't be read that way (a spread, a computed key, an answer that isn't an object written out).
 */
export function siteReplaces(dir: string): string[] | null {
  const file = join(dir, 'site.ts');
  if (!existsSync(file)) return [];
  let program: N;
  try { program = readCode(readFileSync(file, 'utf8')).program; } catch { return null; }
  const exported = program.body.find((node: N) => node.type === 'ExportDefaultDeclaration')?.declaration as N | undefined;
  const open = exported?.type === 'CallExpression' && nameOf(exported.callee) === 'defineSite' ? exported.arguments[0] as N | undefined : undefined;
  if (!open || (open.type !== 'ArrowFunctionExpression' && open.type !== 'FunctionExpression')) return null;
  const answer = open.body.type === 'BlockStatement' ? (open.body.body as N[]).findLast((node) => node.type === 'ReturnStatement')?.argument as N | undefined : open.body;
  if (answer?.type !== 'ObjectExpression') return null;
  const keys = (answer.properties as N[]).map((p) => (p.type === 'Property' ? keyOf(p) : undefined));
  return keys.every((key): key is string => key !== undefined) ? keys : null;
}

/**
 * A package's findings and, for a site of a family, its family's folder's too, named from the package's folder: the
 * family's code is the site's own as much as anything in its package.
 */
export function lintSite(dir: string): LintFinding[] {
  dir = resolve(dir);
  let family: unknown;
  try { family = (JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Loose).family; } catch { family = undefined; }
  const familyDir = typeof family === 'string' ? resolve(dir, '..', '..', 'families', family) : undefined;
  if (!familyDir || !existsSync(join(familyDir, 'family.json'))) return lintPackage(dir);
  return [...lintPackage(dir), ...lintPackage(familyDir).map((f) => ({ ...f, file: `../../families/${String(family)}/${f.file}` }))];
}
