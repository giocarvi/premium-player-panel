/**
 * PREMIUM Player - Backend de activacion + panel
 *
 * Endpoint que usa la TV (NO cambiar el contrato):
 *   GET /api/check-device/:code  ->  { authorized, username, password, message }
 *
 * Endpoints del panel (protegidos con la clave de admin via header x-admin-password):
 *   POST   /api/admin/login
 *   GET    /api/admin/devices
 *   POST   /api/admin/devices            (crear o editar)
 *   POST   /api/admin/devices/:code/state  body { authorized: bool }
 *   DELETE /api/admin/devices/:code
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const store = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'cambia-esta-clave';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const todayStr = () => new Date().toISOString().slice(0, 10);
const isExpired = (d) => !!(d.expires_at && d.expires_at < todayStr());

// ---------- ENDPOINT DE LA TV ----------
app.get('/api/check-device/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').toUpperCase().trim();
    const d = await store.getDevice(code);

    if (!d) {
      return res.json({ authorized: false, message: 'Codigo no registrado. Compartelo con tu proveedor para activarlo.' });
    }
    if (!d.authorized) {
      return res.json({ authorized: false, message: 'Dispositivo suspendido. Contacta a tu proveedor.' });
    }
    if (isExpired(d)) {
      return res.json({ authorized: false, message: 'Tu suscripcion ha vencido. Contacta a tu proveedor.' });
    }
    return res.json({ authorized: true, username: d.username, password: d.password, message: 'OK' });
  } catch (e) {
    console.error('check-device error:', e);
    res.status(500).json({ authorized: false, message: 'Error del servidor.' });
  }
});

// ---------- AUTENTICACION DEL PANEL ----------
const requireAdmin = (req, res, next) => {
  const pass = req.headers['x-admin-password'];
  if (!pass || pass !== ADMIN_PASSWORD) return res.status(401).json({ error: 'No autorizado' });
  next();
};

app.post('/api/admin/login', (req, res) => {
  if ((req.body.password || '') === ADMIN_PASSWORD) return res.json({ ok: true });
  return res.status(401).json({ ok: false, error: 'Clave incorrecta' });
});

// ---------- ADMIN: dispositivos ----------
app.get('/api/admin/devices', requireAdmin, async (req, res) => {
  try {
    const list = await store.listDevices();
    res.json(list.map(d => ({ ...d, status: !d.authorized ? 'suspendido' : (isExpired(d) ? 'vencido' : 'activo') })));
  } catch (e) {
    console.error(e); res.status(500).json({ error: 'Error al listar' });
  }
});

app.post('/api/admin/devices', requireAdmin, async (req, res) => {
  try {
    const code = String(req.body.code || '').toUpperCase().trim();
    if (!code) return res.status(400).json({ error: 'Falta el codigo del dispositivo' });
    const saved = await store.upsertDevice({
      code,
      username: String(req.body.username || '').trim(),
      password: String(req.body.password || '').trim(),
      client_name: String(req.body.client_name || '').trim(),
      authorized: req.body.authorized !== false,
      expires_at: req.body.expires_at ? String(req.body.expires_at).slice(0, 10) : null,
    });
    res.json(saved);
  } catch (e) {
    console.error(e); res.status(500).json({ error: 'Error al guardar' });
  }
});

app.post('/api/admin/devices/:code/state', requireAdmin, async (req, res) => {
  try {
    const code = String(req.params.code || '').toUpperCase().trim();
    await store.setAuthorized(code, !!req.body.authorized);
    res.json({ ok: true });
  } catch (e) {
    console.error(e); res.status(500).json({ error: 'Error al actualizar estado' });
  }
});

app.delete('/api/admin/devices/:code', requireAdmin, async (req, res) => {
  try {
    const code = String(req.params.code || '').toUpperCase().trim();
    await store.deleteDevice(code);
    res.json({ ok: true });
  } catch (e) {
    console.error(e); res.status(500).json({ error: 'Error al eliminar' });
  }
});

// ---------- ARRANQUE ----------
store.init().then(() => {
  app.listen(PORT, () => {
    console.log('PREMIUM Player panel escuchando en puerto ' + PORT);
    if (ADMIN_PASSWORD === 'cambia-esta-clave') {
      console.warn('[!] ADMIN_PASSWORD no esta configurada. Define la variable de entorno ADMIN_PASSWORD.');
    }
  });
}).catch(e => {
  console.error('No se pudo iniciar la base de datos:', e);
  process.exit(1);
});
