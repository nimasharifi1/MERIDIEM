import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

import { HttpError } from '../utils/httpError.js';

// server/uploads (this file is server/src/services/uploads.js). Git ignores it.
export const UPLOAD_DIR = fileURLToPath(
  new URL('../../uploads', import.meta.url),
);
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/*
  What the file really is, from its first bytes. The file name and the
  Content-Type header come from the uploader, so neither is trusted.
  SVG is deliberately not allowed: it can contain scripts.
*/
export function detectImage(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  )
    return 'jpg';
  if (
    buffer.length >= 8 &&
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('latin1', 0, 4) === 'RIFF' &&
    buffer.toString('latin1', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

/*
  Stores the image under a random name with an extension WE choose, and returns its public path.
  shortcut: deleting an image row leaves its file behind; sweep the folder when disk space matters.
*/
export function saveImage(buffer, dir = UPLOAD_DIR) {
  const extension = detectImage(buffer);
  if (!extension)
    throw new HttpError(
      415,
      'unsupported_type',
      'Upload a JPEG, PNG or WebP image.',
    );

  mkdirSync(dir, { recursive: true });
  const name = `${randomBytes(12).toString('hex')}.${extension}`;
  writeFileSync(path.join(dir, name), buffer);
  return `/uploads/${name}`;
}

// Names are random and never reused, so browsers may cache them for a long time.
export const uploadsStatic = (dir = UPLOAD_DIR) =>
  express.static(dir, {
    index: false,
    dotfiles: 'ignore',
    maxAge: '30d',
    immutable: true,
  });
