import React, { useState } from 'react';
import { Download, Plus, Search, Trash2 } from 'lucide-react';
import {
  type AlertaRegistro,
  type ProveedorVerificado,
  REGEX_RFC_ESTRICTO,
  formatearClabe,
  normalizarClabe,
  normalizarDominio,
  normalizarRfc,
  validarDigitoBanxico,
} from '../lib/clabeEngine';

interface ProvidersViewProps {
  proveedores: ProveedorVerificado[];
  alertas: AlertaRegistro[];
  onGuardarProveedor: (
    datos: { id?: string; nombre: string; dominio: string; rfc: string; clabe: string }
  ) => { ok: boolean; error?: string };
  onEliminarProveedor: (id: string) => void;
  onLimpiarAlertas: () => void;
}

export default function ProvidersView({
  proveedores,
  alertas,
  onGuardarProveedor,
  onEliminarProveedor,
  onLimpiarAlertas,
}: ProvidersViewProps) {
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [nombre, setNombre] = useState('');
  const [dominio, setDominio] = useState('');
  const [rfc, setRfc] = useState('');
  const [clabe, setClabe] = useState('');
  const [errorForm, setErrorForm] = useState('');
  const [exitoForm, setExitoForm] = useState('');

  const [busqueda, setBusqueda] = useState('');
  const [filtroAlerta, setFiltroAlerta] = useState<'todas' | 'fraude' | 'no_verificado' | 'actualizacion'>('todas');
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const [confirmarLimpiar, setConfirmarLimpiar] = useState(false);

  const clabeLimpia = normalizarClabe(clabe);
  const digitoBanxicoOk = clabeLimpia.length === 18 && validarDigitoBanxico(clabeLimpia);

  const limpiarFormulario = () => {
    setEditId(undefined);
    setNombre('');
    setDominio('');
    setRfc('');
    setClabe('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm('');
    setExitoForm('');

    const domNorm = normalizarDominio(dominio);
    const rfcNorm = normalizarRfc(rfc);
    const clabeNorm = normalizarClabe(clabe);

    if (!nombre.trim()) {
      setErrorForm('Ingresa el nombre o razón social del proveedor.');
      return;
    }
    if (!domNorm || !domNorm.includes('.')) {
      setErrorForm('Ingresa un dominio de correo válido (ejemplo: proveedor.com.mx).');
      return;
    }
    if (!REGEX_RFC_ESTRICTO.test(rfcNorm)) {
      setErrorForm('El RFC debe tener 3 o 4 letras, 6 dígitos de fecha (AAMMDD) y 3 caracteres de homoclave.');
      return;
    }
    if (clabeNorm.length !== 18) {
      setErrorForm('La CLABE interbancaria debe contener exactamente 18 dígitos.');
      return;
    }

    const res = onGuardarProveedor({
      id: editId,
      nombre: nombre.trim(),
      dominio: domNorm,
      rfc: rfcNorm,
      clabe: clabeNorm,
    });

    if (!res.ok) {
      setErrorForm(res.error || 'No se pudo guardar el proveedor.');
      return;
    }

    setExitoForm(editId ? 'Proveedor actualizado en tu almacenamiento local.' : 'Proveedor verificado guardado.');
    limpiarFormulario();
  };

  const exportarCsv = () => {
    const escapar = (v: string) => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const encabezados = [
      'Fecha',
      'Tipo',
      'Servicio',
      'Remitente',
      'Dominio remitente',
      'Proveedor relacionado',
      'Motivo',
      'CLABE detectada',
      'CLABE verificada',
      'RFC detectado',
      'RFC verificado',
      'Asunto',
    ];
    const filas = alertas.map((a) => [
      new Intl.DateTimeFormat('es-MX', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(a.fecha)),
      a.tipo,
      a.servicio,
      a.remitente,
      a.dominioRemitente,
      a.proveedorRelacionado,
      a.motivo,
      a.clabeDetectada,
      a.clabeVerificada,
      a.rfcDetectado,
      a.rfcVerificado,
      a.asunto,
    ]);
    const csv = [
      encabezados.map(escapar).join(','),
      ...filas.map((f) => f.map(escapar).join(',')),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clabe-segura-alertas-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const proveedoresFiltrados = proveedores.filter((p) => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return true;
    return (
      p.nombre.toLowerCase().includes(q) ||
      p.dominio.toLowerCase().includes(q) ||
      p.rfc.toLowerCase().includes(q) ||
      p.clabe.includes(q)
    );
  });

  const alertasFiltradas = alertas.filter(
    (a) => filtroAlerta === 'todas' || a.tipo === filtroAlerta
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Proveedores verificados e historial de alertas
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Réplica funcional de la página <span className="font-mono text-xs">options.html</span>. Los cambios se reflejan de inmediato en el simulador.
          </p>
        </div>
        <button
          type="button"
          onClick={exportarCsv}
          className="inline-flex items-center gap-2 self-start whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" />
          Exportar alertas en CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
        {/* Formulario Alta/Edición */}
        <section className="self-start rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">
            {editId ? 'Editar proveedor verificado' : 'Alta de proveedor verificado'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Solo registra cuentas confirmadas por teléfono, contrato o carátula bancaria.
          </p>

          {errorForm && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
              {errorForm}
            </div>
          )}
          {exitoForm && (
            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              {exitoForm}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Nombre o razón social</span>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Aceros del Bajío S.A. de C.V."
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Dominio de correo verificado</span>
              <input
                type="text"
                value={dominio}
                onChange={(e) => setDominio(e.target.value)}
                placeholder="Ej. acerosdelbajio.com.mx"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">RFC (moral o física)</span>
              <input
                type="text"
                value={rfc}
                onChange={(e) => setRfc(e.target.value.toUpperCase())}
                maxLength={13}
                placeholder="Ej. ABA180415K92"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">CLABE verificada (18 dígitos)</span>
              <input
                type="text"
                value={clabe}
                onChange={(e) => setClabe(e.target.value)}
                maxLength={24}
                placeholder="012180004589123451"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
              />
              <span
                className={`mt-1 block text-[11px] ${
                  clabeLimpia.length === 18
                    ? digitoBanxicoOk
                      ? 'font-semibold text-emerald-700'
                      : 'font-semibold text-amber-700'
                    : 'text-slate-500'
                }`}
              >
                {clabeLimpia.length === 0
                  ? '18 dígitos numéricos.'
                  : clabeLimpia.length < 18
                    ? `${clabeLimpia.length} de 18 dígitos.`
                    : clabeLimpia.length > 18
                      ? `Sobran ${clabeLimpia.length - 18} dígitos.`
                      : digitoBanxicoOk
                        ? '18 dígitos · Dígito verificador SPEI (Banxico) válido.'
                        : '18 dígitos · Dígito verificador no coincide con Banxico; revisa la cuenta.'}
              </span>
            </label>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                {editId ? 'Actualizar proveedor' : 'Guardar proveedor'}
              </button>
              {editId && (
                <button
                  type="button"
                  onClick={limpiarFormulario}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Tabla de proveedores */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Catálogo verificado ({proveedores.length})
              </h2>
              <p className="text-xs text-slate-500">
                Alta, edición y baja con almacenamiento 100% local
              </p>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar proveedor, dominio o RFC..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-8 text-xs text-slate-900 focus:border-slate-900 focus:outline-none sm:w-64"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3 font-semibold">Proveedor</th>
                  <th className="py-2.5 pr-3 font-semibold">Dominio</th>
                  <th className="py-2.5 pr-3 font-semibold">RFC</th>
                  <th className="py-2.5 pr-3 font-semibold">CLABE verificada</th>
                  <th className="py-2.5 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {proveedoresFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No hay proveedores que coincidan con tu búsqueda.
                    </td>
                  </tr>
                ) : (
                  proveedoresFiltrados.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-semibold text-slate-900">{p.nombre}</td>
                      <td className="py-3 pr-3 font-mono text-slate-700">{p.dominio}</td>
                      <td className="py-3 pr-3 font-mono text-slate-700">{p.rfc || '—'}</td>
                      <td className="py-3 pr-3 font-mono text-slate-900 tabular-nums">
                        {formatearClabe(p.clabe)}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditId(p.id);
                            setNombre(p.nombre);
                            setDominio(p.dominio);
                            setRfc(p.rfc);
                            setClabe(p.clabe);
                            setErrorForm('');
                            setExitoForm('');
                          }}
                          className="mr-2 font-semibold text-slate-700 hover:text-slate-950 hover:underline"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirmandoId === p.id) {
                              onEliminarProveedor(p.id);
                              setConfirmandoId(null);
                            } else {
                              setConfirmandoId(p.id);
                            }
                          }}
                          className="font-semibold text-red-700 hover:text-red-900 hover:underline"
                        >
                          {confirmandoId === p.id ? '¿Confirmar?' : 'Eliminar'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Historial de alertas */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Historial local de alertas ({alertas.length})
            </h2>
            <p className="text-xs text-slate-500">
              Se guarda en el navegador y se exporta con codificación UTF-8 BOM para Microsoft Excel
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  ['todas', 'Todas'],
                  ['fraude', 'Fraudes'],
                  ['no_verificado', 'Nuevos'],
                  ['actualizacion', 'Actualizaciones'],
                ] as const
              ).map(([valor, etiqueta]) => (
                <button
                  key={valor}
                  type="button"
                  onClick={() => setFiltroAlerta(valor)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    filtroAlerta === valor
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {etiqueta}
                </button>
              ))}
            </div>

            {alertas.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (confirmarLimpiar) {
                    onLimpiarAlertas();
                    setConfirmarLimpiar(false);
                  } else {
                    setConfirmarLimpiar(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {confirmarLimpiar ? 'Confirmar limpieza' : 'Limpiar'}
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-3 font-semibold">Fecha</th>
                <th className="py-2.5 pr-3 font-semibold">Tipo</th>
                <th className="py-2.5 pr-3 font-semibold">Remitente</th>
                <th className="py-2.5 pr-3 font-semibold">Motivo</th>
                <th className="py-2.5 font-semibold">CLABE detectada / verificada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {alertasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Sin alertas registradas para este filtro.
                  </td>
                </tr>
              ) : (
                alertasFiltradas.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-mono whitespace-nowrap text-slate-600 tabular-nums">
                      {new Intl.DateTimeFormat('es-MX', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      }).format(new Date(a.fecha))}
                    </td>
                    <td
                      className={`py-3 pr-3 font-bold whitespace-nowrap ${
                        a.tipo === 'fraude'
                          ? 'text-red-700'
                          : a.tipo === 'no_verificado'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {a.tipo === 'fraude'
                        ? 'Posible fraude'
                        : a.tipo === 'no_verificado'
                          ? 'Remitente nuevo'
                          : 'Actualización'}
                    </td>
                    <td className="py-3 pr-3 font-mono text-slate-900">{a.remitente}</td>
                    <td className="py-3 pr-3 text-slate-700">{a.motivo}</td>
                    <td className="py-3 font-mono text-[11px] text-slate-700 tabular-nums">
                      {a.clabeDetectada && a.clabeVerificada && a.clabeDetectada !== a.clabeVerificada
                        ? `Correo: ${a.clabeDetectada} · Verificada: ${a.clabeVerificada}`
                        : a.clabeDetectada || a.clabeVerificada || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
