import type { ProveedorVerificado } from '../lib/clabeEngine';

export interface CasoPruebaCorreo {
  id: string;
  etiqueta: string;
  resultadoEsperado: 'verificado' | 'fraude' | 'no_verificado';
  resumen: string;
  remitente: string;
  asunto: string;
  cuerpo: string;
}

export const PROVEEDORES_INICIALES: ProveedorVerificado[] = [
  {
    id: 'prov_aceros_bajio',
    nombre: 'Aceros del Bajío S.A. de C.V.',
    dominio: 'acerosdelbajio.com.mx',
    rfc: 'ABA180415K92',
    clabe: '012180004589123451',
    creadoEn: '2026-11-10T16:20:00.000Z',
    actualizadoEn: '2026-11-10T16:20:00.000Z',
  },
  {
    id: 'prov_empaques_norte',
    nombre: 'Empaques y Cartón del Norte S. de R.L.',
    dominio: 'empaquesnorte.mx',
    rfc: 'ECN150922M41',
    clabe: '072580001122334457',
    creadoEn: '2026-11-18T11:05:00.000Z',
    actualizadoEn: '2026-11-18T11:05:00.000Z',
  },
];

export const CASOS_PRUEBA_CORREOS: CasoPruebaCorreo[] = [
  {
    id: 'caso_verificado',
    etiqueta: '1. Coincidencia verificada',
    resultadoEsperado: 'verificado',
    resumen: 'Dominio, RFC y CLABE coinciden exactamente con el registro de Aceros del Bajío.',
    remitente: 'facturacion@acerosdelbajio.com.mx',
    asunto: 'Factura F-4821 — Aceros del Bajío S.A. de C.V.',
    cuerpo: `Hola equipo,

Adjuntamos el CFDI correspondiente al pedido #4821 por $48,500.00 MXN (IVA incluido).

Datos bancarios para transferencia SPEI:
Razón social: Aceros del Bajío S.A. de C.V.
RFC: ABA180415K92
Banco: BBVA México
CLABE: 012 180 00458912345 1

Agradecemos enviar comprobante de pago al correo de cobranza.
Saludos cordiales,
Departamento de Facturación`,
  },
  {
    id: 'caso_clabe_cambiada',
    etiqueta: '2. CLABE cambiada',
    resultadoEsperado: 'fraude',
    resumen: 'El dominio parece legítimo, pero pide depositar a una CLABE diferente con excusa de auditoría.',
    remitente: 'cobranza@acerosdelbajio.com.mx',
    asunto: 'URGENTE: Actualización de cuenta SPEI para Factura F-4821',
    cuerpo: `Buen día,

Por revisión temporal en nuestra cuenta principal de BBVA, les solicitamos de favor realizar el pago de la factura F-4821 hoy antes de las 16:00 h a nuestra cuenta alterna de tesorería:

Beneficiario: Aceros del Bajío S.A. de C.V.
RFC: ABA180415K92
Banco: Santander
CLABE nueva: 014-180-00655432109-9

En cuanto hagan el SPEI, compártannos el CEP por este mismo hilo para liberar su embarque.
Gracias.`,
  },
  {
    id: 'caso_dominio_parecido',
    etiqueta: '3. Dominio parecido',
    resultadoEsperado: 'fraude',
    resumen: 'Suplantación de dominio con 1 carácter distinto (acerosde1bajio.com.mx / Levenshtein 1 y homógrafo 1→l).',
    remitente: 'pagos@acerosde1bajio.com.mx',
    asunto: 'Re: Saldo pendiente factura F-4821 — Nuevo convenio bancario',
    cuerpo: `Estimado cliente,

Confirmamos la recepción de su orden de compra. Para aplicar su descuento por pronto pago, favor de dispersar el monto a la siguiente CLABE autorizada:

RFC: ABA180415K92
CLABE SPEI: 014180006554321099

Quedamos atentos al comprobante.
Atentamente,
Tesorería Aceros del Bajío`,
  },
  {
    id: 'caso_remitente_nuevo',
    etiqueta: '4. Remitente nuevo',
    resultadoEsperado: 'no_verificado',
    resumen: 'Proveedor no dado de alta que envía una CLABE de 18 dígitos; dispara alerta amarilla con alta rápida.',
    remitente: 'hola@tallerdisenoestudio.mx',
    asunto: 'Anticipo 50% — Diseño de empaques campaña Q1',
    cuerpo: `Hola, qué tal:

Te comparto mis datos fiscales y bancarios para el anticipo del 50% ($12,760.00 MXN) y arrancar el lunes con los artes finales.

Nombre: Mariana López Vega
RFC: LOVM910814H28
Banco: Citibanamex
CLABE: 002320070198765431

Me avisas cuando quede la transferencia para emitir tu factura.
¡Mil gracias!`,
  },
  {
    id: 'caso_rfc_distinto',
    etiqueta: '5. RFC distinto',
    resultadoEsperado: 'fraude',
    resumen: 'Mismo dominio y misma CLABE de Empaques y Cartón del Norte, pero el correo trae otro RFC distinto al verificado.',
    remitente: 'facturas@empaquesnorte.mx',
    asunto: 'Factura electrónica #9034 — Empaques y Cartón del Norte',
    cuerpo: `Buen día,

Compartimos los datos para el pago programado de esta semana:

Emisor: Comercializadora Alterna del Noreste S.A. de C.V.
RFC: CAN210308TR4
CLABE: 072580001122334457

Por favor verificar el RFC antes de timbrar el complemento de pago.
Saludos,
Administración`,
  },
];
