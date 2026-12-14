/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  type AlertaRegistro,
  type ProveedorVerificado,
  normalizarClabe,
  normalizarDominio,
  normalizarRfc,
} from './lib/clabeEngine';
import { PROVEEDORES_INICIALES } from './data/testCases';
import { descargarPaqueteExtensionZip } from './lib/extensionBundle';
import SimulatorView from './components/SimulatorView';
import ProvidersView from './components/ProvidersView';
import CodeFilesView from './components/CodeFilesView';
import GuideAndTestsView from './components/GuideAndTestsView';
import AssetsGalleryView from './components/AssetsGalleryView';

type SeccionActiva = 'simulador' | 'proveedores' | 'archivos' | 'pruebas' | 'activos';

const STORAGE_KEYS = {
  PROVEEDORES: 'clabe_segura_sim_proveedores_v1',
  ALERTAS: 'clabe_segura_sim_alertas_v1',
  ACTIVA: 'clabe_segura_sim_activa_v1',
};

function leerLocal<T>(clave: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(clave);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [seccion, setSeccion] = useState<SeccionActiva>('simulador');
  const [casoActivoId, setCasoActivoId] = useState<string>('caso_clabe_cambiada');
  const [descargandoZip, setDescargandoZip] = useState(false);

  const [proveedores, setProveedores] = useState<ProveedorVerificado[]>(() =>
    leerLocal(STORAGE_KEYS.PROVEEDORES, PROVEEDORES_INICIALES)
  );
  const [alertas, setAlertas] = useState<AlertaRegistro[]>(() =>
    leerLocal(STORAGE_KEYS.ALERTAS, [])
  );
  const [extensionActiva, setExtensionActiva] = useState<boolean>(() =>
    leerLocal(STORAGE_KEYS.ACTIVA, true)
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PROVEEDORES, JSON.stringify(proveedores));
    } catch {
      // Ignorar si localStorage está restringido
    }
  }, [proveedores]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ALERTAS, JSON.stringify(alertas));
    } catch {
      // Ignorar si localStorage está restringido
    }
  }, [alertas]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVA, JSON.stringify(extensionActiva));
    } catch {
      // Ignorar si localStorage está restringido
    }
  }, [extensionActiva]);

  const handleDescargarZip = async () => {
    setDescargandoZip(true);
    try {
      await descargarPaqueteExtensionZip();
    } finally {
      setDescargandoZip(false);
    }
  };

  const registrarAlerta = useCallback((payload: Omit<AlertaRegistro, 'id' | 'fecha'>) => {
    setAlertas((prev) => {
      const firma = [
        payload.tipo,
        payload.remitente.toLowerCase(),
        payload.clabeDetectada,
        payload.rfcDetectado,
        payload.motivo,
      ].join('|');

      const ultima = prev[0];
      if (ultima) {
        const firmaUltima = [
          ultima.tipo,
          ultima.remitente.toLowerCase(),
          ultima.clabeDetectada,
          ultima.rfcDetectado,
          ultima.motivo,
        ].join('|');
        if (firma === firmaUltima) return prev;
      }

      const nueva: AlertaRegistro = {
        ...payload,
        id: `alerta_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        fecha: new Date().toISOString(),
      };
      return [nueva, ...prev].slice(0, 200);
    });
  }, []);

  const actualizarProveedorDesdeAlerta = useCallback(
    (
      proveedorId: string,
      cambios: { clabe: string; dominio: string; rfc: string },
      remitente: string,
      servicio: 'Gmail' | 'Outlook Web'
    ) => {
      let nombreProv = '';
      let clabeAnterior = '';
      let rfcAnterior = '';

      setProveedores((prev) =>
        prev.map((p) => {
          if (p.id !== proveedorId) return p;
          nombreProv = p.nombre;
          clabeAnterior = p.clabe;
          rfcAnterior = p.rfc;
          return {
            ...p,
            clabe: cambios.clabe ? normalizarClabe(cambios.clabe) : p.clabe,
            dominio: cambios.dominio ? normalizarDominio(cambios.dominio) : p.dominio,
            rfc: cambios.rfc ? normalizarRfc(cambios.rfc) : p.rfc,
            actualizadoEn: new Date().toISOString(),
          };
        })
      );

      if (nombreProv) {
        registrarAlerta({
          tipo: 'actualizacion',
          remitente,
          dominioRemitente: normalizarDominio(cambios.dominio || remitente),
          proveedorRelacionado: nombreProv,
          motivo: 'Registro actualizado manualmente tras confirmación explícita',
          clabeDetectada: normalizarClabe(cambios.clabe),
          clabeVerificada: clabeAnterior,
          rfcDetectado: normalizarRfc(cambios.rfc),
          rfcVerificado: rfcAnterior,
          asunto: 'Actualización confirmada',
          servicio,
        });
      }
    },
    [registrarAlerta]
  );

  const guardarProveedor = useCallback(
    (datos: { id?: string; nombre: string; dominio: string; rfc: string; clabe: string }) => {
      const dom = normalizarDominio(datos.dominio);
      const clabeLimpia = normalizarClabe(datos.clabe);
      const rfcLimpio = normalizarRfc(datos.rfc);

      if (!datos.nombre.trim()) return { ok: false, error: 'Ingresa el nombre del proveedor.' };
      if (!dom || !dom.includes('.')) return { ok: false, error: 'Dominio inválido.' };
      if (clabeLimpia.length !== 18) return { ok: false, error: 'La CLABE debe tener 18 dígitos.' };

      const duplicado = proveedores.find(
        (p) => normalizarDominio(p.dominio) === dom && p.id !== datos.id
      );
      if (duplicado) {
        return {
          ok: false,
          error: `Ya existe un proveedor con el dominio ${dom} (${duplicado.nombre}).`,
        };
      }

      const ahora = new Date().toISOString();
      if (datos.id) {
        setProveedores((prev) =>
          prev.map((p) =>
            p.id === datos.id
              ? {
                  ...p,
                  nombre: datos.nombre.trim(),
                  dominio: dom,
                  rfc: rfcLimpio,
                  clabe: clabeLimpia,
                  actualizadoEn: ahora,
                }
              : p
          )
        );
      } else {
        const nuevo: ProveedorVerificado = {
          id: `prov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          nombre: datos.nombre.trim(),
          dominio: dom,
          rfc: rfcLimpio,
          clabe: clabeLimpia,
          creadoEn: ahora,
          actualizadoEn: ahora,
        };
        setProveedores((prev) => [nuevo, ...prev]);
      }

      return { ok: true };
    },
    [proveedores]
  );

  const eliminarProveedor = useCallback((id: string) => {
    setProveedores((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const navItems: { id: SeccionActiva; etiqueta: string }[] = [
    { id: 'simulador', etiqueta: 'Simulador' },
    { id: 'proveedores', etiqueta: 'Proveedores' },
    { id: 'archivos', etiqueta: 'Archivos' },
    { id: 'pruebas', etiqueta: 'Pruebas' },
    { id: 'activos', etiqueta: 'Activos' },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Barra superior: Contrato estricto de 3 zonas en una sola fila */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zona 1: Marca en una línea */}
          <button
            type="button"
            onClick={() => setSeccion('simulador')}
            className="font-display shrink-0 cursor-pointer whitespace-nowrap text-lg font-extrabold tracking-tight text-slate-900"
          >
            CLABE Segura
          </button>

          {/* Zona 2: 5 enlaces de navegación limpios en una línea */}
          <nav aria-label="Navegación principal" className="hidden items-center gap-6 md:flex">
            {navItems.map((item) => {
              const activo = seccion === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSeccion(item.id)}
                  className={`shrink-0 cursor-pointer whitespace-nowrap border-b-2 py-1 text-sm font-medium transition-colors ${
                    activo
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {item.etiqueta}
                </button>
              );
            })}
          </nav>

          {/* Zona 3: 1 acción principal */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDescargarZip}
              disabled={descargandoZip}
              className="inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {descargandoZip ? 'Generando ZIP...' : 'Descargar ZIP'}
            </button>
          </div>
        </div>

        {/* Navegación móvil horizontal */}
        <nav className="flex items-center gap-5 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {navItems.map((item) => {
            const activo = seccion === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSeccion(item.id)}
                className={`shrink-0 whitespace-nowrap text-xs font-semibold ${
                  activo ? 'text-slate-900 underline underline-offset-4' : 'text-slate-500'
                }`}
              >
                {item.etiqueta}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Contenido principal */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {seccion === 'simulador' && (
          <SimulatorView
            proveedores={proveedores}
            alertas={alertas}
            extensionActiva={extensionActiva}
            casoActivoId={casoActivoId}
            onSelectCasoId={setCasoActivoId}
            onToggleExtension={() => setExtensionActiva((v) => !v)}
            onRegistrarAlerta={registrarAlerta}
            onActualizarProveedor={actualizarProveedorDesdeAlerta}
            onAgregarProveedorRapido={(nuevo) => guardarProveedor(nuevo)}
            onIrAOpciones={() => setSeccion('proveedores')}
          />
        )}

        {seccion === 'proveedores' && (
          <ProvidersView
            proveedores={proveedores}
            alertas={alertas}
            onGuardarProveedor={guardarProveedor}
            onEliminarProveedor={eliminarProveedor}
            onLimpiarAlertas={() => setAlertas([])}
          />
        )}

        {seccion === 'archivos' && (
          <CodeFilesView
            onDescargarZip={handleDescargarZip}
            descargandoZip={descargandoZip}
          />
        )}

        {seccion === 'pruebas' && (
          <GuideAndTestsView
            onProbarEnSimulador={(id) => {
              setCasoActivoId(id);
              setSeccion('simulador');
            }}
          />
        )}

        {seccion === 'activos' && <AssetsGalleryView />}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>CLABE Segura · Extensión Chrome Manifest V3 para protección de pagos SPEI en México</span>
          <span>100% local en chrome.storage.local · Sin servidores ni cuentas externas</span>
        </div>
      </footer>
    </div>
  );
}
