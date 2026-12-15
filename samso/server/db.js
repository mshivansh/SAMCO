'use strict';
// Tiny JSON-file store. Whole DB lives in memory; every write is flushed atomically.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = process.env.SAMSO_DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DIR, 'samso.json');
const COLLECTIONS = ['users', 'sessions', 'moods', 'journal', 'breathing', 'reports', 'permits', 'alerts', 'supportRequests', 'assessments', 'bmi'];

let data = {};
let timer = null;

function load() {
  fs.mkdirSync(DIR, { recursive: true });
  try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { data = {}; }
  for (const c of COLLECTIONS) if (!Array.isArray(data[c])) data[c] = [];
}

function flush() {
  clearTimeout(timer);
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  fs.renameSync(tmp, FILE);
}
function save() { clearTimeout(timer); timer = setTimeout(flush, 150); }

const id = (prefix) => prefix + '_' + crypto.randomBytes(5).toString('hex');
const now = () => new Date().toISOString();

load();
process.on('exit', () => { try { flush(); } catch {} });

module.exports = { get: (c) => data[c], save, flush, id, now, file: FILE };
