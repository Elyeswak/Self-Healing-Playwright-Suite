import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Candidate, Fingerprint } from './types.js';

const DIRECTORY = join(process.cwd(), 'src', 'healing', 'fingerprints');
const fileFor = (key: string) => join(DIRECTORY, `${key}.json`);

export function loadFingerprint(key: string): Fingerprint | null {
  const file = fileFor(key);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Fingerprint) : null;
}

export function saveFingerprint(key: string, element: Candidate): void {
  const { visible: _visible, selector: _selector, ...fingerprint } = element;
  mkdirSync(DIRECTORY, { recursive: true });
  writeFileSync(fileFor(key), `${JSON.stringify(fingerprint, null, 2)}\n`);
}
