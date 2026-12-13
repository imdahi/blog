/**
 * Regenerate assets/images/social-card.png (1200×630) used as the default
 * Open Graph / Twitter card image.
 *
 *   node scripts/social-card.mjs
 *
 * Uses the avatar from the language config so the card stays in sync with the
 * site identity. Chinese text needs a CJK font on the build machine; the
 * Windows fallback is Microsoft YaHei, Linux usually has Noto Sans CJK.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const AVATAR = process.argv[2] || 'https://img3.tapimg.com/avatars/etag/FrXPfpRN0pwF5SuiQ7MIPO3BXdkK.png';
const OUT = path.resolve('assets/images/social-card.png');
const W = 1200;
const H = 630;
const FONT = 'Microsoft YaHei, Noto Sans SC, Source Han Sans SC, sans-serif';

const background = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1220"/>
      <stop offset="55%" stop-color="#14243d"/>
      <stop offset="100%" stop-color="#1f3a5f"/>
    </linearGradient>
    <radialGradient id="glow" cx="78%" cy="18%" r="60%">
      <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#3b82f6" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <g fill="none" stroke="#93c5fd" stroke-opacity="0.14">
    <circle cx="1010" cy="150" r="150"/>
    <circle cx="1010" cy="150" r="230"/>
    <circle cx="1010" cy="150" r="310"/>
  </g>
  <text x="88" y="255" font-family="${FONT}" font-size="72" font-weight="700" fill="#f1f5f9">Dahi</text>
  <text x="92" y="325" font-family="${FONT}" font-size="34" fill="#cbd5e1">開源技術與雲端基礎設施</text>
  <text x="92" y="372" font-family="${FONT}" font-size="26" fill="#94a3b8">Cloudflare · OpenWrt · DNS · Linux</text>
  <rect x="92" y="430" width="86" height="4" rx="2" fill="#60a5fa"/>
  <text x="92" y="500" font-family="${FONT}" font-size="26" fill="#e2e8f0">dahi.icu</text>
  <text x="92" y="540" font-family="${FONT}" font-size="20" fill="#94a3b8">專注網路基礎設施與開源實踐的技術筆記</text>
</svg>`;

const response = await fetch(AVATAR);
if (!response.ok) throw new Error(`avatar fetch failed: ${response.status}`);
const avatar = Buffer.from(await response.arrayBuffer());

const SIDE = 200;
const circle = Buffer.from(
  `<svg width="${SIDE}" height="${SIDE}"><circle cx="${SIDE / 2}" cy="${SIDE / 2}" r="${SIDE / 2}" fill="#fff"/></svg>`,
);

const roundedAvatar = await sharp(avatar)
  .resize(SIDE, SIDE, { fit: 'cover' })
  .composite([{ input: circle, blend: 'dest-in' }])
  .png()
  .toBuffer();

await mkdir(path.dirname(OUT), { recursive: true });
await sharp(Buffer.from(background))
  .composite([{ input: roundedAvatar, left: 900, top: 330 }])
  .png({ compressionLevel: 9 })
  .toFile(OUT);

console.log(`social card written to ${path.relative(process.cwd(), OUT)}`);
