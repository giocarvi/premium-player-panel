# Desplegar el panel en panel.fullfan.net — paso a paso

Objetivo: poner el backend + panel en línea, con tu dominio `panel.fullfan.net`,
usando Railway + Postgres, y conectar la app de la TV a ese dominio.

Como por ahora solo tienes tu TV de pruebas, podemos cambiar la URL del backend
sin romper a nadie.

---

## PASO 0 — Cuentas y herramientas

- Cuenta gratuita en GitHub: https://github.com
- Cuenta en Railway: https://railway.app (puedes entrar con tu GitHub)
- Git instalado en tu PC. Verifica en PowerShell: `git --version`
  (si no lo tienes, instálalo desde https://git-scm.com)

---

## PASO 1 — Crear el repositorio del panel en GitHub

1. Entra a github.com → botón **New** (nuevo repositorio).
2. Nombre: `premium-player-panel`. Marca **Private**. NO agregues README.
3. Clic en **Create repository**. Deja esa página abierta (te muestra la URL del repo).

---

## PASO 2 — Subir el código

En PowerShell, dentro de la carpeta del panel:

```powershell
cd C:\dev\mi-app-iptv\panel-activacion
git init
git add .
git commit -m "Panel de activacion PREMIUM Player"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/premium-player-panel.git
git push -u origin main
```

(Reemplaza `TU_USUARIO` por tu usuario de GitHub. El `.gitignore` ya evita subir
`node_modules`, `.env` y la carpeta `data`.)

---

## PASO 3 — Crear el proyecto en Railway

1. railway.app → **New Project** → **Deploy from GitHub repo**.
2. Autoriza Railway a ver tus repos y elige `premium-player-panel`.
3. Railway detecta Node y ejecuta `npm start` solo. Espera a que termine el primer deploy.

---

## PASO 4 — Agregar la base de datos Postgres

1. Dentro del proyecto: botón **New → Database → Add PostgreSQL**.
2. Conecta la variable a tu servicio: abre el servicio del panel → pestaña
   **Variables** → **New Variable** →
   - Nombre: `DATABASE_URL`
   - Valor: `${{Postgres.DATABASE_URL}}`  (Railway lo autocompleta al escribir `${{`)
3. Esto hace que el panel use Postgres (persistente). La tabla se crea sola al arrancar.

---

## PASO 5 — Configurar la clave de administrador

En el servicio del panel → **Variables** → **New Variable**:

- Nombre: `ADMIN_PASSWORD`
- Valor: una clave larga y única (la que usarás para entrar al panel)

Railway hará un redeploy automático al guardar.

---

## PASO 6 — Agregar el dominio panel.fullfan.net en Railway

1. Servicio del panel → **Settings** → sección **Networking / Domains**.
2. Clic en **Custom Domain** → escribe `panel.fullfan.net` → **Add**.
3. Railway te mostrará un destino CNAME, algo como
   `xxxxxxxx.up.railway.app` (cópialo, lo usarás en GoDaddy).

---

## PASO 7 — Crear el subdominio en GoDaddy (DNS)

1. Entra a GoDaddy → **Mis productos** → en tu dominio `fullfan.net` → **DNS**
   (Administrar DNS).
2. **Agregar registro**:
   - Tipo: **CNAME**
   - Nombre / Host: `panel`
   - Valor / Apunta a: el destino que te dio Railway (el `xxxx.up.railway.app`)
   - TTL: 1 hora (o por defecto)
3. Guarda. La propagación tarda de unos minutos hasta ~1 hora.
4. En Railway, el dominio pasará a **Active** y te dará HTTPS automático (candado).

Nota: el CNAME funciona porque es un subdominio (`panel`). El dominio raíz
`fullfan.net` no se puede poner como CNAME, pero aquí no lo necesitamos.

---

## PASO 8 — Probar el panel

1. Abre `https://panel.fullfan.net`.
2. Entra con tu `ADMIN_PASSWORD`.
3. Prueba a activar un código (el que muestra tu TV) con un usuario/clave de prueba.

---

## PASO 9 — Apuntar la app de la TV a tu dominio

La app de la TV tiene la URL del backend en dos lugares:

- `src/services/api.js` → `API_BASE_URL`
- `src/App.jsx` → dentro de `checkRemotePanelForList` (URL escrita directa)

Cambia ambas a `https://panel.fullfan.net` y reconstruye el `.ipk`:

```powershell
cd C:\dev\mi-app-iptv
npm run build
npx ares-package --no-minify dist
npx ares-install --device tvcuarto com.fullfansystems.tv_1.0.1_all.ipk
npx ares-launch --device tvcuarto com.fullfansystems.tv
```

(Si quieres, yo te dejo esos dos cambios hechos en el código cuando me digas.)

---

## Listo

- `https://panel.fullfan.net` → panel para administrar accesos.
- La TV consulta `https://panel.fullfan.net/api/check-device/CODIGO`.
- Cuando registres un código en el panel, esa TV se activa al recargar la lista.

Más adelante puedes borrar el backend viejo de Railway
(`fullfan-backend-production`) para no tener servicios duplicados.
