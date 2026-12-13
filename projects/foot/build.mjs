/**
 * Build the footer project into the blog's Hugo asset pipeline.
 *
 * Source of truth lives here; the blog only ever reads the generated copies in
 * `assets/js/`, where Hugo minifies + fingerprints them.
 *
 *   node build.mjs           # one shot
 *   node build.mjs --watch   # rebuild on change
 */
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(here, 'src');
const outDir = path.resolve(here, '..', '..', 'assets', 'js');

const BANNER = `/*! GENERATED FILE — edit projects/foot/src/ and run \`npm run build\` in projects/foot. */\n`;

async function build() {
  await mkdir(outDir, { recursive: true });

  const files = (await readdir(srcDir)).filter(
    (name) => name.endsWith('.js') && !name.endsWith('.worker.js'),
  );

  if (!files.length) {
    console.warn('[foot] nothing to build');
    return;
  }

  for (const name of files) {
    const from = path.join(srcDir, name);
    const to = path.join(outDir, name);
    const code = await readFile(from, 'utf8');

    // Keep the source readable (handy in devtools), just stamp it.
    await writeFile(to, BANNER + code, 'utf8');
    console.log(`[foot] ${path.relative(process.cwd(), to)}`);
  }
}

await build();

if (process.argv.includes('--watch')) {
  console.log('[foot] watching src/ …');
  let timer;
  watch(srcDir, { persistent: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => build().catch((e) => console.error(e)), 120);
  });
}
