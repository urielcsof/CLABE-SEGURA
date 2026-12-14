/**
 * CLABE Segura — background.js (Service Worker Manifest V3)
 *
 * Responsabilidades:
 * 1. Inicializar la estructura de datos local en chrome.storage.local (sin servidores externos).
 * 2. Recibir y persistir alertas detectadas desde content.js con deduplicación.
 * 3. Actualizar o dar de alta proveedores verificados cuando el usuario lo confirma explícitamente.
 * 4. Administrar la insignia (badge) del ícono y la apertura de la página de opciones.
 */

const CLAVES_STORAGE = {
  PROVEEDORES: 'proveedores',
  ALERTAS: 'alertas',
  ACTIVA: 'extensionActiva'
};

const MAX_ALERTAS = 500;
const VENTANA_DEDUPLICACION_MS = 1000 * 60 * 10; // 10 minutos

/**
 * Inicializa el almacenamiento local la primera vez que se instala la extensión.
 */
chrome.runtime.onInstalled.addListener(async () => {
  const estado = await chrome.storage.local.get([
    CLAVES_STORAGE.PROVEEDORES,
    CLAVES_STORAGE.ALERTAS,
    CLAVES_STORAGE.ACTIVA
  ]);

  const inicializacion = {};
  if (!Array.isArray(estado.proveedores)) {
    inicializacion.proveedores = [];
  }
  if (!Array.isArray(estado.alertas)) {
    inicializacion.alertas = [];
  }
  if (typeof estado.extensionActiva !== 'boolean') {
    inicializacion.extensionActiva = true;
  }

  if (Object.keys(inicializacion).length > 0) {
    await chrome.storage.local.set(inicializacion);
  }

  await actualizarBadgeGlobal();
});

/**
 * Actualiza el texto y color del badge en el ícono de la barra de Chrome.
 */
async function actualizarBadgeGlobal(forzarAlerta = false) {
  const { extensionActiva = true } = await chrome.storage.local.get([CLAVES_STORAGE.ACTIVA]);

  if (!extensionActiva) {
    await chrome.action.setBadgeText({ text: 'OFF' });
    await chrome.action.setBadgeBackgroundColor({ color: '#64748B' });
    return;
  }

  if (forzarAlerta) {
    await chrome.action.setBadgeText({ text: '!' });
    await chrome.action.setBadgeBackgroundColor({ color: '#DC2626' });
  } else {
    await chrome.action.setBadgeText({ text: '' });
  }
}

/**
 * Genera un identificador único local sin dependencias externas.
 */
function generarId(prefijo = 'id') {
  return `${prefijo}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Normaliza un dominio (minúsculas, sin espacios, sin @ ni protocolo).
 */
function normalizarDominio(valor) {
  if (!valor) return '';
  return String(valor)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^.*@/, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '');
}

/**
 * Normaliza una CLABE dejando únicamente los dígitos.
 */
function normalizarClabe(valor) {
  return String(valor || '').replace(/\D/g, '');
}

/**
 * Normaliza un RFC en mayúsculas sin espacios ni guiones.
 */
function normalizarRfc(valor) {
  return String(valor || '').trim().toUpperCase().replace(/[\s-]/g, '');
}

/**
 * Registra una alerta en chrome.storage.local evitando duplicados inmediatos del mismo correo.
 */
async function registrarAlerta(payload) {
  const { alertas = [] } = await chrome.storage.local.get([CLAVES_STORAGE.ALERTAS]);
  const ahora = Date.now();

  const firma = [
    payload.tipo || '',
    (payload.remitente || '').toLowerCase(),
    payload.clabeDetectada || '',
    payload.rfcDetectado || '',
    payload.motivo || ''
  ].join('|');

  const esDuplicadoReciente = alertas.some((a) => {
    const tiempoAlerta = new Date(a.fecha).getTime();
    return a.firma === firma && ahora - tiempoAlerta < VENTANA_DEDUPLICACION_MS;
  });

  if (esDuplicadoReciente) {
    return { guardada: false, duplicado: true };
  }

  const nuevaAlerta = {
    id: generarId('alerta'),
    fecha: new Date().toISOString(),
    tipo: payload.tipo || 'fraude', // 'fraude' | 'no_verificado' | 'actualizacion'
    remitente: payload.remitente || 'Desconocido',
    dominioRemitente: payload.dominioRemitente || '',
    proveedorRelacionado: payload.proveedorRelacionado || '',
    motivo: payload.motivo || 'Discrepancia detectada',
    clabeDetectada: payload.clabeDetectada || '',
    clabeVerificada: payload.clabeVerificada || '',
    rfcDetectado: payload.rfcDetectado || '',
    rfcVerificado: payload.rfcVerificado || '',
    asunto: payload.asunto || '',
    servicio: payload.servicio || '',
    firma
  };

  const listaActualizada = [nuevaAlerta, ...alertas].slice(0, MAX_ALERTAS);
  await chrome.storage.local.set({ [CLAVES_STORAGE.ALERTAS]: listaActualizada });

  if (nuevaAlerta.tipo === 'fraude') {
    await actualizarBadgeGlobal(true);
  }

  return { guardada: true, alerta: nuevaAlerta };
}

/**
 * Actualiza un proveedor verificado existente tras confirmación explícita del usuario.
 */
async function actualizarProveedorDesdeCorreo(payload) {
  const { proveedores = [] } = await chrome.storage.local.get([CLAVES_STORAGE.PROVEEDORES]);
  const indice = proveedores.findIndex((p) => p.id === payload.proveedorId);

  if (indice === -1) {
    return { ok: false, error: 'No se encontró el proveedor en el registro local.' };
  }

  const actual = proveedores[indice];
  const nuevaClabe = payload.nuevaClabe ? normalizarClabe(payload.nuevaClabe) : actual.clabe;
  const nuevoDominio = payload.nuevoDominio ? normalizarDominio(payload.nuevoDominio) : actual.dominio;
  const nuevoRfc = payload.nuevoRfc ? normalizarRfc(payload.nuevoRfc) : actual.rfc;

  if (nuevaClabe && nuevaClabe.length !== 18) {
    return { ok: false, error: 'La CLABE debe tener exactamente 18 dígitos.' };
  }

  const actualizado = {
    ...actual,
    clabe: nuevaClabe,
    dominio: nuevoDominio,
    rfc: nuevoRfc,
    actualizadoEn: new Date().toISOString()
  };

  proveedores[indice] = actualizado;
  await chrome.storage.local.set({ [CLAVES_STORAGE.PROVEEDORES]: proveedores });

  await registrarAlerta({
    tipo: 'actualizacion',
    remitente: payload.remitente || nuevoDominio,
    dominioRemitente: nuevoDominio,
    proveedorRelacionado: actualizado.nombre,
    motivo: 'Registro actualizado manualmente tras confirmación explícita',
    clabeDetectada: nuevaClabe,
    clabeVerificada: actual.clabe,
    rfcDetectado: nuevoRfc,
    rfcVerificado: actual.rfc,
    servicio: payload.servicio || ''
  });

  await actualizarBadgeGlobal(false);
  return { ok: true, proveedor: actualizado };
}

/**
 * Agrega un nuevo proveedor verificado desde la alerta amarilla en el correo.
 */
async function agregarProveedorRapido(payload) {
  const nombre = String(payload.nombre || '').trim();
  const dominio = normalizarDominio(payload.dominio);
  const clabe = normalizarClabe(payload.clabe);
  const rfc = normalizarRfc(payload.rfc);

  if (!nombre) {
    return { ok: false, error: 'Ingresa el nombre del proveedor.' };
  }
  if (!dominio || !dominio.includes('.')) {
    return { ok: false, error: 'Ingresa un dominio de correo válido (ej. proveedor.com.mx).' };
  }
  if (clabe.length !== 18) {
    return { ok: false, error: 'La CLABE debe contener exactamente 18 dígitos.' };
  }

  const { proveedores = [] } = await chrome.storage.local.get([CLAVES_STORAGE.PROVEEDORES]);

  const yaExiste = proveedores.some((p) => normalizarDominio(p.dominio) === dominio);
  if (yaExiste) {
    return { ok: false, error: `Ya existe un proveedor registrado con el dominio ${dominio}.` };
  }

  const nuevoProveedor = {
    id: generarId('prov'),
    nombre,
    dominio,
    rfc,
    clabe,
    creadoEn: new Date().toISOString(),
    actualizadoEn: new Date().toISOString()
  };

  proveedores.push(nuevoProveedor);
  await chrome.storage.local.set({ [CLAVES_STORAGE.PROVEEDORES]: proveedores });

  return { ok: true, proveedor: nuevoProveedor };
}

/**
 * Escucha cambios de estado activo para reflejar el badge de inmediato.
 */
chrome.storage.onChanged.addListener((cambios, area) => {
  if (area === 'local' && cambios[CLAVES_STORAGE.ACTIVA]) {
    actualizarBadgeGlobal(false);
  }
});

/**
 * Enrutador central de mensajes entre content.js, popup.js y options.js.
 */
chrome.runtime.onMessage.addListener((mensaje, _sender, sendResponse) => {
  (async () => {
    try {
      switch (mensaje?.accion) {
        case 'OBTENER_DATOS': {
          const datos = await chrome.storage.local.get([
            CLAVES_STORAGE.PROVEEDORES,
            CLAVES_STORAGE.ACTIVA
          ]);
          sendResponse({
            ok: true,
            proveedores: Array.isArray(datos.proveedores) ? datos.proveedores : [],
            extensionActiva: typeof datos.extensionActiva === 'boolean' ? datos.extensionActiva : true
          });
          break;
        }

        case 'REGISTRAR_ALERTA': {
          const res = await registrarAlerta(mensaje.payload || {});
          sendResponse({ ok: true, ...res });
          break;
        }

        case 'ACTUALIZAR_PROVEEDOR': {
          const res = await actualizarProveedorDesdeCorreo(mensaje.payload || {});
          sendResponse(res);
          break;
        }

        case 'AGREGAR_PROVEEDOR': {
          const res = await agregarProveedorRapido(mensaje.payload || {});
          sendResponse(res);
          break;
        }

        case 'ABRIR_OPCIONES': {
          const params = mensaje.params ? `?${new URLSearchParams(mensaje.params).toString()}` : '';
          const url = chrome.runtime.getURL(`options.html${params}`);
          await chrome.tabs.create({ url });
          sendResponse({ ok: true });
          break;
        }

        case 'LIMPIAR_BADGE': {
          await actualizarBadgeGlobal(false);
          sendResponse({ ok: true });
          break;
        }

        default:
          sendResponse({ ok: false, error: 'Acción no reconocida.' });
      }
    } catch (error) {
      sendResponse({ ok: false, error: error?.message || 'Error interno en el service worker.' });
    }
  })();

  // Mantener el canal abierto para respuestas asíncronas
  return true;
});
