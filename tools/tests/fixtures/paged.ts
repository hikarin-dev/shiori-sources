// fixtures/paged.ts — the made-up package with site pages (fixtures/paged/): its manifest, as its author would write
// it. Every name in it is one set aside for examples.
import { join } from 'node:path';
import type { Manifest } from '../../host.ts';

export const PAGED_DIR = join(import.meta.dirname, 'paged');

export const pagedManifest = (more: Partial<Manifest> = {}): Manifest => ({
  spec: '1.0', id: 'paged', name: 'Paged', home: 'https://www.example.org', kind: 'series', adult: false, languages: ['en'],
  hosts: [
    { host: 'www.example.org', session: true, referer: 'https://www.example.org/' },
    { host: 'api.example.org', as: 'client' },
    'img.example.org',
  ],
  pace: { interval: 200, images: 2, basis: { from: 'published', url: 'https://www.example.org/limits' } },
  pages: [
    { name: 'reader', url: 'https://www.example.org/reader', run: 'read', routes: ['list'] },
    { name: 'gate', url: 'https://www.example.org/reader', run: 'gate', routes: ['token'], earns: { from: 'token', header: 'x-token', on: ['api.example.org'], refused: [403] } },
  ],
  lists: ['popular', 'latest'], refs: { item: { link: '{home}/title/{ref}', reads: ['{home}/title/{ref}'] } }, gives: ['cover'],
  ...more,
});
