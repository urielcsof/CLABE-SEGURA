import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2, Package } from 'lucide-react';
import { ARCHIVOS_EXTENSION } from '../lib/extensionBundle';

interface CodeFilesViewProps {
  onDescargarZip: () => void;
  descargandoZip: boolean;
}

export default function CodeFilesView({
  onDescargarZip,
  descargandoZip,
}: CodeFilesViewProps) {
  const [archivoActivo, setArchivoActivo] = useState(ARCHIVOS_EXTENSION[0].nombre);
  const [copiado, setCopiado] = useState<string | null>(null);

  const actual =
    ARCHIVOS_EXTENSION.find((a) => a.nombre === archivoActivo) || ARCHIVOS_EXTENSION[0];
  const lineas = actual.contenido.split('\n');

  const copiarContenido = async () => {
    await navigator.clipboard.writeText(actual.contenido);
    setCopiado(actual.nombre);
    setTimeout(() => setCopiado(null), 2000);
  };

  const descargarArchivoIndividual = () => {
    const blob = new Blob([actual.contenido], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = actual.nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Código fuente completo de la extensión ({ARCHIVOS_EXTENSION.length} archivos)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manifest V3 puro sin dependencias externas: los 8 archivos base, Declaración de Privacidad (<span className="font-mono text-xs">privacidad.html</span> / <span className="font-mono text-xs">PRIVACIDAD.md</span>) y la carpeta <span className="font-mono text-xs">icons/</span> ya lista.
          </p>
        </div>
        <button
          type="button"
          onClick={onDescargarZip}
          disabled={descargandoZip}
          className="inline-flex items-center gap-2 self-start whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
        >
          <Package className="h-3.5 w-3.5" />
          {descargandoZip ? 'Empaquetando ZIP...' : 'Descargar extensión completa (.zip)'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr]">
        {/* Lista de archivos */}
        <nav className="self-start overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600">
            Carpeta raíz de la extensión
          </div>
          <ul className="divide-y divide-slate-100">
            {ARCHIVOS_EXTENSION.map((archivo) => {
              const seleccionado = archivo.nombre === actual.nombre;
              const numLineas = archivo.contenido.split('\n').length;
              return (
                <li key={archivo.nombre}>
                  <button
                    type="button"
                    onClick={() => setArchivoActivo(archivo.nombre)}
                    className={`flex w-full items-center justify-between px-4 py-3 text-left transition-colors ${
                      seleccionado
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-mono text-xs font-semibold">
                      <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                      {archivo.nombre}
                    </span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        seleccionado ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {numLineas} L
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Visor de código */}
        <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono text-sm font-bold text-slate-900">
                <span>{actual.nombre}</span>
                <span className="font-sans text-xs font-normal text-slate-400">·</span>
                <span className="font-sans text-xs font-normal text-slate-500 tabular-nums">
                  {lineas.length} líneas
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">{actual.descripcion}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={copiarContenido}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                {copiado === actual.nombre ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar código
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={descargarArchivoIndividual}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                Descargar
              </button>
            </div>
          </div>

          <div className="max-h-[640px] overflow-auto bg-slate-950 p-4 text-slate-100">
            <pre className="font-mono text-xs leading-6">
              <code>
                {lineas.map((linea, idx) => (
                  <div key={idx} className="flex">
                    <span className="mr-4 inline-block w-9 shrink-0 select-none text-right text-slate-600 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="whitespace-pre">{linea}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
