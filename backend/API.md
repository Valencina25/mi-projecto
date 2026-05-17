# API REST — Mi Web

Backend corriendo en `http://localhost:3000`.  
Todas las rutas `/api/*` aceptan CORS con `Access-Control-Allow-Origin: *`.

---

## Imágenes

### `GET /api/imagenes`
Devuelve todas las imágenes guardadas.

**Respuesta:**
```json
[
  {
    "id": 1712345678901,
    "nombre": "Aguacate",
    "url": "/uploads/1712345678901-abc123.jpg",
    "fecha": "2026-05-09T..."
  }
]
```

### `POST /api/imagenes`
Guarda una imagen en el servidor (solo data URLs base64).

**Body:**
```json
{
  "src": "data:image/jpeg;base64,...",
  "nombre": "Mi imagen"
}
```

**Respuesta (201):**
```json
{
  "ok": true,
  "id": 1712345678901,
  "url": "/uploads/1712345678901-abc123.jpg",
  "mensaje": "Imagen guardada en servidor"
}
```

**Errores:**
- `400` — Falta `src` o `nombre`
- `400` — Formato data URL inválido

### Drag & Drop (Frontend)

La galería incluye una zona de **arrastrar y soltar** que utiliza el mismo endpoint `POST /api/imagenes`.

**Flujo:**
1. El usuario arrastra un archivo de imagen sobre la zona de drop
2. El frontend lo lee como `data URL` (base64) mediante `FileReader`
3. Envía `{ src: "data:image/...", nombre: "..." }` a `POST /api/imagenes`
4. El servidor guarda el archivo en `uploads/` y registra la metadata en `imagenes.json`
5. La imagen se muestra en la galería y se almacena también en IndexedDB

**Límite:** 5 MB por archivo.

---

## Contactos

### `GET /api/contactos`
Devuelve todos los contactos.

### `POST /api/contactos`
Guarda un mensaje de contacto.

**Body:**
```json
{
  "nombre": "Juan",
  "email": "juan@email.com",
  "asunto": "Consulta",
  "mensaje": "Hola, me interesa...",
  "lat": "37.4163",
  "lng": "-6.0744",
  "fecha": "2026-05-09T..."
}
```

**Respuesta (201):**
```json
{
  "ok": true,
  "id": 1712345678902,
  "mensaje": "contactos guardado en servidor"
}
```

### Geolocalización (Frontend)

El formulario de contacto incluye un botón **📍 Obtener ubicación** que utiliza la API `navigator.geolocation.getCurrentPosition()`.

**Flujo:**
1. El usuario hace clic en el botón "Obtener ubicación"
2. El navegador solicita permiso de geolocalización
3. Las coordenadas (`lat`, `lng`) se almacenan en campos ocultos del formulario
4. Al enviar, se incluyen en el body de `POST /api/contactos`

El frontend también muestra un **mapa interactivo** (Leaflet + OpenStreetMap) con la ubicación del negocio en la sección de contacto.

---

## Usuarios

### `GET /api/usuarios`
Devuelve todos los usuarios registrados.

### `POST /api/usuarios`
Registra un nuevo usuario.

**Body:**
```json
{
  "usuario": "juan123",
  "email": "juan@email.com",
  "password": "secreta",
  "edad": "20",
  "fecha": "2026-05-09T..."
}
```

**Respuesta (201):**
```json
{
  "ok": true,
  "id": 1712345678903,
  "mensaje": "usuarios guardado en servidor"
}
```

---

## Sincronización masiva

### `POST /api/sync`
Sincroniza múltiples registros en una sola petición.  
Las imágenes en base64 se procesan y almacenan como archivos; contactos y usuarios se agregan directamente.

**Body:**
```json
{
  "contactos": [ { "nombre": "...", "email": "...", ... } ],
  "usuarios":  [ { "usuario": "...", "email": "...", ... } ],
  "imagenes":  [ { "src": "data:image/...", "nombre": "..." } ]
}
```

**Respuesta (201):**
```json
{
  "ok": true,
  "sincronizados": {
    "contactos": 2,
    "usuarios": 1,
    "imagenes": 3
  }
}
```

---

## Archivos estáticos

### `GET /uploads/:filename`
Sirve archivos subidos (imágenes).

### `GET /` (o cualquier ruta)
Sirve archivos estáticos del frontend (`index.html`, CSS, JS).  
Si el archivo no existe, responde con `index.html` (SPA fallback).

---

## Almacenamiento

Los datos se persisten en `backend/data/` como archivos JSON:
- `imagenes.json`
- `contactos.json`
- `usuarios.json`

Las imágenes subidas se guardan en `backend/uploads/`.

---

## Historial de Actividad (Frontend — IndexedDB)

El frontend registra automáticamente las acciones del usuario en el object store `historial` de IndexedDB.

### Acciones registradas

| Acción | Icono | Cuándo se dispara |
|--------|-------|-------------------|
| `imagen_subida` | 🖼️ | Al subir un archivo o agregar desde URL |
| `imagen_eliminada` | 🗑️ | Al eliminar una imagen de la galería |
| `mensaje_enviado` | ✉️ | Al enviar el formulario de contacto |
| `usuario_registrado` | 👤 | Al registrar un nuevo usuario |
| `sincronizacion` | 🔄 | Al sincronizar datos con el servidor |
| `ubicacion_obtenida` | 📍 | Al obtener la ubicación por geolocalización |
| `tab_visible` | 🟢 | Al volver a la pestaña (Page Visibility API) |
| `tab_oculta` | 🔴 | Al cambiar de pestaña o minimizar ventana |

### Visualización

La sección **Historial** del menú muestra las últimas 50 acciones ordenadas por fecha descendente, con tipo, detalle y fecha formateada.

### API (IndexedDB)

```js
// Registrar una acción
await registrarAccion('imagen_subida', 'nombre-de-la-imagen');

// Obtener últimas 50 acciones
const acciones = await obtenerHistorial(50);
```

Los datos se almacenan únicamente en IndexedDB (cliente).

---

## Page Visibility API (Frontend)

El sitio utiliza la **Page Visibility API** (`document.visibilitychange`) para detectar cuándo el usuario cambia de pestaña o minimiza la ventana.

### Comportamiento

| Evento | Badge | Historial |
|--------|-------|-----------|
| Pestaña visible | 🟢 En línea | `tab_visible` |
| Pestaña oculta | 🔴 Ausente | `tab_oculta` |

### Badge de estado

El footer muestra un indicador visual del estado de la pestaña:
- **🟢 En línea** — el usuario está viendo la página
- **🔴 Ausente** — el usuario cambió de pestaña o minimizó

### Uso en el código

```js
document.addEventListener('visibilitychange', function () {
  if (document.hidden) {
    // Pestaña oculta
  } else {
    // Pestaña visible nuevamente
  }
});
```

No requiere backend — funciona completamente en el cliente.

---

## Ajax Level 2 — XMLHttpRequest (Frontend)

Todas las peticiones a la API usan **XMLHttpRequest Level 2** en lugar de `fetch()`, con soporte para eventos de progreso.

### apiFetch(url, options, onProgress)

Parámetros:
- `url` — destino de la petición
- `options` — `{ method, headers, body }`
- `onProgress` — callback `(ratio) => void` que recibe un valor entre 0 y 1

```js
var resultado = await apiFetch('/api/imagenes', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ src: dataUrl, nombre: 'Mi imagen' })
}, function (pct) {
  console.log('Progreso: ' + Math.round(pct * 100) + '%');
});
```

### Barra de progreso

La galería muestra una **barra de progreso animada** durante la subida de imágenes:

```
┌─────────────────────────────────────┐
│ ████████████████░░░░░░░  65%        │
└─────────────────────────────────────┘
```

- Aparece automáticamente al subir una imagen
- Se oculta 1.5s después de completar
- Color: gradiente azul → verde

---

## Web Messaging — Service Worker (Frontend)

El sitio registra un **Service Worker** (`/sw.js`) que proporciona caché offline y se comunica con la página mediante `postMessage`.

### Service Worker

**Instalación:** Precarga los assets estáticos (index.html, style.css, indexeddb.js).

**Activación:** Limpia cachés antiguas.

**Fetch:** Responde desde la caché si está disponible, si no, hace fetch con fallback a `index.html`.

**postMessage — Mensajes soportados:**

| Tipo | Dirección | Descripción |
|------|-----------|-------------|
| `CACHE_STATUS` | Página → SW | Solicita lista de archivos en caché |
| `CACHE_STATUS` | SW → Página | Responde con `{ files: [...], total: N }` |
| `SKIP_WAITING` | Página → SW | Activa el SW inmediatamente tras actualización |

### UI en la página

- **Badge en footer:** `✅ SW activo` / `⏳ SW cargando...` / `❌ SW no disponible`
- **Botón "📦 Ver caché SW"** en la sección Datos → envía `CACHE_STATUS` y muestra los archivos cacheados
- **Actualización automática:** si se detecta un nuevo SW, pregunta al usuario si quiere actualizar

### Registro

```js
navigator.serviceWorker.register('/sw.js');
```

El SW se registra al cargar la página. Requiere que el sitio se sirva desde `localhost` o `https`.

---

## WebSocket — Tiempo Real (Backend + Frontend)

El servidor HTTP tiene un servidor **WebSocket** incorporado en el mismo puerto (`ws://localhost:3000`).

### Eventos del servidor → cliente

| Tipo | Descripción | Ejemplo |
|------|-------------|---------|
| `notificacion` | Nueva actividad (imagen, contacto, usuario, sync) | `{ "type": "notificacion", "mensaje": "Imagen subida: aguacate" }` |
| `usuarios_online` | Cambio en el número de clientes conectados | `{ "type": "usuarios_online", "count": 3 }` |

### Eventos que disparan notificaciones

| Acción API | Mensaje |
|-----------|---------|
| `POST /api/imagenes` | `"Imagen subida: {nombre}"` |
| `POST /api/contactos` | `"Nuevo contacto registrado"` |
| `POST /api/usuarios` | `"Nuevo usuario registrado"` |
| `POST /api/sync` | `"Sincronización completada: N registros"` |

### Conexión desde el frontend

```js
var host = window.location.hostname || 'localhost';
var protocolo = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
var ws = new WebSocket(protocolo + '//' + host + ':3000');

ws.onmessage = function (e) {
  var msg = JSON.parse(e.data);
  if (msg.type === 'notificacion') mostrarToast(msg.mensaje);
  if (msg.type === 'usuarios_online') actualizarContador(msg.count);
};
```

### UI en la página

- **Badge en footer:** `🟢 N online` / `🔴 Desconectado` (con reconexión automática cada 3s)
- **Toast notifications:** mensajes emergentes esquina inferior derecha con animación slide-up
- Las notificaciones también se registran en el historial de actividad

---

## Web Workers — Procesamiento de Imágenes (Frontend)

El sitio usa un **Web Worker** (`/worker.js`) para redimensionar y comprimir imágenes en segundo plano antes de subirlas.

### worker.js

El worker recibe un mensaje con la imagen como `dataUrl` y devuelve una versión redimensionada:

| Propiedad | Valor por defecto | Descripción |
|-----------|-------------------|-------------|
| `maxDimension` | 1200 px | Lado más largo máximo |
| `quality` | 0.85 | Calidad JPEG (0–1) |

### Flujo de procesamiento

```
FileReader → dataUrl → Worker (OffscreenCanvas)
  → redimensiona a 1200px máx.
  → comprime como JPEG calidad 85%
  → devuelve nueva dataUrl → guardarEnDB
```

### UI

- El worker se inicializa al subir la primera imagen
- Si `OffscreenCanvas` no está disponible, se usa la imagen original sin procesar
- Las imágenes se procesan en segundo plano sin bloquear la interfaz

### Código

```js
var worker = new Worker('worker.js');
worker.postMessage({ type: 'redimensionar', dataUrl: 'data:image/...', maxDimension: 1200, quality: 0.85 });
worker.onmessage = function (e) {
  if (e.data.type === 'redimensionada') {
    // usar e.data.dataUrl
  }
};
```

---

## Ejecución

```bash
cd backend
node server.js
# Servidor en http://localhost:3000
```

O desde la raíz:
```bash
npm run backend
npm run dev:all   # frontend (Vite) + backend simultáneamente
```
