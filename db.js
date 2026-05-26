/**
 * Capa de datos.
 * - Si existe DATABASE_URL (Railway con Postgres) -> usa Postgres (persistente).
 * - Si no existe -> usa un archivo JSON local (solo para pruebas en tu PC).
 *
 * Campos de un dispositivo:
 *   code, username, password, client_name, authorized (bool),
 *   expires_at ('YYYY-MM-DD' o null), created_at, updated_at
 */
const fs = require('fs');
const path = require('path');

const USE_PG = !!process.env.DATABASE_URL;
let pool = null;

// ---------- POSTGRES ----------
async function initPg() {
  const { Pool } = require('pg');
  const url = process.env.DATABASE_URL;
  const useSSL =
    process.env.DATABASE_SSL === 'true' ||
    (/sslmode=require/.test(url)) ||
    (!/localhost|127\.0\.0\.1|railway\.internal/.test(url) && /\.railway\.app|\.proxy\.rlwy\.net|amazonaws|render|supabase/.test(url));
  pool = new Pool({ connectionString: url, ssl: useSSL ? { rejectUnauthorized: false } : false });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS devices (
      code TEXT PRIMARY KEY,
      username TEXT DEFAULT '',
      password TEXT DEFAULT '',
      client_name TEXT DEFAULT '',
      authorized BOOLEAN DEFAULT true,
      expires_at DATE,
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now()
    );
  `);
  console.log('[db] Postgres listo.');
}

const pgStore = {
  async listDevices() {
    const r = await pool.query('SELECT * FROM devices ORDER BY updated_at DESC');
    return r.rows.map(fmtRow);
  },
  async getDevice(code) {
    const r = await pool.query('SELECT * FROM devices WHERE code = $1', [code]);
    return r.rows[0] ? fmtRow(r.rows[0]) : null;
  },
  async upsertDevice(d) {
    const r = await pool.query(
      `INSERT INTO devices (code, username, password, client_name, authorized, expires_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6, now())
       ON CONFLICT (code) DO UPDATE SET
         username=$2, password=$3, client_name=$4, authorized=$5, expires_at=$6, updated_at=now()
       RETURNING *`,
      [d.code, d.username, d.password, d.client_name, d.authorized, d.expires_at]
    );
    return fmtRow(r.rows[0]);
  },
  async setAuthorized(code, authorized) {
    await pool.query('UPDATE devices SET authorized=$2, updated_at=now() WHERE code=$1', [code, authorized]);
  },
  async deleteDevice(code) {
    await pool.query('DELETE FROM devices WHERE code=$1', [code]);
  },
};

function fmtRow(row) {
  let exp = row.expires_at;
  if (exp instanceof Date) exp = exp.toISOString().slice(0, 10);
  return { ...row, expires_at: exp || null, authorized: !!row.authorized };
}

// ---------- JSON LOCAL (solo pruebas) ----------
const FILE = path.join(__dirname, 'data', 'devices.json');
function readJson() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return []; }
}
function writeJson(arr) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(arr, null, 2));
}

const jsonStore = {
  async listDevices() {
    return readJson().sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  },
  async getDevice(code) {
    return readJson().find(d => d.code === code) || null;
  },
  async upsertDevice(d) {
    const arr = readJson();
    const now = new Date().toISOString();
    const idx = arr.findIndex(x => x.code === d.code);
    const rec = {
      code: d.code, username: d.username, password: d.password,
      client_name: d.client_name, authorized: d.authorized,
      expires_at: d.expires_at || null,
      created_at: idx >= 0 ? arr[idx].created_at : now,
      updated_at: now,
    };
    if (idx >= 0) arr[idx] = rec; else arr.push(rec);
    writeJson(arr);
    return rec;
  },
  async setAuthorized(code, authorized) {
    const arr = readJson();
    const d = arr.find(x => x.code === code);
    if (d) { d.authorized = authorized; d.updated_at = new Date().toISOString(); writeJson(arr); }
  },
  async deleteDevice(code) {
    writeJson(readJson().filter(x => x.code !== code));
  },
};

async function init() {
  if (USE_PG) { await initPg(); }
  else { console.log('[db] Sin DATABASE_URL: usando archivo JSON local (solo pruebas).'); }
}

module.exports = { init, USE_PG, ...(USE_PG ? pgStore : jsonStore) };
