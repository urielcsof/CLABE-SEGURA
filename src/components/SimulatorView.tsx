import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Mail,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  type AlertaRegistro,
  type ProveedorVerificado,
  decodificarDominioIDN,
  evaluarCorreo,
  formatearClabe,
  normalizarClabe,
  normalizarDominio,
  normalizarRfc,
  validarDigitoBanxico,
} from '../lib/clabeEngine';
import { CASOS_PRUEBA_CORREOS } from '../data/testCases';
import { IMAGENES_GENERADAS } from '../lib/extensionBundle';

interface SimulatorViewProps {
  proveedores: ProveedorVerificado[];
  alertas: AlertaRegistro[];
  extensionActiva: boolean;
  casoActivoId: string;
  onSelectCasoId: (id: string) => void;
  onToggleExtension: () => void;
  onRegistrarAlerta: (alerta: Omit<AlertaRegistro, 'id' | 'fecha'>) => void;
  onActualizarProveedor: (
    proveedorId: string,
    cambios: { clabe: string; dominio: string; rfc: string },
    remitente: string,
    servicio: 'Gmail' | 'Outlook Web'
  ) => void;
  onAgregarProveedorRapido: (nuevo: {
    nombre: string;
    dominio: string;
    clabe: string;
    rfc: string;
  }) => { ok: boolean; error?: string };
  onIrAOpciones: () => void;
}

function ClabeConDiferencias({
  clabeCorreo,
  clabeVerificada,
}: {
  clabeCorreo?: string;
  clabeVerificada?: string;
}) {
  if (!clabeCorreo) {
    return <span className="font-sans text-xs font-normal text-slate-500">No incluida en el correo</span>;
  }
  const a = normalizarClabe(clabeCorreo);
  const b = normalizarClabe(clabeVerificada || '');
  if (a.length !== 18 || b.length !== 18) {
    return <span>{formatearClabe(clabeCorreo)}</span>;
  }
  const cortes = new Set([3, 6, 17]);
  return (
    <span className="font-mono tabular-nums">
      {a.split('').map((digito, i) => (
        <React.Fragment key={i}>
          {cortes.has(i) ? ' ' : null}
          {digito !== b[i] ? (
            <mark className="rounded bg-red-200 px-0.5 text-red-950">{digito}</mark>
          ) : (
            digito
          )}
        </React.Fragment>
      ))}
    </span>
  );
}

export default function SimulatorView({
  proveedores,
  alertas,
  extensionActiva,
  casoActivoId,
  onSelectCasoId,
  onToggleExtension,
  onRegistrarAlerta,
  onActualizarProveedor,
  onAgregarProveedorRapido,
  onIrAOpciones,
}: SimulatorViewProps) {
  const casoInicial =
    CASOS_PRUEBA_CORREOS.find((c) => c.id === casoActivoId) || CASOS_PRUEBA_CORREOS[1];

  const [servicio, setServicio] = useState<'Gmail' | 'Outlook Web'>('Gmail');
  const [remitente, setRemitente] = useState(casoInicial.remitente);
  const [asunto, setAsunto] = useState(casoInicial.asunto);
  const [cuerpo, setCuerpo] = useState(casoInicial.cuerpo);
  const [descartado, setDescartado] = useState(false);

  // Estado para confirmación explícita de "Es legítimo, actualizar registro"
  const [pidiendoConfirmacion, setPidiendoConfirmacion] = useState(false);
  const [checkConfirmado, setCheckConfirmado] = useState(false);

  // Estado para alta rápida en alerta amarilla
  const [mostrandoFormRapido, setMostrandoFormRapido] = useState(false);
  const [rapidoNombre, setRapidoNombre] = useState('');
  const [rapidoDominio, setRapidoDominio] = useState('');
  const [rapidoClabe, setRapidoClabe] = useState('');
  const [rapidoRfc, setRapidoRfc] = useState('');
  const [errorRapido, setErrorRapido] = useState('');

  // Sincronizar cuando se cambia de caso desde fuera (por ejemplo desde la pestaña Pruebas)
  useEffect(() => {
    const encontrado = CASOS_PRUEBA_CORREOS.find((c) => c.id === casoActivoId);
    if (encontrado) {
      setRemitente(encontrado.remitente);
      setAsunto(encontrado.asunto);
      setCuerpo(encontrado.cuerpo);
      setDescartado(false);
      setPidiendoConfirmacion(false);
      setCheckConfirmado(false);
      setMostrandoFormRapido(false);
      setErrorRapido('');
    }
  }, [casoActivoId]);

  const resultado = useMemo(() => {
    if (!extensionActiva) return { estado: 'neutro' as const };
    return evaluarCorreo({ remitente, asunto, cuerpo, servicio }, proveedores);
  }, [extensionActiva, remitente, asunto, cuerpo, servicio, proveedores]);

  // Registrar automáticamente en el historial local cuando cambia la evaluación a fraude o no_verificado
  useEffect(() => {
    if (!extensionActiva) return;
    if (resultado.estado === 'fraude' && resultado.proveedor) {
      onRegistrarAlerta({
        tipo: 'fraude',
        remitente,
        dominioRemitente: resultado.dominioCorreo || normalizarDominio(remitente),
        proveedorRelacionado: resultado.proveedor.nombre,
        motivo: resultado.motivo || 'Discrepancia detectada',
        clabeDetectada: resultado.clabeCorreo || '',
        clabeVerificada: resultado.clabeVerificada || '',
        rfcDetectado: resultado.rfcCorreo || '',
        rfcVerificado: resultado.rfcVerificado || '',
        asunto,
        servicio,
      });
    } else if (resultado.estado === 'no_verificado') {
      onRegistrarAlerta({
        tipo: 'no_verificado',
        remitente,
        dominioRemitente: resultado.dominioCorreo || normalizarDominio(remitente),
        proveedorRelacionado: '',
        motivo: resultado.motivo || 'Remitente no verificado con CLABE',
        clabeDetectada: resultado.clabeCorreo || '',
        clabeVerificada: '',
        rfcDetectado: resultado.rfcCorreo || '',
        rfcVerificado: '',
        asunto,
        servicio,
      });
    }
  }, [
    extensionActiva,
    resultado.estado,
    resultado.motivo,
    resultado.clabeCorreo,
    resultado.rfcCorreo,
    remitente,
    servicio,
  ]);

  const abrirFormRapido = () => {
    const dom = resultado.dominioCorreo || normalizarDominio(remitente);
    const sugerido = (dom.split('.')[0] || '')
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());
    setRapidoNombre(sugerido);
    setRapidoDominio(dom);
    setRapidoClabe(resultado.clabeCorreo || '');
    setRapidoRfc(resultado.rfcCorreo || '');
    setErrorRapido('');
    setMostrandoFormRapido(true);
  };

  const guardarRapido = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAgregarProveedorRapido({
      nombre: rapidoNombre,
      dominio: rapidoDominio,
      clabe: rapidoClabe,
      rfc: rapidoRfc,
    });
    if (!res.ok) {
      setErrorRapido(res.error || 'Verifica los datos ingresados.');
      return;
    }
    setMostrandoFormRapido(false);
    setErrorRapido('');
  };

  const formatearHora = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('es-MX', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6">
      {/* Barra de escenarios de prueba + selector de webmail */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Simulador interactivo de Gmail y Outlook Web
          </h1>
          <p className="text-sm text-slate-600">
            Selecciona cualquiera de los 5 escenarios o edita el remitente y el cuerpo del correo para probar el motor real de detección SPEI.
          </p>
        </div>

        <div className="flex items-center gap-1 self-start rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setServicio('Gmail')}
            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              servicio === 'Gmail'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Gmail Web
          </button>
          <button
            type="button"
            onClick={() => setServicio('Outlook Web')}
            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              servicio === 'Outlook Web'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Outlook Web
          </button>
        </div>
      </div>

      {/* Botones de los 5 casos de prueba */}
      <div className="flex flex-wrap items-center gap-2">
        {CASOS_PRUEBA_CORREOS.map((caso) => {
          const activo = casoActivoId === caso.id;
          return (
            <button
              key={caso.id}
              type="button"
              onClick={() => {
                onSelectCasoId(caso.id);
                setRemitente(caso.remitente);
                setAsunto(caso.asunto);
                setCuerpo(caso.cuerpo);
                setDescartado(false);
                setPidiendoConfirmacion(false);
                setCheckConfirmado(false);
                setMostrandoFormRapido(false);
              }}
              className={`whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                activo
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {caso.etiqueta}
            </button>
          );
        })}
        {descartado && (
          <button
            type="button"
            onClick={() => setDescartado(false)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Mostrar alerta de nuevo
          </button>
        )}
      </div>

      {/* Layout principal: Webmail simulado (izq) + Popup real de la extensión (der) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
        {/* Ventana de correo simulada */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {/* Cabecera del cliente de correo */}
          <div
            className={`flex items-center justify-between border-b px-5 py-3 ${
              servicio === 'Gmail'
                ? 'border-slate-200 bg-slate-50 text-slate-800'
                : 'border-blue-900/20 bg-slate-900 text-white'
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              <Mail className="h-4 w-4" />
              <span>{servicio === 'Gmail' ? 'mail.google.com — Recibidos' : 'outlook.office.com — Bandeja de entrada'}</span>
            </div>
            <div
              className={`text-xs ${
                servicio === 'Gmail' ? 'text-slate-500' : 'text-slate-300'
              }`}
            >
              Content script activo · Análisis local en DOM
            </div>
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            {/* BANNER INYECTADO POR CLABE SEGURA */}
            {extensionActiva && !descartado && resultado.estado === 'fraude' && resultado.proveedor && (
              <div
                role="alertdialog"
                className="rounded-xl border-2 border-red-300 bg-red-800 p-5 text-white shadow-lg"
              >
                <div className="flex items-start gap-3.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-red-800">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs font-semibold text-red-200">
                      CLABE Segura · Alerta de posible fraude SPEI
                    </div>
                    <h2 className="text-base font-bold leading-snug text-white">
                      ALTO: esta CLABE no coincide con la verificada de {resultado.proveedor.nombre}. No pagues hasta confirmar por un canal distinto (llamada o WhatsApp al número que ya conoces).
                    </h2>
                    <p className="text-xs text-red-100">
                      Motivo detectado: <strong className="font-semibold text-white">{resultado.motivo}</strong>
                    </p>
                  </div>
                </div>

                {/* Comparación lado a lado */}
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-red-200 bg-white p-3.5 text-slate-900">
                    <div className="mb-2 border-b border-slate-100 pb-1.5 text-xs font-bold text-slate-600">
                      Datos recibidos en este correo
                    </div>
                    <div className="space-y-2">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">CLABE del correo</div>
                        <div className="break-all font-mono text-sm font-bold text-slate-900 tabular-nums">
                          <ClabeConDiferencias
                            clabeCorreo={resultado.clabeCorreo}
                            clabeVerificada={resultado.clabeVerificada}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">Dominio remitente</div>
                        <div
                          className={`break-all font-mono text-sm font-bold ${
                            resultado.dominioCorreo !== resultado.dominioVerificado
                              ? 'text-red-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {decodificarDominioIDN(resultado.dominioCorreo || '')}
                        </div>
                      </div>
                      {(resultado.rfcCorreo || resultado.rfcVerificado) && (
                        <div>
                          <div className="text-[11px] font-semibold text-slate-500">RFC en el correo</div>
                          <div
                            className={`font-mono text-sm font-bold ${
                              resultado.rfcCorreo &&
                              resultado.rfcVerificado &&
                              resultado.rfcCorreo !== resultado.rfcVerificado
                                ? 'text-red-700'
                                : 'text-slate-900'
                            }`}
                          >
                            {resultado.rfcCorreo || 'No incluido'}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-slate-900">
                    <div className="mb-2 border-b border-emerald-200/70 pb-1.5 text-xs font-bold text-emerald-900">
                      Registro verificado de {resultado.proveedor.nombre}
                    </div>
                    <div className="space-y-2">
                      <div>
                        <div className="text-[11px] font-semibold text-emerald-800/80">CLABE verificada</div>
                        <div className="break-all font-mono text-sm font-bold text-emerald-800 tabular-nums">
                          {formatearClabe(resultado.clabeVerificada || '')}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold text-emerald-800/80">Dominio verificado</div>
                        <div className="break-all font-mono text-sm font-bold text-emerald-800">
                          {resultado.dominioVerificado}
                        </div>
                      </div>
                      {(resultado.rfcCorreo || resultado.rfcVerificado) && (
                        <div>
                          <div className="text-[11px] font-semibold text-emerald-800/80">RFC verificado</div>
                          <div className="font-mono text-sm font-bold text-emerald-800">
                            {resultado.rfcVerificado || 'Sin RFC registrado'}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {resultado.clabeCorreo && !validarDigitoBanxico(resultado.clabeCorreo) && (
                  <p className="mt-3 rounded-md bg-black/20 px-3 py-2 text-xs text-red-100">
                    Nota técnica: el dígito verificador de la CLABE recibida tampoco cumple el cálculo oficial SPEI de Banxico.
                  </p>
                )}

                {!pidiendoConfirmacion ? (
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDescartado(true)}
                      className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-red-800 transition-colors hover:bg-red-50"
                    >
                      Entendido, no pagaré
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPidiendoConfirmacion(true);
                        setCheckConfirmado(false);
                      }}
                      className="rounded-lg border border-white/60 bg-transparent px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-white/10"
                    >
                      Es legítimo, actualizar registro
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 rounded-lg border border-white/30 bg-slate-950/35 p-3.5">
                    <p className="text-xs text-white">
                      <strong>Confirmación obligatoria:</strong> antes de sobrescribir los datos verificados de{' '}
                      <strong>{resultado.proveedor.nombre}</strong>, confirma que validaste este cambio por llamada o WhatsApp directamente con tu proveedor.
                    </p>
                    <label className="mt-2.5 flex cursor-pointer items-start gap-2 text-xs text-red-50">
                      <input
                        type="checkbox"
                        checked={checkConfirmado}
                        onChange={(e) => setCheckConfirmado(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-amber-400"
                      />
                      <span>Confirmo por un canal distinto al correo que los nuevos datos son legítimos.</span>
                    </label>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={!checkConfirmado}
                        onClick={() => {
                          if (!resultado.proveedor || !checkConfirmado) return;
                          onActualizarProveedor(
                            resultado.proveedor.id,
                            {
                              clabe: resultado.clabeCorreo || resultado.clabeVerificada || '',
                              dominio: resultado.dominioCorreo || resultado.dominioVerificado || '',
                              rfc: resultado.rfcCorreo || resultado.rfcVerificado || '',
                            },
                            remitente,
                            servicio
                          );
                          setPidiendoConfirmacion(false);
                          setCheckConfirmado(false);
                        }}
                        className="rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Confirmar y actualizar proveedor
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPidiendoConfirmacion(false);
                          setCheckConfirmado(false);
                        }}
                        className="rounded-lg border border-white/50 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* INSIGNIA VERDE DISCRETA */}
            {extensionActiva && !descartado && resultado.estado === 'verificado' && resultado.proveedor && (
              <div
                role="status"
                className="flex items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-emerald-950"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <Check className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-emerald-950">
                      Proveedor verificado: CLABE y dominio coinciden
                    </div>
                    <div className="text-xs text-emerald-800">
                      {resultado.proveedor.nombre} · {resultado.dominioVerificado}
                      {resultado.rfcVerificado ? ` · RFC ${resultado.rfcVerificado}` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDescartado(true)}
                  className="text-xs font-semibold text-emerald-800 hover:underline"
                >
                  Ocultar
                </button>
              </div>
            )}

            {/* ALERTA AMARILLA REMITENTE NO VERIFICADO */}
            {extensionActiva && !descartado && resultado.estado === 'no_verificado' && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
                <div className="flex items-start gap-3">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-600 text-white">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-amber-950">Remitente no verificado</div>
                    <p className="mt-1 text-xs leading-relaxed text-amber-900">
                      El correo de <strong>{remitente}</strong> incluye la CLABE{' '}
                      <span className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono font-bold tabular-nums">
                        {formatearClabe(resultado.clabeCorreo || '')}
                      </span>
                      , pero este proveedor aún no está registrado en tu lista local. Confirma sus datos antes de transferir.
                    </p>
                  </div>
                </div>

                {!mostrandoFormRapido ? (
                  <div className="mt-3 flex flex-wrap gap-2 pl-10">
                    <button
                      type="button"
                      onClick={abrirFormRapido}
                      className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-800"
                    >
                      Registrar como proveedor verificado
                    </button>
                    <button
                      type="button"
                      onClick={() => setDescartado(true)}
                      className="rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100/60"
                    >
                      Descartar aviso
                    </button>
                  </div>
                ) : (
                  <form onSubmit={guardarRapido} className="mt-4 border-t border-amber-200 pt-3.5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block text-xs font-semibold text-amber-900">
                        Nombre del proveedor
                        <input
                          type="text"
                          value={rapidoNombre}
                          onChange={(e) => setRapidoNombre(e.target.value)}
                          required
                          className="mt-1 w-full rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-amber-900">
                        Dominio verificado
                        <input
                          type="text"
                          value={rapidoDominio}
                          onChange={(e) => setRapidoDominio(e.target.value)}
                          required
                          className="mt-1 w-full rounded-md border border-amber-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-amber-900">
                        CLABE verificada (18 dígitos)
                        <input
                          type="text"
                          value={rapidoClabe}
                          onChange={(e) => setRapidoClabe(e.target.value)}
                          required
                          className="mt-1 w-full rounded-md border border-amber-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-amber-900">
                        RFC (opcional)
                        <input
                          type="text"
                          value={rapidoRfc}
                          onChange={(e) => setRapidoRfc(e.target.value)}
                          className="mt-1 w-full rounded-md border border-amber-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                        />
                      </label>
                    </div>
                    {errorRapido && (
                      <p className="mt-2 rounded bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-800">
                        {errorRapido}
                      </p>
                    )}
                    <div className="mt-3 flex gap-2">
                      <button
                        type="submit"
                        className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-800"
                      >
                        Guardar proveedor verificado
                      </button>
                      <button
                        type="button"
                        onClick={() => setMostrandoFormRapido(false)}
                        className="rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {!extensionActiva && (
              <div className="rounded-lg border border-slate-200 bg-slate-100 px-4 py-3 text-xs text-slate-700">
                La extensión está pausada en el popup de la derecha. Actívala para ver el contraste automático sobre este correo.
              </div>
            )}

            {/* Campos editables del correo simulado */}
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-500">De (remitente del correo)</span>
                  <input
                    type="text"
                    value={remitente}
                    onChange={(e) => {
                      setRemitente(e.target.value);
                      setDescartado(false);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-500">Asunto</span>
                  <input
                    type="text"
                    value={asunto}
                    onChange={(e) => setAsunto(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-slate-500">Cuerpo del correo (puedes pegar cualquier correo aquí)</span>
                <textarea
                  rows={10}
                  value={cuerpo}
                  onChange={(e) => {
                    setCuerpo(e.target.value);
                    setDescartado(false);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-3.5 font-sans text-sm leading-relaxed text-slate-800 focus:border-slate-900 focus:outline-none"
                />
              </label>

              {/* Resumen de extracción en tiempo real (metadatos limpios sin píldoras) */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  Dominio extraído:{' '}
                  <strong className="font-mono text-slate-800">
                    {normalizarDominio(remitente) || '—'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  CLABEs detectadas:{' '}
                  <strong className="font-mono text-slate-800 tabular-nums">
                    {resultado.clabes && resultado.clabes.length > 0
                      ? resultado.clabes.map(formatearClabe).join(', ')
                      : 'Ninguna'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  RFCs detectados:{' '}
                  <strong className="font-mono text-slate-800">
                    {resultado.rfcs && resultado.rfcs.length > 0 ? resultado.rfcs.join(', ') : 'Ninguno'}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Vista en vivo del Popup de Chrome (popup.html) */}
        <aside className="self-start overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          <div className="flex items-center justify-between gap-2 bg-slate-900 px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <img
                src={IMAGENES_GENERADAS.icon}
                alt="Ícono CLABE Segura"
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-md object-cover"
              />
              <div>
                <div className="text-sm font-bold leading-tight">CLABE Segura</div>
                <div className="text-[11px] text-slate-400">
                  {extensionActiva ? 'Protección SPEI activa' : 'Protección pausada'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleExtension}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                extensionActiva
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-600 text-slate-100 hover:bg-slate-500'
              }`}
            >
              {extensionActiva ? 'Activa' : 'Pausada'}
            </button>
          </div>

          <div className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-[11px] font-semibold text-slate-500">Proveedores verificados</div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {proveedores.length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-[11px] font-semibold text-slate-500">Alertas registradas</div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {alertas.length}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Alertas recientes</span>
                <span className="font-normal text-slate-500">Vista previa de popup.html</span>
              </div>
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                {alertas.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    Sin alertas registradas todavía. Prueba el caso 2, 3, 4 o 5 en el simulador.
                  </div>
                ) : (
                  alertas.slice(0, 6).map((alerta) => (
                    <div key={alerta.id} className="p-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`text-[11px] font-bold ${
                            alerta.tipo === 'fraude'
                              ? 'text-red-700'
                              : alerta.tipo === 'no_verificado'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {alerta.tipo === 'fraude'
                            ? 'Posible fraude SPEI'
                            : alerta.tipo === 'no_verificado'
                              ? 'Remitente no verificado'
                              : 'Registro actualizado'}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {formatearHora(alerta.fecha)}
                        </span>
                      </div>
                      <div className="mt-0.5 break-all text-xs font-semibold text-slate-900">
                        {alerta.remitente}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-600">{alerta.motivo}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onIrAOpciones}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Administrar proveedores y opciones
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>100% local · Sin servidores externos</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
