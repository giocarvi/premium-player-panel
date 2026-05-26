# PREMIUM Player — Panel de activación

Backend + panel web para activar los dispositivos (TVs) de tus clientes.

Cuando un cliente abre la app en su TV, le aparece un **código** (ej. `XJF7YZ`).
El cliente te pasa ese código y tú, desde este panel, lo registras con el **usuario
y la clave del servicio** (Xtream). La TV se activa sola en cuanto recarga la lista.

## Qué hace

- `GET /api/check-device/:codigo` → lo que consulta la TV. Devuelve
  `{ authorized, username, password, message }`. Respeta vencimiento y suspensión.
- Panel web (en la raíz `/`) protegido con una clave de administrador:
  - Activar / editar dispositivo (código, cliente, usuario, clave, vencimiento).
  - Lista de todos los dispositivos con su estado (activo / vencido / suspendido).
  - Suspender / reactivar y eliminar.

## Desplegar en Railway (recomendado)

1. Sube esta carpeta a un repositorio (GitHub) o créala como nuevo proyecto en Railway.
2. En Railway, crea un nuevo proyecto desde ese repo. Railway detecta Node y corre `npm start`.
3. Agrega la base de datos: botón **New → Database → Add PostgreSQL**.
   Railway inyecta automáticamente la variable `DATABASE_URL` al servicio. No la escribas tú.
4. En el servicio del backend, ve a **Variables** y agrega:
   - `ADMIN_PASSWORD` = una clave fuerte (la que usarás para entrar al panel).
5. Railway te dará una URL pública (ej. `https://xxxx.up.railway.app`).
   - El panel se abre en esa URL.
   - El endpoint de la TV es `https://xxxx.up.railway.app/api/check-device/CODIGO`.

> Para no tocar la app de la TV, despliega este backend en el **mismo dominio**
> que ya usabas (`fullfan-backend-production.up.railway.app`). Si usas un dominio
> nuevo, cambia la URL en la app de TV (ver abajo).

## Conexión con la app de la TV

La app de TV tiene la URL del backend en dos lugares:

- `src/services/api.js` → `API_BASE_URL`
- `src/App.jsx` → dentro de `checkRemotePanelForList` (URL escrita directa)

Si cambias de dominio, actualiza ambos con tu nueva URL y reconstruye el `.ipk`.

## Probar en tu PC (opcional)

Sin base de datos, usa un archivo local `data/devices.json` (solo para pruebas):

```bash
npm install
ADMIN_PASSWORD=miclave npm start
```

Abre `http://localhost:3000`, entra con `miclave` y prueba a activar un código.

## Seguridad

- Usa siempre HTTPS (Railway lo da por defecto).
- Pon una `ADMIN_PASSWORD` larga y única.
- El código de cada TV es como una llave: cualquiera que lo tenga y esté registrado
  recibe las credenciales. Por eso conviene usar fechas de vencimiento.
