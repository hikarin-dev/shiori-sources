// lib/host.ts — the one place this repository reaches the library's host half, which lives in the app's
// repository (the checkout this one sits in). The model, the manifest's shapes, the handles and the error
// codes are imported from here and nowhere else, so the path is written once.
export * from '../../src/sources/types.ts';
export { SourceError, isCode, asSourceError } from '../../src/sources/errors.ts';
export { pictureType, EXT, PICTURE_TYPES, type PictureType } from '../../src/sources/pictures.ts';
