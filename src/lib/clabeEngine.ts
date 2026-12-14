/**
 * Motor compartido de detección para el simulador interactivo web.
 * Es un espejo exacto de la lógica pura incluida en /extension/content.js.
 */

export interface ProveedorVerificado {
  id: string;
  nombre: string;
  dominio: string;
  rfc: string;
  clabe: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface AlertaRegistro {
  id: string;
  fecha: string;
  tipo: 'fraude' | 'no_verificado' | 'actualizacion';
  remitente: string;
  dominioRemitente: string;
  proveedorRelacionado: string;
  motivo: string;
  clabeDetectada: string;
  clabeVerificada: string;
  rfcDetectado: string;
  rfcVerificado: string;
  asunto: string;
  servicio: 'Gmail' | 'Outlook Web';
}

export interface CorreoSimulado {
  remitente: string;
  asunto: string;
  cuerpo: string;
  servicio: 'Gmail' | 'Outlook Web';
}

export interface ResultadoEvaluacion {
  estado: 'fraude' | 'verificado' | 'no_verificado' | 'neutro';
  subtipo?: 'clabe_distinta' | 'rfc_distinto' | 'dominio_parecido' | 'suplantacion_rfc';
  proveedor?: ProveedorVerificado;
  motivo?: string;
  clabeCorreo?: string;
  clabeVerificada?: string;
  rfcCorreo?: string;
  rfcVerificado?: string;
  dominioCorreo?: string;
  dominioVerificado?: string;
  clabes?: string[];
  rfcs?: string[];
}

export const REGEX_RFC_ESTRICTO =
  /^[A-ZÑ&]{3,4}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[A-Z0-9]{3}$/;

export function normalizarDominio(valor: string): string {
  return String(valor || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^.*@/, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '');
}

export function normalizarClabe(valor: string): string {
  return String(valor || '').replace(/\D/g, '');
}

export function normalizarRfc(valor: string): string {
  return String(valor || '').trim().toUpperCase().replace(/[\s-]/g, '');
}

export function formatearClabe(clabe: string): string {
  const c = normalizarClabe(clabe);
  if (c.length !== 18) return clabe || '—';
  return `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6, 17)} ${c.slice(17)}`;
}

export function validarDigitoBanxico(clabe: string): boolean {
  const c = normalizarClabe(clabe);
  if (c.length !== 18) return false;
  const pesos = [3, 7, 1];
  let suma = 0;
  for (let i = 0; i < 17; i++) {
    suma += (parseInt(c[i], 10) * pesos[i % 3]) % 10;
  }
  return (10 - (suma % 10)) % 10 === parseInt(c[17], 10);
}

function decodificarPunycodeEtiqueta(input: string): string {
  const base = 36;
  const tMin = 1;
  const tMax = 26;
  const skew = 38;
  const damp = 700;
  const initialBias = 72;
  const initialN = 128;

  const output: number[] = [];
  let basicLength = input.lastIndexOf('-');
  if (basicLength < 0) basicLength = 0;

  for (let j = 0; j < basicLength; j++) {
    output.push(input.charCodeAt(j));
  }

  let n = initialN;
  let i = 0;
  let bias = initialBias;
  let index = basicLength > 0 ? basicLength + 1 : 0;

  const adapt = (delta: number, numPoints: number, firstTime: boolean) => {
    let d = firstTime ? Math.floor(delta / damp) : delta >> 1;
    d += Math.floor(d / numPoints);
    let k = 0;
    while (d > ((base - tMin) * tMax) >> 1) {
      d = Math.floor(d / (base - tMin));
      k += base;
    }
    return k + Math.floor(((base - tMin + 1) * d) / (d + skew));
  };

  const digitValue = (code: number) => {
    if (code >= 48 && code <= 57) return code - 22;
    if (code >= 65 && code <= 90) return code - 65;
    if (code >= 97 && code <= 122) return code - 97;
    return base;
  };

  while (index < input.length) {
    const oldi = i;
    let w = 1;
    for (let k = base; ; k += base) {
      if (index >= input.length) return input;
      const digit = digitValue(input.charCodeAt(index++));
      if (digit >= base) return input;
      i += digit * w;
      const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
      if (digit < t) break;
      w *= base - t;
    }
    const outLen = output.length + 1;
    bias = adapt(i - oldi, outLen, oldi === 0);
    n += Math.floor(i / outLen);
    i %= outLen;
    output.splice(i++, 0, n);
  }

  return String.fromCodePoint(...output);
}

export function decodificarDominioIDN(dominio: string): string {
  return String(dominio || '')
    .toLowerCase()
    .split('.')
    .map((etiqueta) =>
      etiqueta.startsWith('xn--')
        ? decodificarPunycodeEtiqueta(etiqueta.slice(4))
        : etiqueta
    )
    .join('.');
}

const MAPA_HOMOGRAFOS: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x',
  і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ɡ: 'g', һ: 'h', ӏ: 'l',
  м: 'm', т: 't', в: 'b', к: 'k', н: 'h', п: 'n', г: 'r',
  α: 'a', ε: 'e', ι: 'i', ο: 'o', ρ: 'p', ν: 'v', τ: 't',
  χ: 'x', κ: 'k', υ: 'u',
  á: 'a', à: 'a', â: 'a', ä: 'a', ã: 'a', å: 'a', ā: 'a',
  é: 'e', è: 'e', ê: 'e', ë: 'e', ē: 'e',
  í: 'i', ì: 'i', î: 'i', ï: 'i', ı: 'i', ī: 'i',
  ó: 'o', ò: 'o', ô: 'o', ö: 'o', õ: 'o', ø: 'o', ō: 'o',
  ú: 'u', ù: 'u', û: 'u', ü: 'u', ū: 'u',
  ñ: 'n', ç: 'c', ß: 'b', ł: 'l',
  '0': 'o', '1': 'l', '3': 'e', '5': 's',
};

function obtenerEsqueletoHomografo(dominio: string): string {
  const unicode = decodificarDominioIDN(dominio).normalize('NFKC').toLowerCase();
  let resultado = '';
  for (const ch of unicode) {
    resultado += MAPA_HOMOGRAFOS[ch] || ch;
  }
  return resultado
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w')
    .replace(/cl/g, 'd')
    .replace(/ii/g, 'u');
}

function tieneCaracteresSospechososIDN(dominio: string): boolean {
  const d = String(dominio || '').toLowerCase();
  return d.includes('xn--') || /[^\x00-\x7F]/.test(d);
}

export function distanciaLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + costo);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

export function analizarSimilitudDominio(
  dominioRemitente: string,
  dominioVerificado: string
): { coincide: boolean; parecido: boolean; motivo: string } {
  const rem = dominioRemitente.trim().toLowerCase();
  const ver = dominioVerificado.trim().toLowerCase();
  if (!rem || !ver) return { coincide: false, parecido: false, motivo: '' };
  if (rem === ver) return { coincide: true, parecido: false, motivo: '' };

  const esqRem = obtenerEsqueletoHomografo(rem);
  const esqVer = obtenerEsqueletoHomografo(ver);

  if (esqRem === esqVer) {
    return {
      coincide: false,
      parecido: true,
      motivo: tieneCaracteresSospechososIDN(rem)
        ? 'Dominio con caracteres homógrafos (IDN/Unicode) casi idéntico al verificado'
        : 'Dominio con sustitución visual de caracteres (homógrafo) respecto al verificado',
    };
  }

  const distCompleta = distanciaLevenshtein(rem, ver);
  if (distCompleta >= 1 && distCompleta <= 2) {
    return {
      coincide: false,
      parecido: true,
      motivo: `Dominio parecido al verificado (diferencia de ${distCompleta} ${distCompleta === 1 ? 'carácter' : 'caracteres'})`,
    };
  }

  const distEsq = distanciaLevenshtein(esqRem, esqVer);
  if (distEsq >= 1 && distEsq <= 2) {
    return {
      coincide: false,
      parecido: true,
      motivo: 'Dominio visualmente muy parecido al del proveedor verificado',
    };
  }

  const baseRem = rem.split('.')[0];
  const baseVer = ver.split('.')[0];
  if (baseRem.length >= 5 && baseVer.length >= 5) {
    const distBase = distanciaLevenshtein(
      obtenerEsqueletoHomografo(baseRem),
      obtenerEsqueletoHomografo(baseVer)
    );
    if (distBase <= 1) {
      return {
        coincide: false,
        parecido: true,
        motivo: 'Mismo nombre de dominio con distinta terminación o variación mínima',
      };
    }
  }

  return { coincide: false, parecido: false, motivo: '' };
}

export function extraerClabes(texto: string): string[] {
  if (!texto) return [];
  const regexClabe = /(?<!\d)(?:\d[\s-]?){17}\d(?!\d)/g;
  const encontradas = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regexClabe.exec(texto)) !== null) {
    const limpia = match[0].replace(/\D/g, '');
    if (limpia.length === 18 && !/^(\d)\1{17}$/.test(limpia)) {
      encontradas.add(limpia);
    }
  }
  return Array.from(encontradas);
}

export function extraerRfcs(texto: string): string[] {
  if (!texto) return [];
  const regexRfc =
    /(?:^|[^A-Z0-9Ñ&])([A-ZÑ&]{3,4})(\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])([A-Z0-9]{3})(?=$|[^A-Z0-9Ñ&])/gi;
  const encontrados = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regexRfc.exec(texto)) !== null) {
    encontrados.add(
      (match[1] + match[2] + match[3] + match[4] + match[5]).toUpperCase()
    );
  }
  return Array.from(encontrados);
}

export function evaluarCorreo(
  correo: CorreoSimulado,
  proveedores: ProveedorVerificado[]
): ResultadoEvaluacion {
  const clabes = extraerClabes(correo.cuerpo);
  const rfcs = extraerRfcs(correo.cuerpo);
  const dominioRemitente = normalizarDominio(correo.remitente);

  if (!dominioRemitente) return { estado: 'neutro' };

  const proveedorExacto = proveedores.find(
    (p) => normalizarDominio(p.dominio) === dominioRemitente
  );

  if (proveedorExacto) {
    const clabeVerificada = normalizarClabe(proveedorExacto.clabe);
    const rfcVerificado = normalizarRfc(proveedorExacto.rfc);
    const clabesDistintas = clabes.filter((c) => c !== clabeVerificada);
    const rfcsDistintos = rfcVerificado
      ? rfcs.filter((r) => r !== rfcVerificado)
      : [];

    if (clabesDistintas.length > 0) {
      return {
        estado: 'fraude',
        subtipo: 'clabe_distinta',
        proveedor: proveedorExacto,
        motivo: 'CLABE distinta a la verificada del proveedor',
        clabeCorreo: clabesDistintas[0],
        clabeVerificada,
        rfcCorreo: rfcs[0] || '',
        rfcVerificado,
        dominioCorreo: dominioRemitente,
        dominioVerificado: proveedorExacto.dominio,
        clabes,
        rfcs,
      };
    }

    if (rfcsDistintos.length > 0) {
      return {
        estado: 'fraude',
        subtipo: 'rfc_distinto',
        proveedor: proveedorExacto,
        motivo: 'RFC en el correo no coincide con el RFC verificado del proveedor',
        clabeCorreo: clabes[0] || '',
        clabeVerificada,
        rfcCorreo: rfcsDistintos[0],
        rfcVerificado,
        dominioCorreo: dominioRemitente,
        dominioVerificado: proveedorExacto.dominio,
        clabes,
        rfcs,
      };
    }

    if (clabes.includes(clabeVerificada) || (rfcVerificado && rfcs.includes(rfcVerificado))) {
      return {
        estado: 'verificado',
        proveedor: proveedorExacto,
        motivo: 'Proveedor verificado: CLABE y dominio coinciden',
        clabeCorreo: clabes[0] || clabeVerificada,
        clabeVerificada,
        rfcCorreo: rfcs[0] || rfcVerificado,
        rfcVerificado,
        dominioCorreo: dominioRemitente,
        dominioVerificado: proveedorExacto.dominio,
        clabes,
        rfcs,
      };
    }

    return { estado: 'neutro', clabes, rfcs, dominioCorreo: dominioRemitente };
  }

  for (const prov of proveedores) {
    const similitud = analizarSimilitudDominio(dominioRemitente, prov.dominio);
    if (similitud.parecido) {
      const clabeVerificada = normalizarClabe(prov.clabe);
      const rfcVerificado = normalizarRfc(prov.rfc);
      const clabeCorreo = clabes.find((c) => c !== clabeVerificada) || clabes[0] || '';
      return {
        estado: 'fraude',
        subtipo: 'dominio_parecido',
        proveedor: prov,
        motivo: similitud.motivo,
        clabeCorreo,
        clabeVerificada,
        rfcCorreo: rfcs[0] || '',
        rfcVerificado,
        dominioCorreo: dominioRemitente,
        dominioVerificado: prov.dominio,
        clabes,
        rfcs,
      };
    }
  }

  if (rfcs.length > 0 && clabes.length > 0) {
    const provPorRfc = proveedores.find(
      (p) => p.rfc && rfcs.includes(normalizarRfc(p.rfc))
    );
    if (provPorRfc) {
      const clabeVerificada = normalizarClabe(provPorRfc.clabe);
      if (!clabes.includes(clabeVerificada)) {
        return {
          estado: 'fraude',
          subtipo: 'suplantacion_rfc',
          proveedor: provPorRfc,
          motivo:
            'El correo menciona el RFC de un proveedor verificado desde un dominio no autorizado con otra CLABE',
          clabeCorreo: clabes[0],
          clabeVerificada,
          rfcCorreo: provPorRfc.rfc,
          rfcVerificado: provPorRfc.rfc,
          dominioCorreo: dominioRemitente,
          dominioVerificado: provPorRfc.dominio,
          clabes,
          rfcs,
        };
      }
    }
  }

  if (clabes.length > 0) {
    return {
      estado: 'no_verificado',
      motivo: 'Remitente no verificado solicita o incluye una CLABE interbancaria',
      clabeCorreo: clabes[0],
      rfcCorreo: rfcs[0] || '',
      dominioCorreo: dominioRemitente,
      clabes,
      rfcs,
    };
  }

  return { estado: 'neutro', clabes, rfcs, dominioCorreo: dominioRemitente };
}
