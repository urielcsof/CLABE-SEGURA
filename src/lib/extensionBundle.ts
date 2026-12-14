import JSZip from 'jszip';

import manifestRaw from '../../extension/manifest.json?raw';
import backgroundRaw from '../../extension/background.js?raw';
import contentJsRaw from '../../extension/content.js?raw';
import contentCssRaw from '../../extension/content.css?raw';
import popupHtmlRaw from '../../extension/popup.html?raw';
import popupJsRaw from '../../extension/popup.js?raw';
import optionsHtmlRaw from '../../extension/options.html?raw';
import optionsJsRaw from '../../extension/options.js?raw';

export const IMAGENES_GENERADAS = {
  icon: '/src/assets/images/clabe_segura_icon_1797260408250.jpg',
  marquee: '/src/assets/images/store_marquee_banner_1797260405748.jpg',
  smallTile: '/src/assets/images/store_small_tile_1797260408049.jpg',
  preview: '/src/assets/images/fraud_alert_preview_1797260408872.jpg',
} as const;

export interface ArchivoExtension {
  nombre: string;
  lenguaje: 'json' | 'javascript' | 'css' | 'html';
  descripcion: string;
  contenido: string;
}

export const ARCHIVOS_EXTENSION: ArchivoExtension[] = [
  {
    nombre: 'manifest.json',
    lenguaje: 'json',
    descripcion: 'Configuración Manifest V3, permisos locales mínimos y reglas de inyección en Gmail y Outlook Web.',
    contenido: manifestRaw,
  },
  {
    nombre: 'background.js',
    lenguaje: 'javascript',
    descripcion: 'Service worker local: inicializa chrome.storage.local, guarda alertas deduplicadas y administra el badge.',
    contenido: backgroundRaw,
  },
  {
    nombre: 'content.js',
    lenguaje: 'javascript',
    descripcion: 'Extracción DOM con selectores de respaldo, regex CLABE/RFC, Levenshtein, Punycode/homógrafos y banners.',
    contenido: contentJsRaw,
  },
  {
    nombre: 'content.css',
    lenguaje: 'css',
    descripcion: 'Estilos encapsulados (.cs-) para la alerta roja fija, insignia verde discreta y alerta amarilla.',
    contenido: contentCssRaw,
  },
  {
    nombre: 'popup.html',
    lenguaje: 'html',
    descripcion: 'Interfaz del menú emergente en español mexicano con métricas y lista de alertas recientes.',
    contenido: popupHtmlRaw,
  },
  {
    nombre: 'popup.js',
    lenguaje: 'javascript',
    descripcion: 'Lógica del popup: encendido/pausa local, conteos en vivo y acceso rápido a Opciones.',
    contenido: popupJsRaw,
  },
  {
    nombre: 'options.html',
    lenguaje: 'html',
    descripcion: 'Página de administración de proveedores verificados e historial de alertas con exportación CSV.',
    contenido: optionsHtmlRaw,
  },
  {
    nombre: 'options.js',
    lenguaje: 'javascript',
    descripcion: 'CRUD en chrome.storage.local, validación Banxico de CLABE, validación RFC y descarga CSV UTF-8.',
    contenido: optionsJsRaw,
  },
];

/**
 * Redimensiona una imagen generada a PNG exacto (16x16, 48x48 o 128x128) usando Canvas del navegador.
 */
export async function generarIconoPngBlob(srcUrl: string, size: number): Promise<Blob> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('No se pudo cargar el ícono base.'));
    el.src = srcUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Contexto Canvas no disponible.');

  // Esquinas suavemente redondeadas para look nativo de extensión Chrome
  const radio = Math.round(size * 0.2);
  ctx.beginPath();
  ctx.moveTo(radio, 0);
  ctx.lineTo(size - radio, 0);
  ctx.quadraticCurveTo(size, 0, size, radio);
  ctx.lineTo(size, size - radio);
  ctx.quadraticCurveTo(size, size, size - radio, size);
  ctx.lineTo(radio, size);
  ctx.quadraticCurveTo(0, size, 0, size - radio);
  ctx.lineTo(0, radio);
  ctx.quadraticCurveTo(0, 0, radio, 0);
  ctx.closePath();
  ctx.clip();

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, size, size);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Error al exportar PNG.'));
    }, 'image/png');
  });
}

/**
 * Empaqueta la extensión completa lista para descomprimir y cargar con "Cargar extensión sin empaquetar".
 */
export async function descargarPaqueteExtensionZip(): Promise<void> {
  const zip = new JSZip();

  // 1. Los 8 archivos obligatorios en la raíz de la carpeta de la extensión
  for (const archivo of ARCHIVOS_EXTENSION) {
    zip.file(archivo.nombre, archivo.contenido);
  }

  // 2. Íconos PNG oficiales en icons/icon16.png, icon48.png, icon128.png
  const [icon16, icon48, icon128] = await Promise.all([
    generarIconoPngBlob(IMAGENES_GENERADAS.icon, 16),
    generarIconoPngBlob(IMAGENES_GENERADAS.icon, 48),
    generarIconoPngBlob(IMAGENES_GENERADAS.icon, 128),
  ]);
  zip.file('icons/icon16.png', icon16);
  zip.file('icons/icon48.png', icon48);
  zip.file('icons/icon128.png', icon128);

  // 3. Miniaturas promocionales para Chrome Web Store en carpeta store/
  const cargarImagenBlob = async (url: string) => {
    const resp = await fetch(url);
    return resp.blob();
  };
  const [marqueeBlob, tileBlob, previewBlob] = await Promise.all([
    cargarImagenBlob(IMAGENES_GENERADAS.marquee),
    cargarImagenBlob(IMAGENES_GENERADAS.smallTile),
    cargarImagenBlob(IMAGENES_GENERADAS.preview),
  ]);
  zip.file('store/marquee-promocional.jpg', marqueeBlob);
  zip.file('store/miniatura-tienda.jpg', tileBlob);
  zip.file('store/captura-editorial.jpg', previewBlob);

  // 4. Guía rápida LEEME.txt en español mexicano
  zip.file(
    'LEEME.txt',
    `CLABE Segura — Extensión de Chrome (Manifest V3)
================================================

Cómo instalar en modo desarrollador:
1. Descomprime este archivo ZIP en una carpeta permanente (por ejemplo: Documentos/clabe-segura).
2. Abre Google Chrome y escribe en la barra de direcciones: chrome://extensions
3. Activa el interruptor "Modo de desarrollador" en la esquina superior derecha.
4. Haz clic en "Cargar extensión sin empaquetar" (Load unpacked) y selecciona la carpeta descomprimida.
5. Fija el ícono de CLABE Segura en tu barra de extensiones y entra a "Opciones" para dar de alta tus proveedores verificados.

Privacidad:
Todo el procesamiento y almacenamiento ocurren 100% de forma local en chrome.storage.local. No se envían correos ni datos bancarios a ningún servidor externo.
`
  );

  const contenido = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(contenido);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'clabe-segura-extension-chrome.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
