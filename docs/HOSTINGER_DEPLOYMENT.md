# Jugar Snake — Guía de Despliegue en Hostinger y Lista de Lanzamiento

## 1. Requisitos previos y construcción local
El sitio de producción (`https://jugarsnake.com`) se compila localmente como una web estática dentro de `apps/site/dist/`. **Hostinger no necesita `npm install`, `npm run dev`, ni un servidor Node.js activo en producción.**

En tu equipo local:
```bash
npm ci
npm run typecheck
npm run lint
npm run format:check
npm run test:coverage
npm run build
npm run check:budget
npm run check:site -- --strict
```

## 2. Verificación de la carpeta `apps/site/dist/`
Antes de subir archivos, comprueba que `apps/site/dist/` contiene:
- `.htaccess` (copiado desde `apps/site/public/.htaccess`)
- `index.html`, `404.html`, `robots.txt`, `sitemap.xml`, `image-sitemap.xml`
- `sitemap.xml`, `image-sitemap.xml` (generación única y autoritativa)
- `sw.js` (generado automáticamente con hash por contenido real de archivos)
- `manifest.webmanifest`, `icons/` (`favicon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`)
- Carpeta `game/assets/` y carpeta `_astro/`
- Carpetas de rutas: `jugar/`, `modos-de-juego/`, `modos/`, `reto-diario/`, `snake-2-jugadores/`, `mis-estadisticas/`, `como-jugar/`, `trucos/`, `sobre-nosotros/`, `contacto/`, `aviso-legal/`, `privacidad/`, `cookies/`, `offline/`

**No subas a `public_html/`**: `node_modules/`, `packages/`, `src/`, `tests/`, `.git/`, archivos `.env*` ni documentación interna.

## 3. Copia de seguridad en Hostinger
1. Entra en el panel de Hostinger (**hPanel > Archivos > Copias de seguridad** o **Administrador de archivos**).
2. Descarga o comprime el contenido actual de `public_html/` antes de realizar cambios.

## 4. Subida segura a `public_html/`
1. Abre **Administrador de archivos** (o conecta por SFTP/FTPS si está habilitado en tu plan).
2. Verifica que estás dentro del directorio `public_html/` del dominio **jugarsnake.com** (no en otro dominio alojado ni dentro de una instalación de WordPress ajena).
3. Sube el contenido interno de `apps/site/dist/` directamente a `public_html/` (de modo que `index.html` y `.htaccess` queden en la raíz de `public_html/`).

## 5. Verificación de SSL, dominio canónico y caché
1. Comprueba `https://jugarsnake.com/` y verifica que `http://` y `www.jugarsnake.com` redirigen con `301` a `https://jugarsnake.com/` sin bucles de redirección (si usas Cloudflare/CDN en Hostinger, mantén SSL en modo **Full / Completo**).
2. Comprueba que una ruta inexistente (por ejemplo `https://jugarsnake.com/prueba-404/`) devuelve HTTP `404` con la página personalizada `404.html`.
3. Comprueba en DevTools (**Application > Service Workers**) que `/sw.js` se descarga sin caché obsoleta y registra el precaché estático.

## 6. Activación segura de Google AdSense y CMP certificada
La publicidad permanece **desactivada por defecto** (`adsEnabled: false` cuando `PUBLIC_ADSENSE_CLIENT` está vacío), sin recargas automáticas y con separación conservadora respecto al tablero (`>= 160 px` debajo del área de controles).
Cuando el titular disponga de cuenta aprobada y CMP certificada por Google:
1. Configura `PUBLIC_ADSENSE_CLIENT=ca-pub-...` y `PUBLIC_CMP_ID=...` en el entorno de build.
2. Publica el archivo `ads.txt` con el identificador oficial del editor en `apps/site/public/ads.txt`.
3. Sustituye el aviso básico en `apps/site/public/consent.js` por la integración oficial de la CMP certificada (por ejemplo Google Funding Choices) antes de habilitar `enabled = true` en `createAdManager`.

## 7. Envío de sitemaps en Google Search Console
1. Verifica la propiedad `https://jugarsnake.com` en Google Search Console.
2. Envía `https://jugarsnake.com/sitemap.xml` y `https://jugarsnake.com/image-sitemap.xml`.

## 8. Restauración en caso de incidencia
Si necesitas revertir un despliegue, restaura la copia de seguridad previa en `public_html/` desde hPanel y purga la caché de CDN si está activa.

---

## 9. Despliegue automático con GitHub Actions (SSH / puerto 65002)
El workflow `.github/workflows/deploy-hostinger.yml` compila, verifica y sube `apps/site/dist/` automáticamente a Hostinger mediante `SSH + rsync` en cada `push` a la rama `main` (o manualmente desde la pestaña **Actions > Deploy to Hostinger**).

### Configuración única en Hostinger y GitHub
1. En **hPanel > Avanzado > Acceso SSH**, activa SSH y copia:
   - **IP / Host** (`HOSTINGER_SSH_HOST`)
   - **Usuario** (`HOSTINGER_SSH_USER`, p. ej. `u123456789`)
   - **Puerto** (`HOSTINGER_SSH_PORT`, por defecto `65002`)
2. *(Recomendado)* Genera una clave SSH dedicada para despliegues y añade la **clave pública** (`~/.ssh/id_ed25519.pub`) en **hPanel > Acceso SSH > Claves SSH**:
   ```bash
   ssh-keygen -t ed25519 -C "github-actions-jugarsnake" -f ~/.ssh/hostinger_deploy -N ""
   ```
3. Confirma la ruta exacta del dominio (`domains/jugarsnake.com/public_html` en la mayoría de planes de Hostinger, o `public_html` si es el dominio principal).
4. En GitHub (**Settings > Secrets and variables > Actions**), añade estos secretos:
   - **Obligatorios:** `HOSTINGER_SSH_HOST`, `HOSTINGER_SSH_USER`, y `HOSTINGER_SSH_KEY` (contenido completo de la clave privada) — *o* `HOSTINGER_SSH_PASSWORD` como alternativa.
   - **Opcionales:** `HOSTINGER_SSH_PORT` (default `65002`), `HOSTINGER_REMOTE_DIR` (default `domains/jugarsnake.com/public_html`), `PUBLIC_CONTACT_EMAIL`, `PUBLIC_GA_MEASUREMENT_ID`, `PUBLIC_ADSENSE_CLIENT`, `PUBLIC_CMP_ID`, `PUBLIC_ENABLE_ADS`.

El workflow verifica que `HOSTINGER_REMOTE_DIR` exista antes de sincronizar y excluye `.well-known/`, `cgi-bin/` y `.htpasswd` para no sobrescribir certificados SSL ni archivos del sistema.

---

## Rutas SEO y Metadatos
| Ruta | Indexable | Propósito |
| :--- | :---: | :--- |
| `/` | Sí | Juego principal (`Snake Game`) + secciones de apoyo en español (`es-ES`) |
| `/jugar/` | Sí | Tablero directo centrado con selección por `?modo=` |
| `/modos-de-juego/` | Sí | Guía completa de los 22 modos generada desde `modes.json` |
| `/modos/{clasico,sin-paredes,fantasma}/` | Sí | Guías detalladas con carga bajo demanda (`GameIsland`) |
| `/reto-diario/` | Sí | Reto diario determinista (`Europe/Madrid`) |
| `/snake-2-jugadores/` | Sí | Modo local 2 jugadores (`WASD` vs `Flechas`) |
| `/mis-estadisticas/` | Sí | Panel local de estadísticas y copia de seguridad |
| `/como-jugar/` | Sí | Manual de controles, tableros y puntuación |
| `/trucos/` | Sí | Estrategias, giro en dos tiempos y errores comunes |
| `/sobre-nosotros/`, `/contacto/`, `/aviso-legal/`, `/privacidad/`, `/cookies/` | Sí | Información del proyecto, contacto y textos legales |
| `/offline/`, `/404.html` | No (`noindex`) | Respaldo offline PWA y error 404 real |

## Lista de dependencias pendientes del propietario
- [ ] Confirmar datos legales del titular en `packages/shared/src/site-config.ts` (`legalName`, `taxId`, `address`, `registry`) para `/aviso-legal/` y `/privacidad/`.
- [ ] Confirmar y activar buzón de correo real (`PUBLIC_CONTACT_EMAIL`) para `/contacto/`.
- [ ] Configurar `PUBLIC_ADSENSE_CLIENT`, `ads.txt` y CMP certificada por Google antes de activar anuncios.
- [ ] Configurar `PUBLIC_GA_MEASUREMENT_ID` si se desea analítica agregada tras consentimiento.
- [ ] Verificar la redirección externa de `snakejuego.eu` solo si el propietario confirma control de ese dominio.
