import React, { useState } from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import { IMAGENES_GENERADAS, generarIconoPngBlob } from '../lib/extensionBundle';

export default function AssetsGalleryView() {
  const [descargando, setDescargando] = useState<string | null>(null);
  const [fallosImg, setFallosImg] = useState<Record<string, boolean>>({});

  const descargarIcono = async (size: 16 | 48 | 128) => {
    setDescargando(`icon${size}`);
    try {
      const blob = await generarIconoPngBlob(IMAGENES_GENERADAS.icon, size);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `icon${size}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDescargando(null);
    }
  };

  const descargarImagenOriginal = async (src: string, filename: string) => {
    setDescargando(filename);
    try {
      const resp = await fetch(src);
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDescargando(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Íconos de extensión y miniaturas para Chrome Web Store
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Todos los activos gráficos se incluyen automáticamente en el paquete ZIP dentro de <span className="font-mono text-xs">icons/</span> y <span className="font-mono text-xs">store/</span>, o puedes descargar cada archivo por separado.
        </p>
      </div>

      {/* Sección de íconos PNG exactos para manifest.json */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[220px_1fr]">
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-6">
            {fallosImg.icon ? (
              <div className="flex h-32 w-32 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400">
                <ShieldCheck className="h-14 w-14" />
              </div>
            ) : (
              <img
                src={IMAGENES_GENERADAS.icon}
                alt="Ícono maestro de CLABE Segura"
                referrerPolicy="no-referrer"
                onError={() => setFallosImg((prev) => ({ ...prev, icon: true }))}
                className="h-32 w-32 rounded-2xl object-cover shadow-sm"
              />
            )}
          </div>

          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Íconos oficiales Manifest V3 (PNG con bordes redondeados)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Chrome requiere tres resoluciones exactas declaradas en <span className="font-mono">manifest.json</span>: barra de herramientas (16px), administración de extensiones (48px) y ficha de Chrome Web Store (128px).
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-5">
              {([128, 48, 16] as const).map((size) => (
                <div key={size} className="flex flex-col items-start gap-2">
                  <div className="flex h-16 items-end">
                    <img
                      src={IMAGENES_GENERADAS.icon}
                      alt={`Vista previa ${size} por ${size} píxeles`}
                      referrerPolicy="no-referrer"
                      style={{
                        width: size === 128 ? 64 : size,
                        height: size === 128 ? 64 : size,
                      }}
                      className="rounded-md border border-slate-200 object-cover"
                    />
                  </div>
                  <div className="font-mono text-xs text-slate-600 tabular-nums">
                    icon{size}.png · {size}×{size}
                  </div>
                  <button
                    type="button"
                    onClick={() => descargarIcono(size)}
                    disabled={descargando === `icon${size}`}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Descargar PNG
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Miniaturas y banners promocionales */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {[
          {
            key: 'marquee',
            src: IMAGENES_GENERADAS.marquee,
            archivo: 'marquee-promocional.jpg',
            titulo: 'Banner Marquee promocional',
            meta: '16:9 · Destacado Chrome Web Store',
            descripcion: 'Composición panorámica para el encabezado principal en tienda y documentación.',
          },
          {
            key: 'smallTile',
            src: IMAGENES_GENERADAS.smallTile,
            archivo: 'miniatura-tienda.jpg',
            titulo: 'Miniatura promocional pequeña',
            meta: '4:3 · Tarjeta de catálogo',
            descripcion: 'Escudo de protección SPEI diseñado para el mosaico de búsqueda de Chrome Web Store.',
          },
          {
            key: 'preview',
            src: IMAGENES_GENERADAS.preview,
            archivo: 'captura-editorial.jpg',
            titulo: 'Portada editorial de producto',
            meta: '16:9 · Ficha y material de difusión',
            descripcion: 'Visualización limpia orientada a pequeños negocios y freelancers en México.',
          },
        ].map((item) => (
          <article
            key={item.key}
            className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
          >
            <div className="aspect-video w-full overflow-hidden bg-slate-100">
              {fallosImg[item.key] ? (
                <div className="flex h-full w-full items-center justify-center bg-slate-900 text-slate-400">
                  <ShieldCheck className="h-10 w-10" />
                </div>
              ) : (
                <img
                  src={item.src}
                  alt={item.titulo}
                  referrerPolicy="no-referrer"
                  onError={() => setFallosImg((prev) => ({ ...prev, [item.key]: true }))}
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <div className="text-xs text-slate-500">{item.meta}</div>
                <h3 className="mt-1 text-sm font-bold text-slate-900">{item.titulo}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.descripcion}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => descargarImagenOriginal(item.src, item.archivo)}
                  disabled={descargando === item.archivo}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Descargar imagen
                </button>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
