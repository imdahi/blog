/**
 * Convert authored content between 繁體 and 简体 using the same character map the
 * site ships to the browser (assets/translate-owo.txt).
 *
 *   node scripts/s2t-text.mjs hant content/_index.md content/posts/_index.md
 *   node scripts/s2t-text.mjs hans content/_index.md
 *
 * The map is character-level only: it does not know vocabulary differences
 * (软件 / 軟體) or variant-specific wording, so review the diff afterwards.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const [, , direction, ...files] = process.argv;

if (!['hant', 'hans'].includes(direction) || files.length === 0) {
  console.error('usage: node scripts/s2t-text.mjs <hant|hans> <file...>');
  process.exit(1);
}

const mapFile = path.resolve('assets/translate-owo.txt');
const map = new Map();

for (const line of (await readFile(mapFile, 'utf8')).split('\n')) {
  const comma = line.indexOf(',');
  if (comma < 1) continue;

  const trad = line.slice(0, comma).trim();
  const simp = line.slice(comma + 1).trim();
  if (!trad || !simp || trad === simp) continue;

  // hant  = simplified -> traditional
  // hans  = traditional -> simplified
  map.set(direction === 'hant' ? simp : trad, direction === 'hant' ? trad : simp);
}

for (const file of files) {
  const original = await readFile(file, 'utf8');
  let out = '';
  for (const ch of original) out += map.get(ch) || ch;

  if (out === original) {
    console.log(`unchanged  ${file}`);
    continue;
  }

  await writeFile(file, out, 'utf8');
  console.log(`converted  ${file}`);
}
