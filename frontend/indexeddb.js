const DB_NAME = 'MiProjectoDB';
const DB_VERSION = 3;

let db = null;
let dbReady = null;

function initDB() {
  if (dbReady) return dbReady;
  dbReady = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const database = e.target.result;

      if (!database.objectStoreNames.contains('imagenes')) {
        const store = database.createObjectStore('imagenes', { keyPath: 'id', autoIncrement: true });
        store.createIndex('nombre', 'nombre', { unique: false });
      }

      if (!database.objectStoreNames.contains('contactos')) {
        const store = database.createObjectStore('contactos', { keyPath: 'id', autoIncrement: true });
        store.createIndex('fecha', 'fecha', { unique: false });
      }

      if (!database.objectStoreNames.contains('usuarios')) {
        const store = database.createObjectStore('usuarios', { keyPath: 'id', autoIncrement: true });
        store.createIndex('usuario', 'usuario', { unique: true });
      }

      if (!database.objectStoreNames.contains('historial')) {
        const store = database.createObjectStore('historial', { keyPath: 'id', autoIncrement: true });
        store.createIndex('tipo', 'tipo', { unique: false });
        store.createIndex('fecha', 'fecha', { unique: false });
      }
    };

    request.onsuccess = (e) => {
      db = e.target.result;
      resolve(db);
    };

    request.onerror = (e) => {
      dbReady = null;
      reject(new Error('Error al abrir IndexedDB: ' + e.target.error));
    };
  });
  return dbReady;
}

function transaction(storeName, mode) {
  return db.transaction(storeName, mode).objectStore(storeName);
}

async function agregar(storeName, data) {
  await initDB();
  return new Promise((resolve, reject) => {
    const request = transaction(storeName, 'readwrite').add(data);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Error al agregar en ' + storeName));
  });
}

async function obtenerTodos(storeName) {
  await initDB();
  return new Promise((resolve, reject) => {
    const request = transaction(storeName, 'readonly').getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Error al obtener ' + storeName));
  });
}

async function obtenerPorId(storeName, id) {
  await initDB();
  return new Promise((resolve, reject) => {
    const request = transaction(storeName, 'readonly').get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Error al obtener de ' + storeName));
  });
}

async function eliminar(storeName, id) {
  await initDB();
  return new Promise((resolve, reject) => {
    const request = transaction(storeName, 'readwrite').delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error('Error al eliminar de ' + storeName));
  });
}

async function contar(storeName) {
  await initDB();
  return new Promise((resolve, reject) => {
    const request = transaction(storeName, 'readonly').count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Error al contar ' + storeName));
  });
}

async function obtenerPorIndice(storeName, indexName, valor) {
  await initDB();
  return new Promise((resolve, reject) => {
    const request = transaction(storeName, 'readonly').index(indexName).getAll(valor);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Error al buscar en ' + storeName));
  });
}

async function migrarDesdeLocalStorage() {
  const guardadas = localStorage.getItem('galeriaImagenes');
  if (!guardadas) return 0;

  const datos = JSON.parse(guardadas);
  let migradas = 0;

  for (const img of datos) {
    try {
      await agregar('imagenes', {
        src: img.src,
        nombre: img.nombre,
        fecha: new Date().toISOString()
      });
      migradas++;
    } catch (e) {
      console.warn('Error migrando imagen:', e);
    }
  }

  localStorage.removeItem('galeriaImagenes');
  return migradas;
}

async function registrarAccion(tipo, detalle) {
  try {
    await initDB();
    if (db && db.objectStoreNames.contains('historial')) {
      await agregar('historial', {
        tipo: tipo,
        detalle: detalle,
        fecha: new Date().toISOString()
      });
    }
  } catch (e) {
    console.warn('Error registrando acción:', e);
  }
}

async function obtenerHistorial(limite) {
  await initDB();
  if (!db || !db.objectStoreNames.contains('historial')) return [];
  return new Promise((resolve, reject) => {
    const request = transaction('historial', 'readonly')
      .index('fecha')
      .openCursor(null, 'prev');
    const items = [];
    request.onsuccess = function (e) {
      const cursor = e.target.result;
      if (cursor && items.length < (limite || 50)) {
        items.push(cursor.value);
        cursor.continue();
      } else {
        resolve(items);
      }
    };
    request.onerror = () => reject(new Error('Error al leer historial'));
  });
}
