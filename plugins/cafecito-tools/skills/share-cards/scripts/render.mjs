#!/usr/bin/env node
/* Render OG cards to 1200x630 PNG with headless Chrome.
   WSL2 notes: --user-data-dir must be under /tmp, and --window-size does not
   reliably set the CSS viewport, so card.html pins html/body to 1200x630 and
   we screenshot the full page instead of trusting the window. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';

const HERE = dirname(new URL(import.meta.url).pathname);
const cards = JSON.parse(readFileSync(join(HERE, 'cards.json'), 'utf8'));
const tpl = readFileSync(join(HERE, 'card.html'), 'utf8');
const only = process.argv[2];

const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

for (const c of cards) {
  if (only && c.id !== only) continue;
  let html = tpl;
  for (const [k, v] of Object.entries(c)) {
    const raw = k === 'motif' || k === 'body';
    html = html.replaceAll(`{{${k}}}`, raw ? v : esc(v));
  }
  html = html.replace(/\{\{\w+\}\}/g, '');       // drop unused slots

  const build = join(HERE, '.build');
  mkdirSync(build, { recursive: true });
  const page = join(build, `card-${c.id}.html`);
  writeFileSync(page, html);
  const dir = mkdtempSync(join(tmpdir(), 'og-'));
  const out = resolve(HERE, '..', '..', c.out);
  mkdirSync(dirname(out), { recursive: true });

  execFileSync('google-chrome', [
    '--headless=new', '--disable-gpu', '--hide-scrollbars',
    `--user-data-dir=${dir}/profile`,
    '--force-device-scale-factor=1',
    '--window-size=1200,900',   // WSL2: capture viewport falls short of the
                                 // requested height, so shoot tall and crop
    '--default-background-color=00000000',
    '--virtual-time-budget=4000',          // let webfonts settle
    `--screenshot=${out}.tall.png`,
    `file://${page}`,
  ], { stdio: 'pipe' });

  // Crop the 1200x900 capture down to the 1200x630 OG frame.
  execFileSync('python3', ['-c',
    'import sys;from PIL import Image;' +
    'im=Image.open(sys.argv[1]).convert("RGB").crop((0,0,1200,630));' +
    'im.save(sys.argv[2],optimize=True)',
    `${out}.tall.png`, out], { stdio: 'pipe' });
  unlinkSync(`${out}.tall.png`);

  console.log(`  ${c.id.padEnd(10)} -> ${c.out}`);
}
