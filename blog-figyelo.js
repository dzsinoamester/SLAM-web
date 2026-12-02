#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
   SLAM — AUTOMATIKUS OLDAL-GENERÁLÓ (figyelő)

   Egyszer kell elindítani, utána magától dolgozik:
       node blog-figyelo.js

   • induláskor azonnal legenerálja az összes cikk- és akció-oldalt,
   • az admin.html minden mentés után értesíti (http://127.0.0.1:5510/generate),
     és ilyenkor azonnal elkészül/frissül a blogs/ és blogs/actions/ oldal,
   • semmit nem kérdez le folyamatosan a JSONBin-ből (nincs kvóta-pazarlás).

   VS Code-ban a .vscode/tasks.json miatt a mappa megnyitásakor magától indul.

   Fontos: ez csak azon a gépen működik, ahol fut. Ha az admint más
   gépről / az éles oldalról használod, ott nem éri el — olyankor a
   következő indításkor (vagy:  node blog-generalo.js ) frissül minden.
   ══════════════════════════════════════════════════════════════════════ */
'use strict';

const http = require('http');
const gen = require('./blog-generalo.js');

const PORT = Number(process.env.SLAM_PORT) || 5510;
let chain = Promise.resolve();

function stamp() { return new Date().toLocaleTimeString('hu-HU'); }

async function doRun(reason) {
  console.log('[' + stamp() + '] Generálás — ' + reason + '…');
  const r = await gen.main({ quiet: true });
  console.log('[' + stamp() + '] Kész — új: ' + r.created.length + ', frissítve: ' + r.updated.length +
    ', változatlan: ' + r.unchanged);
  r.created.forEach(function (f) { console.log('    + ' + f); });
  r.updated.forEach(function (f) { console.log('    ~ ' + f); });
  r.collisions.forEach(function (c) { console.log('    ! ' + c); });
  if (r.orphans.length) console.log('    ! elavult fájl(ok): ' + r.orphans.join(', ') + '  (törlés: node blog-generalo.js --torles)');
  return r;
}

/* egyszerre csak egy generálás fut, a többi sorba áll */
function run(reason) {
  const p = chain.then(function () { return doRun(reason); });
  chain = p.catch(function () {});
  return p;
}

if (typeof fetch !== 'function') {
  console.error('✗ Ehhez Node.js 18 vagy újabb kell (a mostani: ' + process.version + ').');
  process.exit(1);
}

const server = http.createServer(function (req, res) {
  const url = String(req.url || '').split('?')[0];
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  if (url === '/generate') {
    run('admin mentés').then(function (r) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, created: r.created, updated: r.updated, collisions: r.collisions }));
    }).catch(function (err) {
      console.error('[' + stamp() + '] ✗ ' + err.message);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('SLAM oldal-figyelő fut');
});

server.on('error', function (err) {
  if (err.code === 'EADDRINUSE') {
    console.log('A figyelő már fut (a ' + PORT + '-es port foglalt) — nincs teendő.');
    process.exit(0);
  }
  console.error('✗ ' + err.message);
  process.exit(1);
});

server.listen(PORT, '127.0.0.1', function () {
  console.log('SLAM oldal-figyelő fut — mappa: ' + gen.ROOT);
  console.log('Az admin.html minden mentés után automatikusan legenerálja az oldalakat. (Leállítás: Ctrl+C)');
  console.log('');
  run('indulás').catch(function (err) { console.error('[' + stamp() + '] ✗ ' + err.message); });
});
