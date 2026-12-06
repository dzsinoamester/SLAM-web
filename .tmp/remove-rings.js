const fs = require('fs');
const path = require('path');

const KEEP = new Set(['musorrend.html', 'musor-reszlet.html', 'dj-reszlet.html']);
const SKIP_DIRS = new Set(['node_modules', '.git', '.tmp', '.tmpimg', '.cloud-attachments', '_app', 'img', 'adatok']);

const re = /^[ \t]*<div class="[^"]*rings[^"]*"[^>]*><\/div>\r?\n/gm;

let changed = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && entry.name !== '.') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(full);
    } else if (entry.name.endsWith('.html')) {
      const base = path.relative(process.cwd(), full).split(path.sep).join('/');
      if (KEEP.has(base)) continue;
      const src = fs.readFileSync(full, 'utf8');
      const out = src.replace(re, '');
      if (out !== src) {
        const n = (src.match(re) || []).length;
        fs.writeFileSync(full, out, 'utf8');
        changed.push(base + ' (-' + n + ')');
      }
    }
  }
}
walk(process.cwd());
console.log(changed.join('\n') || 'nothing changed');
