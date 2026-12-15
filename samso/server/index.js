'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const db = require('./db');
const { match, pathExists, DESK_KEY, pushAlert } = require('./routes');
const { ApiError } = require('./validate');

const PUBLIC = path.join(__dirname, '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };

const send = (res, status, obj) => { const b = JSON.stringify(obj); res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b); };
const fail = (res, e) => send(res, e.status || 500, { error: { code: e.code || 'server_error', message: e.status ? e.message : 'Something went wrong', fields: e.fields || undefined } });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 256 * 1024) { reject(new ApiError(413, 'too_large', 'Request too large')); req.destroy(); } });
    req.on('end', () => { if (!raw) return resolve({}); try { resolve(JSON.parse(raw)); } catch { reject(new ApiError(400, 'invalid_json', 'Request body is not valid JSON')); } });
  });
}

async function handleApi(req, res, url) {
  try {
    const m = match(req.method, url.pathname);
    if (!m) throw pathExists(url.pathname) ? new ApiError(405, 'method_not_allowed', 'Method not allowed') : new ApiError(404, 'not_found', 'Unknown endpoint');
    const ctx = { req, params: m.params, query: Object.fromEntries(url.searchParams), body: {}, user: null, token: null };
    if (m.route.auth === 'user') {
      const h = req.headers.authorization || ''; ctx.token = h.startsWith('Bearer ') ? h.slice(7) : '';
      const s = db.get('sessions').find((x) => x.token === ctx.token);
      ctx.user = s && db.get('users').find((u) => u.id === s.userId);
      if (!ctx.user) throw new ApiError(401, 'unauthorized', 'Please sign in again');
    } else if (m.route.auth === 'desk' && req.headers['x-desk-key'] !== DESK_KEY) throw new ApiError(401, 'unauthorized', 'Invalid desk key');
    if (['POST', 'PATCH', 'PUT'].includes(req.method)) ctx.body = await readBody(req);
    const out = await m.route.handler(ctx);
    Array.isArray(out) ? send(res, out[0], out[1]) : send(res, 200, out);
  } catch (e) { if (!(e instanceof ApiError)) console.error(e); fail(res, e); }
}

function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html'; else if (p === '/desk') p = '/desk.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  url.pathname.startsWith('/api/') ? handleApi(req, res, url) : serveStatic(req, res, url);
});

function lanIPs() { return Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address); }
function openBrowser(u) {
  if (process.env.NO_OPEN) return;
  const [cmd, args] = process.platform === 'darwin' ? ['open', [u]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', u]] : ['xdg-open', [u]];
  execFile(cmd, args, () => {});
}

function listen(port, tries = 0) {
  server.once('error', (e) => { if (e.code === 'EADDRINUSE' && tries < 20) listen(port + 1, tries + 1); else throw e; });
  server.listen(port, '0.0.0.0', () => {
    const local = `http://localhost:${port}`;
    if (!db.get('alerts').some((a) => a.userId === 'all')) { pushAlert({ title: 'SAMSO is live', body: 'Safe Mind, Safe Operation. Look out for each other today.' }); db.save(); }
    console.log(`\n  SAMSO - Safe Mind, Safe Operation is running`);
    console.log(`  Developed by Fensso Tech LLP\n`);
    console.log(`  Open on this computer : ${local}`);
    lanIPs().forEach((ip) => console.log(`  Open on your phone    : http://${ip}:${port}   (same Wi-Fi)`));
    console.log(`  Safety Desk (supervisor view): ${local}/desk   key: ${DESK_KEY}`);
    console.log(`\n  Press Ctrl+C to stop.\n`);
    openBrowser(local);
  });
}

if (require.main === module) { listen(parseInt(process.env.PORT, 10) || 3000); process.on('SIGINT', () => { db.flush(); process.exit(0); }); }
module.exports = { server };
