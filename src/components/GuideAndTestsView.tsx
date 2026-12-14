import React, { useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import { CASOS_PRUEBA_CORREOS, PROVEEDORES_INICIALES } from '../data/testCases';
import { formatearClabe } from '../lib/clabeEngine';
import { PRIVACIDAD_HTML, PRIVACIDAD_MD } from '../lib/extensionBundle';

interface GuideAndTestsViewProps {
  onProbarEnSimulador: (casoId: string) => void;
}

const PASOS_INSTALACION = [
  {
    numero: '01',
    titulo: 'Descarga y descomprime el paquete ZIP',
    detalle:
      'Haz clic en "Descargar ZIP" en la barra superior y extrae el contenido en una carpeta fija de tu computadora (por ejemplo: Documentos/clabe-segura). No borres esa carpeta después de cargarla.',
  },
  {
    numero: '02',
    titulo: 'Abre el gestor de extensiones de Chrome',
    detalle:
      'En una pestaña nueva de Google Chrome escribe chrome://extensions en la barra de direcciones y presiona Enter.',
  },
  {
    numero: '03',
    titulo: 'Activa el Modo de desarrollador',
    detalle:
      'En la esquina superior derecha de chrome://extensions enciende el interruptor "Modo de desarrollador" (Developer mode).',
  },
  {
    numero: '04',
    titulo: 'Carga la extensión sin empaquetar',
    detalle:
      'Haz clic en el botón "Cargar extensión sin empaquetar" (Load unpacked) y selecciona la carpeta que contiene manifest.json, background.js, content.js y la subcarpeta icons/.',
  },
  {
    numero: '05',
    titulo: 'Registra tus proveedores verificados y prueba',
    detalle:
      'Fija CLABE Segura en tu barra de Chrome, abre "Administrar proveedores y opciones", da de alta los proveedores de prueba abajo y abre cualquier correo en Gmail o Outlook Web.',
  },
];

export default function GuideAndTestsView({ onProbarEnSimulador }: GuideAndTestsViewProps) {
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  const copiarCorreo = async (id: string, texto: string) => {
    await navigator.clipboard.writeText(texto);
    setCopiadoId(id);
    setTimeout(() => setCopiadoId(null), 2000);
  };

  return (
    <div className="space-y-10">
      {/* Instrucciones paso a paso */}
      <section className="space-y-5">
        <div className="border-b border-slate-200 pb-4">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Instalación en Chrome y correos de prueba
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sigue estos cinco pasos para cargar la extensión en modo desarrollador hoy mismo y valida cada uno de los 5 escenarios.
          </p>
        </div>

        <ol className="grid grid-cols-1 gap-4 md:grid-cols-5">
          {PASOS_INSTALACION.map((paso) => (
            <li
              key={paso.numero}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="font-mono text-xs font-bold text-slate-400">{paso.numero}</div>
              <h2 className="mt-1.5 text-sm font-bold text-slate-900">{paso.titulo}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{paso.detalle}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Datos base a dar de alta para las pruebas */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">
          Proveedores base recomendados para disparar las 5 pruebas
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Da de alta estos dos proveedores en la página de Opciones de tu extensión antes de probar los 5 correos de abajo.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-semibold">Nombre del proveedor</th>
                <th className="py-2 pr-3 font-semibold">Dominio verificado</th>
                <th className="py-2 pr-3 font-semibold">RFC</th>
                <th className="py-2 font-semibold">CLABE verificada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PROVEEDORES_INICIALES.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">{p.nombre}</td>
                  <td className="py-2.5 pr-3 font-mono text-slate-700">{p.dominio}</td>
                  <td className="py-2.5 pr-3 font-mono text-slate-700">{p.rfc}</td>
                  <td className="py-2.5 font-mono text-slate-900 tabular-nums">
                    {formatearClabe(p.clabe)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5 correos de prueba listos para copiar */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            5 correos de prueba listos para copiar y pegar
          </h2>
          <p className="text-xs text-slate-600">
            Cada correo dispara exactamente uno de los cinco comportamientos obligatorios de CLABE Segura.
          </p>
        </div>

        <div className="space-y-4">
          {CASOS_PRUEBA_CORREOS.map((caso) => {
            const textoCompleto = `De: ${caso.remitente}\nAsunto: ${caso.asunto}\n\n${caso.cuerpo}`;
            const etiquetaEsperada =
              caso.resultadoEsperado === 'verificado'
                ? 'Dispara insignia verde'
                : caso.resultadoEsperado === 'fraude'
                  ? 'Dispara alerta roja fija'
                  : 'Dispara alerta amarilla';

            const colorEsperado =
              caso.resultadoEsperado === 'verificado'
                ? 'text-emerald-700'
                : caso.resultadoEsperado === 'fraude'
                  ? 'text-red-700'
                  : 'text-amber-700';

            return (
              <article
                key={caso.id}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <h3 className="text-sm font-bold text-slate-900">{caso.etiqueta}</h3>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className={`font-semibold ${colorEsperado}`}>{etiquetaEsperada}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{caso.resumen}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => copiarCorreo(caso.id, textoCompleto)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      {copiadoId === caso.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar texto
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onProbarEnSimulador(caso.id)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Play className="h-3 w-3" />
                      Probar en simulador
                    </button>
                  </div>
                </div>

                <div className="mt-3.5 space-y-1.5 text-xs">
                  <div className="text-slate-600">
                    <strong className="text-slate-900">De:</strong>{' '}
                    <span className="font-mono text-slate-800">{caso.remitente}</span>
                  </div>
                  <div className="text-slate-600">
                    <strong className="text-slate-900">Asunto:</strong> {caso.asunto}
                  </div>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-sans text-xs leading-relaxed text-slate-800">
                    {caso.cuerpo}
                  </pre>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Declaración de Privacidad y ficha Chrome Web Store */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Declaración de Privacidad y ficha de Chrome Web Store
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Explica con claridad por qué la extensión lee correos abiertos en Gmail/Outlook Web de forma 100% local, lista para publicar.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => copiarCorreo('privacidad_md', PRIVACIDAD_MD)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copiadoId === 'privacidad_md' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copiada
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar Declaración (.md)
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([PRIVACIDAD_HTML], { type: 'text/html;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'privacidad.html';
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Descargar privacidad.html
            </button>
          </div>
        </div>

        <pre className="mt-4 max-h-[420px] overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-sans text-xs leading-relaxed text-slate-800">
          {PRIVACIDAD_MD}
        </pre>
      </section>
    </div>
  );
}
