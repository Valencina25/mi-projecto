const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

let cloudinary;
try {
  cloudinary = require('cloudinary').v2;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
  console.log('Cloudinary configurado');
} catch (e) {
  console.log('Cloudinary no disponible');
}

const PORT = 3000;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const FRONTEND_DIR = path.resolve(__dirname, '..', 'frontend');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

const clients = new Set();
const wss = new WebSocketServer({ noServer: true });

wss.on('connection', function (ws) {
  clients.add(ws);
  broadcast({ type: 'usuarios_online', count: clients.size });

  ws.on('close', function () {
    clients.delete(ws);
    broadcast({ type: 'usuarios_online', count: clients.size });
  });

  ws.on('error', function () {
    clients.delete(ws);
  });
});

function broadcast(data) {
  const msg = JSON.stringify(data);
  for (const ws of clients) {
    if (ws.readyState === 1) ws.send(msg);
  }
}

function leerJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return []; }
}

function escribirJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

function obtenerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try { resolve(JSON.parse(body)); } catch { resolve(body); }
    });
    req.on('error', reject);
  });
}

function enviarJSON(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(data));
}

function listar(tipo) {
  return async (req, res) => {
    const datos = leerJSON(path.join(DATA_DIR, `${tipo}.json`));
    enviarJSON(res, datos);
  };
}

function guardar(tipo) {
  return async (req, res) => {
    const data = await obtenerCuerpo(req);
    data.id = Date.now();
    data.fecha = data.fecha || new Date().toISOString();
    const archivo = path.join(DATA_DIR, `${tipo}.json`);
    const lista = leerJSON(archivo);
    lista.push(data);
    escribirJSON(archivo, lista);
    enviarJSON(res, { ok: true, id: data.id, mensaje: `${tipo} guardado en servidor` }, 201);
    broadcast({ type: 'notificacion', mensaje: `Nuevo ${tipo.slice(0, -1)} registrado` });
  };
}

async function guardarImagen(req, res) {
  const data = await obtenerCuerpo(req);
  if (!data.src || !data.nombre) {
    enviarJSON(res, { error: 'src y nombre requeridos' }, 400);
    return;
  }

  const matches = data.src.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!matches) {
    enviarJSON(res, { error: 'Formato data URL inválido' }, 400);
    return;
  }

  const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
  const buffer = Buffer.from(matches[2], 'base64');
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const filepath = path.join(UPLOADS_DIR, filename);

  fs.writeFileSync(filepath, buffer);

  const meta = {
    id: Date.now(),
    nombre: data.nombre,
    url: `/uploads/${filename}`,
    fecha: new Date().toISOString()
  };

  const archivo = path.join(DATA_DIR, 'imagenes.json');
  const lista = leerJSON(archivo);
  lista.push(meta);
  escribirJSON(archivo, lista);

  enviarJSON(res, { ok: true, id: meta.id, url: meta.url, mensaje: 'Imagen guardada en servidor' }, 201);
  broadcast({ type: 'notificacion', mensaje: `Imagen subida: ${data.nombre}` });
}

async function manejador(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const ruta = url.pathname;

  if (ruta === '/api/imagenes' && req.method === 'GET') {
    return listar('imagenes')(req, res);
  }
  if (ruta === '/api/imagenes' && req.method === 'POST') {
    return guardarImagen(req, res);
  }

  if (ruta === '/api/contactos' && req.method === 'GET') return listar('contactos')(req, res);
  if (ruta === '/api/contactos' && req.method === 'POST') return guardar('contactos')(req, res);
  if (ruta === '/api/usuarios' && req.method === 'GET') return listar('usuarios')(req, res);
  if (ruta === '/api/usuarios' && req.method === 'POST') return guardar('usuarios')(req, res);

  if (ruta === '/api/sync') {
    const body = await obtenerCuerpo(req);
    const resultados = {};
    let total = 0;
    for (const tipo of ['contactos', 'usuarios', 'imagenes']) {
      if (body[tipo] && Array.isArray(body[tipo])) {
        const archivo = path.join(DATA_DIR, `${tipo}.json`);
        const lista = leerJSON(archivo);
        let count = 0;
        for (const item of body[tipo]) {
          if (tipo === 'imagenes' && item.src && item.src.startsWith('data:')) {
            const r = guardarImagenSync(item);
            if (r) resultados.imagenes = (resultados.imagenes || 0) + 1;
            continue;
          }
          item.id = Date.now() + count;
          item.fecha = item.fecha || new Date().toISOString();
          lista.push(item);
          count++;
        }
        if (tipo !== 'imagenes') {
          escribirJSON(archivo, lista);
          resultados[tipo] = count;
        }
        total += count;
      }
    }
    enviarJSON(res, { ok: true, sincronizados: resultados }, 201);
    broadcast({ type: 'notificacion', mensaje: `Sincronización completada: ${total} registros` });
    return;
  }

  if (ruta.startsWith('/uploads/')) {
    const filePath = path.join(UPLOADS_DIR, path.basename(ruta));
    const ext = path.extname(filePath);
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(content);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  let filePath = path.join(FRONTEND_DIR, ruta === '/' ? 'index.html' : ruta);
  const ext = path.extname(filePath);

  if (!fs.existsSync(filePath)) {
    filePath = path.join(FRONTEND_DIR, 'index.html');
  }

  const contentType = MIME[ext] || 'application/octet-stream';
  try {
    const content = fs.readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}

function guardarImagenSync(data) {
  const matches = data.src.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!matches) return null;
  const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
  const buffer = Buffer.from(matches[2], 'base64');
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
  const meta = { id: Date.now(), nombre: data.nombre, url: `/uploads/${filename}`, fecha: new Date().toISOString() };
  const archivo = path.join(DATA_DIR, 'imagenes.json');
  const lista = leerJSON(archivo);
  lista.push(meta);
  escribirJSON(archivo, lista);
  return meta;
}

const server = http.createServer(manejador);

server.on('upgrade', function (req, socket, head) {
  wss.handleUpgrade(req, socket, head, function (ws) {
    wss.emit('connection', ws, req);
  });
});

server.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
  console.log(`WebSocket en ws://localhost:${PORT}`);
});
