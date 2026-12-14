/**
 * CLABE Segura — content.js
 *
 * Se inyecta exclusivamente en Gmail (mail.google.com) y Outlook Web
 * (outlook.live.com, outlook.office.com).
 *
 * Todo el análisis sucede localmente en el navegador del usuario:
 * - Extrae remitente, dominio, CLABEs (18 dígitos) y RFCs (persona física y moral).
 * - Detecta dominios parecidos (distancia de Levenshtein 1 o 2) y ataques homógrafos/IDN (Punycode).
 * - Contrasta contra los proveedores verificados en chrome.storage.local.
 * - Muestra alertas roja (fraude), verde (verificado) o amarilla (remitente nuevo).
 */

(() => {
  'use strict';

  // Evitar doble inyección si Chrome recarga el script
  if (window.__CLABE_SEGURA_INYECTADO__) return;
  window.__CLABE_SEGURA_INYECTADO__ = true;

  const ID_BANNER = 'clabe-segura-ui-root';
  let temporizadorAnalisis = null;
  let ultimaHuellaCorreo = '';
  const huellasDescartadas = new Set();

  // =========================================================================
  // 1. DECODIFICADOR PUNYCODE (RFC 3492) Y MAPA DE HOMÓGRAFOS (SIN DEPENDENCIAS)
  // =========================================================================

  /**
   * Decodifica etiquetas punycode ("xn--...") a Unicode para detectar dominios IDN suplantados.
   */
  function decodificarPunycodeEtiqueta(input) {
    const base = 36;
    const tMin = 1;
    const tMax = 26;
    const skew = 38;
    const damp = 700;
    const initialBias = 72;
    const initialN = 128;

    const output = [];
    let basicLength = input.lastIndexOf('-');
    if (basicLength < 0) basicLength = 0;

    for (let j = 0; j < basicLength; j++) {
      output.push(input.charCodeAt(j));
    }

    let n = initialN;
    let i = 0;
    let bias = initialBias;
    let index = basicLength > 0 ? basicLength + 1 : 0;

    const adapt = (delta, numPoints, firstTime) => {
      let d = firstTime ? Math.floor(delta / damp) : delta >> 1;
      d += Math.floor(d / numPoints);
      let k = 0;
      while (d > (((base - tMin) * tMax) >> 1)) {
        d = Math.floor(d / (base - tMin));
        k += base;
      }
      return k + Math.floor(((base - tMin + 1) * d) / (d + skew));
    };

    const digitValue = (code) => {
      if (code >= 48 && code <= 57) return code - 22; // 0-9 -> 26-35
      if (code >= 65 && code <= 90) return code - 65; // A-Z -> 0-25
      if (code >= 97 && code <= 122) return code - 97; // a-z -> 0-25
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

  /**
   * Convierte cualquier dominio con etiquetas xn-- a su representación Unicode visible.
   */
  function decodificarDominioIDN(dominio) {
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

  /**
   * Tabla de homógrafos comunes (cirílico, griego, latín extendido y sustitución visual).
   */
  const MAPA_HOMOGRAFOS = {
    // Cirílico
    'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x',
    'і': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'ɡ': 'g', 'һ': 'h', 'ӏ': 'l',
    'м': 'm', 'т': 't', 'в': 'b', 'к': 'k', 'н': 'h', 'п': 'n', 'г': 'r',
    // Griego
    'α': 'a', 'ε': 'e', 'ι': 'i', 'ο': 'o', 'ρ': 'p', 'ν': 'v', 'τ': 't',
    'χ': 'x', 'κ': 'k', 'υ': 'u',
    // Latín extendido / acentos / visualmente idénticos
    'á': 'a', 'à': 'a', 'â': 'a', 'ä': 'a', 'ã': 'a', 'å': 'a', 'ā': 'a',
    'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e', 'ē': 'e',
    'í': 'i', 'ì': 'i', 'î': 'i', 'ï': 'i', 'ı': 'i', 'ī': 'i',
    'ó': 'o', 'ò': 'o', 'ô': 'o', 'ö': 'o', 'õ': 'o', 'ø': 'o', 'ō': 'o',
    'ú': 'u', 'ù': 'u', 'û': 'u', 'ü': 'u', 'ū': 'u',
    'ñ': 'n', 'ç': 'c', 'ß': 'b', 'ł': 'l',
    // Sustituciones numéricas frecuentes en phishing (typosquatting visual)
    '0': 'o', '1': 'l', '3': 'e', '5': 's'
  };

  /**
   * Genera el "esqueleto visual" de un dominio para atrapar ataques homógrafos
   * (por ejemplo, "rn" haciéndose pasar por "m", "vv" por "w", o cirílico "а" por "a").
   */
  function obtenerEsqueletoHomografo(dominio) {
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

  /**
   * Detecta si el dominio contiene caracteres no ASCII o etiquetas Punycode (xn--).
   */
  function tieneCaracteresSospechososIDN(dominio) {
    const d = String(dominio || '').toLowerCase();
    return d.includes('xn--') || /[^\x00-\x7F]/.test(d);
  }

  /**
   * Calcula la distancia de edición de Levenshtein entre dos cadenas.
   */
  function distanciaLevenshtein(a, b) {
    const s = String(a || '');
    const t = String(b || '');
    const m = s.length;
    const n = t.length;
    if (m === 0) return n;
    if (n === 0) return m;

    let filaAnterior = new Array(n + 1);
    let filaActual = new Array(n + 1);

    for (let j = 0; j <= n; j++) filaAnterior[j] = j;

    for (let i = 1; i <= m; i++) {
      filaActual[0] = i;
      for (let j = 1; j <= n; j++) {
        const costo = s[i - 1] === t[j - 1] ? 0 : 1;
        filaActual[j] = Math.min(
          filaAnterior[j] + 1,      // eliminación
          filaActual[j - 1] + 1,    // inserción
          filaAnterior[j - 1] + costo // sustitución
        );
      }
      const temp = filaAnterior;
      filaAnterior = filaActual;
      filaActual = temp;
    }
    return filaAnterior[n];
  }

  /**
   * Evalúa si un dominio remitente es parecido o un ataque homógrafo respecto a un dominio verificado.
   */
  function analizarSimilitudDominio(dominioRemitente, dominioVerificado) {
    const rem = String(dominioRemitente || '').trim().toLowerCase();
    const ver = String(dominioVerificado || '').trim().toLowerCase();

    if (!rem || !ver) return { coincide: false, parecido: false, motivo: '' };
    if (rem === ver) return { coincide: true, parecido: false, motivo: '' };

    const esqueletoRem = obtenerEsqueletoHomografo(rem);
    const esqueletoVer = obtenerEsqueletoHomografo(ver);

    // 1) Ataque homógrafo puro (mismo esqueleto visual o IDN/cirílico con distancia 0-1)
    if (esqueletoRem === esqueletoVer) {
      return {
        coincide: false,
        parecido: true,
        tipoSimilitud: 'homografo',
        motivo: tieneCaracteresSospechososIDN(rem)
          ? 'Dominio con caracteres homógrafos (IDN/Unicode) casi idéntico al verificado'
          : 'Dominio con sustitución visual de caracteres (homógrafo) respecto al verificado'
      };
    }

    // 2) Distancia de Levenshtein de 1 o 2 sobre el dominio completo
    const distCompleta = distanciaLevenshtein(rem, ver);
    if (distCompleta >= 1 && distCompleta <= 2) {
      return {
        coincide: false,
        parecido: true,
        tipoSimilitud: 'levenshtein',
        distancia: distCompleta,
        motivo: `Dominio parecido al verificado (diferencia de ${distCompleta} ${distCompleta === 1 ? 'carácter' : 'caracteres'})`
      };
    }

    // 3) Distancia de Levenshtein de 1 o 2 sobre el esqueleto homógrafo (ej. cambio de carácter + letra extra)
    const distEsqueleto = distanciaLevenshtein(esqueletoRem, esqueletoVer);
    if (distEsqueleto >= 1 && distEsqueleto <= 2) {
      return {
        coincide: false,
        parecido: true,
        tipoSimilitud: 'homografo_levenshtein',
        distancia: distEsqueleto,
        motivo: 'Dominio visualmente muy parecido al del proveedor verificado'
      };
    }

    // 4) Mismo nombre base con distinta terminación (ej. proveedor.com vs proveedor.mx o proveedor.com.mx)
    const baseRem = rem.split('.')[0];
    const baseVer = ver.split('.')[0];
    if (baseRem.length >= 5 && baseVer.length >= 5) {
      const distBase = distanciaLevenshtein(obtenerEsqueletoHomografo(baseRem), obtenerEsqueletoHomografo(baseVer));
      if (distBase <= 1) {
        return {
          coincide: false,
          parecido: true,
          tipoSimilitud: 'base_similar',
          distancia: distBase,
          motivo: 'Mismo nombre de dominio con distinta terminación o variación mínima'
        };
      }
    }

    return { coincide: false, parecido: false, motivo: '' };
  }

  // =========================================================================
  // 2. EXTRACCIÓN DE CLABE (18 DÍGITOS) Y RFC (PERSONA MORAL Y FÍSICA)
  // =========================================================================

  /**
   * Extrae todas las CLABE interbancarias del texto (18 dígitos, con o sin espacios o guiones).
   */
  function extraerClabes(texto) {
    if (!texto) return [];
    // Busca secuencias exactas de 18 dígitos separados opcionalmente por espacios o guiones
    const regexClabe = /(?<!\d)(?:\d[\s-]?){17}\d(?!\d)/g;
    const encontradas = new Set();
    let coincidencia;

    while ((coincidencia = regexClabe.exec(texto)) !== null) {
      const limpia = coincidencia[0].replace(/\D/g, '');
      // Filtrar secuencias obviamente falsas (18 dígitos iguales como 000000000000000000)
      if (limpia.length === 18 && !/^(\d)\1{17}$/.test(limpia)) {
        encontradas.add(limpia);
      }
    }
    return Array.from(encontradas);
  }

  /**
   * Extrae todos los RFC mexicanos del texto:
   * - Persona moral: 3 letras (A-Z, Ñ, &) + 6 dígitos de fecha (AAMMDD) + 3 caracteres de homoclave
   * - Persona física: 4 letras (A-Z, Ñ, &) + 6 dígitos de fecha (AAMMDD) + 3 caracteres de homoclave
   */
  function extraerRfcs(texto) {
    if (!texto) return [];
    const regexRfc = /(?:^|[^A-Z0-9Ñ&])([A-ZÑ&]{3,4})(\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])([A-Z0-9]{3})(?=$|[^A-Z0-9Ñ&])/gi;
    const encontrados = new Set();
    let coincidencia;

    while ((coincidencia = regexRfc.exec(texto)) !== null) {
      const rfc = (
        coincidencia[1] +
        coincidencia[2] +
        coincidencia[3] +
        coincidencia[4] +
        coincidencia[5]
      ).toUpperCase();
      encontrados.add(rfc);
    }
    return Array.from(encontrados);
  }

  /**
   * Formatea una CLABE de 18 dígitos para lectura rápida: 012 180 00458912345 1
   */
  function formatearClabe(clabe) {
    const c = String(clabe || '').replace(/\D/g, '');
    if (c.length !== 18) return clabe || '—';
    return `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6, 17)} ${c.slice(17)}`;
  }

  /**
   * Valida el dígito verificador oficial SPEI (algoritmo Banxico pesos 3-7-1 módulo 10).
   */
  function esDigitoControlClabeValido(clabe) {
    const c = String(clabe || '').replace(/\D/g, '');
    if (c.length !== 18) return false;
    const pesos = [3, 7, 1];
    let suma = 0;
    for (let i = 0; i < 17; i++) {
      suma += (parseInt(c[i], 10) * pesos[i % 3]) % 10;
    }
    const verificador = (10 - (suma % 10)) % 10;
    return verificador === parseInt(c[17], 10);
  }

  // =========================================================================
  // 3. EXTRACCIÓN DEL DOM DE GMAIL Y OUTLOOK WEB (CON SELECTORES DE RESPALDO)
  // =========================================================================

  /**
   * Extrae una dirección de correo electrónico válida desde una cadena o atributo HTML.
   */
  function extraerEmailDeTexto(texto) {
    if (!texto) return '';
    const match = String(texto).match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.\-\u00A1-\uFFFF]+\.[a-zA-Z\u00A1-\uFFFF]{2,}/);
    return match ? match[0].trim().toLowerCase() : '';
  }

  /**
   * Detecta si estamos en Gmail o Outlook Web.
   */
  function detectarServicioWebmail() {
    const host = window.location.hostname.toLowerCase();
    if (host.includes('mail.google.com')) return 'gmail';
    if (host.includes('outlook.live.com') || host.includes('outlook.office.com')) return 'outlook';
    return 'otro';
  }

  /**
   * Extrae remitente, asunto y cuerpo visible en Gmail.
   * NOTA DE MANTENIMIENTO: Gmail ofusca nombres de clase periódicamente (ej. .gD, .a3s, .hP).
   * Por eso se combinan selectores primarios con atributos semánticos de respaldo ([email], [data-message-id], [role="listitem"]).
   */
  function leerCorreoGmail() {
    // 1. Buscar el contenedor del mensaje abierto (último mensaje expandido en el hilo)
    const cuerpos = Array.from(
      document.querySelectorAll(
        '.a3s.aiL, .a3s, div[data-message-id] .ii.gt, div[role="listitem"] .ii.gt'
      )
    ).filter((el) => el.offsetParent !== null && (el.innerText || '').trim().length > 0);

    if (cuerpos.length === 0) return null;

    // Tomar el último mensaje visible expandido del hilo (el más reciente que el usuario está leyendo)
    const cuerpoEl = cuerpos[cuerpos.length - 1];
    const contenedorMensaje =
      cuerpoEl.closest('div[data-message-id]') ||
      cuerpoEl.closest('div[role="listitem"]') ||
      cuerpoEl.closest('.adn') ||
      document;

    // 2. Extraer remitente con cadena de respaldos
    let remitente = '';
    const selectoresRemitente = [
      'span.gD[email]',           // Selector clásico principal de Gmail
      'h3.iw span[email]',        // Respaldo por encabezado de remitente
      '[email]',                  // Respaldo genérico por atributo email
      '[data-hovercard-id*="@"]', // Respaldo por tarjeta de contacto de Google
      '.go'                       // Respaldo por texto "<correo@dominio.com>"
    ];

    for (const sel of selectoresRemitente) {
      const nodos = contenedorMensaje.querySelectorAll(sel);
      for (const nodo of nodos) {
        const candidato =
          nodo.getAttribute('email') ||
          nodo.getAttribute('data-hovercard-id') ||
          nodo.textContent ||
          '';
        const email = extraerEmailDeTexto(candidato);
        if (email) {
          remitente = email;
          break;
        }
      }
      if (remitente) break;
    }

    // Respaldo global si el contenedor parcial no incluyó la cabecera
    if (!remitente) {
      const todos = document.querySelectorAll('span.gD[email], [data-hovercard-id*="@"]');
      if (todos.length > 0) {
        const ultimo = todos[todos.length - 1];
        remitente = extraerEmailDeTexto(
          ultimo.getAttribute('email') || ultimo.getAttribute('data-hovercard-id') || ultimo.textContent
        );
      }
    }

    // 3. Extraer asunto con respaldos
    const asuntoEl =
      document.querySelector('h2.hP') ||
      document.querySelector('[data-legacy-thread-id] h2') ||
      document.querySelector('div[role="main"] h2');
    const asunto = (asuntoEl?.textContent || '').trim();

    if (!remitente) return null;

    return {
      servicio: 'Gmail',
      remitente,
      dominio: remitente.split('@')[1] || '',
      asunto,
      cuerpo: cuerpoEl.innerText || ''
    };
  }

  /**
   * Extrae remitente, asunto y cuerpo visible en Outlook Web (outlook.live.com y outlook.office.com).
   * NOTA DE MANTENIMIENTO: Outlook Web usa atributos ARIA y data-testid estables en inglés o español
   * según el idioma de la cuenta. Se incluyen ambos idiomas y respaldos por estructura del panel de lectura.
   */
  function leerCorreoOutlook() {
    // 1. Localizar el cuerpo del correo en el panel de lectura
    const selectoresCuerpo = [
      'div[aria-label="Cuerpo del mensaje"]',
      'div[aria-label="Message body"]',
      '[data-testid="MessageBody"]',
      '.ReadingPaneContent div[role="document"]',
      'div[role="document"]'
    ];

    let cuerpoEl = null;
    for (const sel of selectoresCuerpo) {
      const candidatos = Array.from(document.querySelectorAll(sel)).filter(
        (el) => el.offsetParent !== null && (el.innerText || '').trim().length > 0
      );
      if (candidatos.length > 0) {
        cuerpoEl = candidatos[candidatos.length - 1];
        break;
      }
    }

    if (!cuerpoEl) return null;

    // 2. Localizar el encabezado del panel de lectura para extraer el remitente
    const panelLectura =
      cuerpoEl.closest('[data-app-section="ConversationContainer"]') ||
      cuerpoEl.closest('[role="main"]') ||
      document;

    let remitente = '';
    const selectoresRemitente = [
      '[data-testid="MessageHeader"] [title*="@"]',
      '[data-testid="MessageHeader"] span[aria-label*="@"]',
      '[data-automationid="MessageHeader"] [title*="@"]',
      'span.OZZZK',
      '[aria-label*="De:"] [title*="@"]',
      '[aria-label*="From:"] [title*="@"]',
      'span[title*="@"]',
      'button[aria-label*="@"]'
    ];

    for (const sel of selectoresRemitente) {
      const nodos = panelLectura.querySelectorAll(sel);
      for (const nodo of nodos) {
        // Ignorar nodos fuera del encabezado o de la lista lateral de correos
        if (nodo.closest('[role="listbox"]')) continue;
        const candidato =
          nodo.getAttribute('title') ||
          nodo.getAttribute('aria-label') ||
          nodo.textContent ||
          '';
        const email = extraerEmailDeTexto(candidato);
        if (email) {
          remitente = email;
          break;
        }
      }
      if (remitente) break;
    }

    // 3. Extraer asunto
    const asuntoEl =
      panelLectura.querySelector('[data-testid="SubjectLine"]') ||
      panelLectura.querySelector('span[role="heading"][aria-level="2"]') ||
      panelLectura.querySelector('div[role="heading"][aria-level="2"]');
    const asunto = (asuntoEl?.textContent || '').trim();

    if (!remitente) return null;

    return {
      servicio: 'Outlook Web',
      remitente,
      dominio: remitente.split('@')[1] || '',
      asunto,
      cuerpo: cuerpoEl.innerText || ''
    };
  }

  /**
   * Lee el correo actualmente abierto según el servicio webmail activo.
   */
  function leerCorreoActual() {
    const servicio = detectarServicioWebmail();
    if (servicio === 'gmail') return leerCorreoGmail();
    if (servicio === 'outlook') return leerCorreoOutlook();
    return null;
  }

  // =========================================================================
  // 4. MOTOR DE CONTRASTE Y DETECCIÓN DE FRAUDE SPEI
  // =========================================================================

  /**
   * Contrasta los datos extraídos del correo contra el catálogo local de proveedores verificados.
   */
  function evaluarCorreo(correo, proveedores) {
    const clabes = extraerClabes(correo.cuerpo);
    const rfcs = extraerRfcs(correo.cuerpo);
    const dominioRemitente = correo.dominio.toLowerCase();

    // 1. Buscar coincidencia exacta por dominio verificado
    const proveedorExacto = proveedores.find(
      (p) => (p.dominio || '').trim().toLowerCase() === dominioRemitente
    );

    // 2. Si el dominio coincide exactamente con un proveedor verificado
    if (proveedorExacto) {
      const clabeVerificada = (proveedorExacto.clabe || '').replace(/\D/g, '');
      const rfcVerificado = (proveedorExacto.rfc || '').trim().toUpperCase();

      const clabesDistintas = clabes.filter((c) => c !== clabeVerificada);
      const rfcsDistintos = rfcVerificado
        ? rfcs.filter((r) => r !== rfcVerificado)
        : [];

      // Fraude tipo A: CLABE cambiada en correo de proveedor conocido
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
          rfcs
        };
      }

      // Fraude tipo B: RFC distinto al verificado del proveedor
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
          rfcs
        };
      }

      // Coincidencia verificada (dominio coincide y CLABE/RFC presentes coinciden)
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
          rfcs
        };
      }

      // El correo es del proveedor verificado pero no menciona CLABE ni RFC: no molestar
      return { estado: 'neutro' };
    }

    // 3. Si no hay coincidencia exacta de dominio, buscar dominio parecido (Levenshtein 1-2 u homógrafo)
    for (const prov of proveedores) {
      const similitud = analizarSimilitudDominio(dominioRemitente, prov.dominio);
      if (similitud.parecido) {
        const clabeVerificada = (prov.clabe || '').replace(/\D/g, '');
        const rfcVerificado = (prov.rfc || '').trim().toUpperCase();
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
          rfcs
        };
      }
    }

    // 4. Caso adicional: dominio totalmente distinto, pero usa el RFC de un proveedor verificado con otra CLABE
    if (rfcs.length > 0 && clabes.length > 0) {
      const provPorRfc = proveedores.find(
        (p) => p.rfc && rfcs.includes(p.rfc.trim().toUpperCase())
      );
      if (provPorRfc) {
        const clabeVerificada = (provPorRfc.clabe || '').replace(/\D/g, '');
        if (!clabes.includes(clabeVerificada)) {
          return {
            estado: 'fraude',
            subtipo: 'suplantacion_rfc',
            proveedor: provPorRfc,
            motivo: 'El correo menciona el RFC de un proveedor verificado desde un dominio no autorizado con otra CLABE',
            clabeCorreo: clabes[0],
            clabeVerificada,
            rfcCorreo: provPorRfc.rfc,
            rfcVerificado: provPorRfc.rfc,
            dominioCorreo: dominioRemitente,
            dominioVerificado: provPorRfc.dominio,
            clabes,
            rfcs
          };
        }
      }
    }

    // 5. Remitente no registrado que incluye una CLABE de 18 dígitos -> Alerta amarilla
    if (clabes.length > 0) {
      return {
        estado: 'no_verificado',
        motivo: 'Remitente no verificado solicita o incluye una CLABE interbancaria',
        clabeCorreo: clabes[0],
        rfcCorreo: rfcs[0] || '',
        dominioCorreo: dominioRemitente,
        clabes,
        rfcs
      };
    }

    return { estado: 'neutro' };
  }

  // =========================================================================
  // 5. INTERFAZ VISUAL INYECTADA (ALERTA ROJA, INSIGNIA VERDE, ALERTA AMARILLA)
  // =========================================================================

  /**
   * Elimina cualquier banner anterior inyectado por CLABE Segura.
   */
  function limpiarInterfaz() {
    const existente = document.getElementById(ID_BANNER);
    if (existente) existente.remove();
  }

  /**
   * Escapa caracteres HTML para evitar inyección desde asuntos o nombres de proveedores.
   */
  function escaparHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Resalta visualmente los dígitos distintos de la CLABE del correo frente a la CLABE verificada.
   */
  function renderizarClabeConDiferencias(clabeCorreo, clabeVerificada) {
    if (!clabeCorreo) return '<span class="cs-muted">No incluida en el correo</span>';
    const a = clabeCorreo.replace(/\D/g, '');
    const b = (clabeVerificada || '').replace(/\D/g, '');
    if (a.length !== 18 || b.length !== 18) return escaparHtml(formatearClabe(clabeCorreo));

    const cortes = new Set([3, 6, 17]);
    let html = '';
    for (let i = 0; i < 18; i++) {
      if (cortes.has(i)) html += ' ';
      if (a[i] !== b[i]) {
        html += `<mark class="cs-diff">${escaparHtml(a[i])}</mark>`;
      } else {
        html += escaparHtml(a[i]);
      }
    }
    return html;
  }

  /**
   * Renderiza la alerta roja fija y muy visible en caso de fraude o discrepancia.
   */
  function mostrarAlertaRoja(resultado, correo, huella) {
    limpiarInterfaz();

    const raiz = document.createElement('div');
    raiz.id = ID_BANNER;
    raiz.className = 'cs-root cs-alerta-roja-wrapper';
    raiz.setAttribute('role', 'alertdialog');
    raiz.setAttribute('aria-live', 'assertive');

    const nombreProv = escaparHtml(resultado.proveedor.nombre);
    const clabeCorreoHtml = renderizarClabeConDiferencias(
      resultado.clabeCorreo,
      resultado.clabeVerificada
    );
    const clabeVerificadaTxt = escaparHtml(formatearClabe(resultado.clabeVerificada));
    const dominioCorreoMostrar = decodificarDominioIDN(resultado.dominioCorreo);
    const mostrarRfc = Boolean(resultado.rfcCorreo || resultado.rfcVerificado);
    const rfcCoincide =
      resultado.rfcCorreo &&
      resultado.rfcVerificado &&
      resultado.rfcCorreo === resultado.rfcVerificado;

    const notaBanxico =
      resultado.clabeCorreo && !esDigitoControlClabeValido(resultado.clabeCorreo)
        ? '<div class="cs-nota-tecnica">Nota: el dígito verificador de la CLABE en el correo tampoco coincide con el estándar SPEI de Banxico.</div>'
        : '';

    raiz.innerHTML = `
      <div class="cs-card-roja">
        <div class="cs-roja-cabecera">
          <div class="cs-icono-alerta" aria-hidden="true">!</div>
          <div class="cs-roja-titulo-bloque">
            <div class="cs-roja-etiqueta">CLABE Segura · Alerta de posible fraude SPEI</div>
            <h2 class="cs-roja-titulo">
              ALTO: esta CLABE no coincide con la verificada de ${nombreProv}. No pagues hasta confirmar por un canal distinto (llamada o WhatsApp al número que ya conoces).
            </h2>
            <p class="cs-roja-motivo">Motivo detectado: <strong>${escaparHtml(resultado.motivo)}</strong></p>
          </div>
        </div>

        <div class="cs-comparacion-grid">
          <div class="cs-col-comparacion cs-col-peligro">
            <div class="cs-col-titulo">Datos recibidos en este correo</div>
            <div class="cs-dato-fila">
              <span class="cs-dato-label">CLABE del correo</span>
              <span class="cs-dato-mono">${clabeCorreoHtml}</span>
            </div>
            <div class="cs-dato-fila">
              <span class="cs-dato-label">Dominio remitente</span>
              <span class="cs-dato-mono ${resultado.dominioCorreo !== resultado.dominioVerificado ? 'cs-texto-peligro' : ''}">
                ${escaparHtml(dominioCorreoMostrar)}
                ${resultado.dominioCorreo !== dominioCorreoMostrar ? ` (${escaparHtml(resultado.dominioCorreo)})` : ''}
              </span>
            </div>
            ${mostrarRfc ? `
            <div class="cs-dato-fila">
              <span class="cs-dato-label">RFC en el correo</span>
              <span class="cs-dato-mono ${!rfcCoincide && resultado.rfcCorreo ? 'cs-texto-peligro' : ''}">
                ${escaparHtml(resultado.rfcCorreo || 'No incluido')}
              </span>
            </div>` : ''}
          </div>

          <div class="cs-col-comparacion cs-col-segura">
            <div class="cs-col-titulo">Registro verificado de ${nombreProv}</div>
            <div class="cs-dato-fila">
              <span class="cs-dato-label">CLABE verificada</span>
              <span class="cs-dato-mono cs-texto-seguro">${clabeVerificadaTxt}</span>
            </div>
            <div class="cs-dato-fila">
              <span class="cs-dato-label">Dominio verificado</span>
              <span class="cs-dato-mono cs-texto-seguro">${escaparHtml(resultado.dominioVerificado)}</span>
            </div>
            ${mostrarRfc ? `
            <div class="cs-dato-fila">
              <span class="cs-dato-label">RFC verificado</span>
              <span class="cs-dato-mono cs-texto-seguro">${escaparHtml(resultado.rfcVerificado || 'Sin RFC registrado')}</span>
            </div>` : ''}
          </div>
        </div>

        ${notaBanxico}

        <div class="cs-acciones-roja" id="cs-acciones-iniciales">
          <button type="button" class="cs-btn cs-btn-blanco" id="cs-btn-entendido">
            Entendido, no pagaré
          </button>
          <button type="button" class="cs-btn cs-btn-borde-claro" id="cs-btn-pedir-actualizar">
            Es legítimo, actualizar registro
          </button>
        </div>

        <div class="cs-confirmacion-panel cs-oculto" id="cs-panel-confirmacion">
          <p class="cs-confirmacion-texto">
            <strong>Confirmación obligatoria:</strong> antes de sobrescribir los datos verificados de <strong>${nombreProv}</strong>, confirma que validaste este cambio por teléfono o WhatsApp directamente con tu contacto habitual.
          </p>
          <label class="cs-checkbox-label">
            <input type="checkbox" id="cs-check-confirmacion" />
            <span>Confirmo por un canal distinto al correo que los nuevos datos son legítimos.</span>
          </label>
          <div class="cs-confirmacion-error cs-oculto" id="cs-error-confirmacion"></div>
          <div class="cs-acciones-roja">
            <button type="button" class="cs-btn cs-btn-peligro-confirmar" id="cs-btn-confirmar-guardar" disabled>
              Confirmar y actualizar proveedor
            </button>
            <button type="button" class="cs-btn cs-btn-borde-claro" id="cs-btn-cancelar-actualizar">
              Cancelar
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(raiz);

    // Eventos de botones
    const btnEntendido = raiz.querySelector('#cs-btn-entendido');
    const btnPedirActualizar = raiz.querySelector('#cs-btn-pedir-actualizar');
    const panelConfirmacion = raiz.querySelector('#cs-panel-confirmacion');
    const accionesIniciales = raiz.querySelector('#cs-acciones-iniciales');
    const checkConfirmacion = raiz.querySelector('#cs-check-confirmacion');
    const btnConfirmarGuardar = raiz.querySelector('#cs-btn-confirmar-guardar');
    const btnCancelar = raiz.querySelector('#cs-btn-cancelar-actualizar');
    const errorConfirmacion = raiz.querySelector('#cs-error-confirmacion');

    btnEntendido.addEventListener('click', () => {
      huellasDescartadas.add(huella);
      chrome.runtime.sendMessage({ accion: 'LIMPIAR_BADGE' });
      limpiarInterfaz();
    });

    btnPedirActualizar.addEventListener('click', () => {
      accionesIniciales.classList.add('cs-oculto');
      panelConfirmacion.classList.remove('cs-oculto');
    });

    btnCancelar.addEventListener('click', () => {
      panelConfirmacion.classList.add('cs-oculto');
      accionesIniciales.classList.remove('cs-oculto');
      checkConfirmacion.checked = false;
      btnConfirmarGuardar.disabled = true;
    });

    checkConfirmacion.addEventListener('change', () => {
      btnConfirmarGuardar.disabled = !checkConfirmacion.checked;
    });

    btnConfirmarGuardar.addEventListener('click', () => {
      if (!checkConfirmacion.checked) return;
      btnConfirmarGuardar.disabled = true;
      btnConfirmarGuardar.textContent = 'Actualizando...';

      chrome.runtime.sendMessage(
        {
          accion: 'ACTUALIZAR_PROVEEDOR',
          payload: {
            proveedorId: resultado.proveedor.id,
            nuevaClabe: resultado.clabeCorreo || resultado.clabeVerificada,
            nuevoDominio: resultado.dominioCorreo,
            nuevoRfc: resultado.rfcCorreo || resultado.rfcVerificado,
            remitente: correo.remitente,
            servicio: correo.servicio
          }
        },
        (resp) => {
          if (resp && resp.ok) {
            limpiarInterfaz();
            ultimaHuellaCorreo = '';
            ejecutarAnalisis();
          } else {
            errorConfirmacion.textContent = resp?.error || 'No se pudo actualizar el proveedor.';
            errorConfirmacion.classList.remove('cs-oculto');
            btnConfirmarGuardar.disabled = false;
            btnConfirmarGuardar.textContent = 'Confirmar y actualizar proveedor';
          }
        }
      );
    });
  }

  /**
   * Renderiza la insignia verde discreta cuando el correo coincide con un proveedor verificado.
   */
  function mostrarInsigniaVerde(resultado) {
    limpiarInterfaz();

    const raiz = document.createElement('div');
    raiz.id = ID_BANNER;
    raiz.className = 'cs-root cs-insignia-verde';
    raiz.setAttribute('role', 'status');

    raiz.innerHTML = `
      <span class="cs-verde-check" aria-hidden="true">✓</span>
      <div class="cs-verde-texto">
        <strong>Proveedor verificado: CLABE y dominio coinciden</strong>
        <span>${escaparHtml(resultado.proveedor.nombre)} · ${escaparHtml(resultado.dominioVerificado)}</span>
      </div>
      <button type="button" class="cs-cerrar-discreto" aria-label="Ocultar aviso" title="Ocultar">×</button>
    `;

    raiz.querySelector('.cs-cerrar-discreto').addEventListener('click', limpiarInterfaz);
    document.body.appendChild(raiz);
  }

  /**
   * Renderiza la alerta amarilla cuando llega una CLABE de un remitente no registrado,
   * permitiendo registrarlo ahí mismo como proveedor verificado.
   */
  function mostrarAlertaAmarilla(resultado, correo, huella) {
    limpiarInterfaz();

    const raiz = document.createElement('div');
    raiz.id = ID_BANNER;
    raiz.className = 'cs-root cs-alerta-amarilla-wrapper';
    raiz.setAttribute('role', 'region');

    const nombreSugerido = (resultado.dominioCorreo.split('.')[0] || '')
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());

    raiz.innerHTML = `
      <div class="cs-card-amarilla">
        <div class="cs-amarilla-cabecera">
          <div class="cs-icono-amarillo" aria-hidden="true">!</div>
          <div class="cs-amarilla-contenido">
            <div class="cs-amarilla-titulo">Remitente no verificado</div>
            <p class="cs-amarilla-desc">
              El correo de <strong>${escaparHtml(correo.remitente)}</strong> incluye la CLABE
              <span class="cs-dato-mono-inline">${escaparHtml(formatearClabe(resultado.clabeCorreo))}</span>,
              pero este remitente no está en tu lista de proveedores verificados. Confirma sus datos antes de transferir.
            </p>
          </div>
          <button type="button" class="cs-cerrar-amarillo" aria-label="Cerrar aviso">×</button>
        </div>

        <div class="cs-amarilla-acciones" id="cs-amarilla-botones">
          <button type="button" class="cs-btn cs-btn-ambar" id="cs-btn-mostrar-registro">
            Registrar como proveedor verificado
          </button>
          <button type="button" class="cs-btn cs-btn-neutro" id="cs-btn-abrir-opciones">
            Abrir opciones
          </button>
        </div>

        <form class="cs-form-rapido cs-oculto" id="cs-form-rapido">
          <div class="cs-form-grid">
            <label>
              Nombre del proveedor
              <input type="text" id="cs-input-nombre" value="${escaparHtml(nombreSugerido)}" required />
            </label>
            <label>
              Dominio verificado
              <input type="text" id="cs-input-dominio" value="${escaparHtml(resultado.dominioCorreo)}" required />
            </label>
            <label>
              CLABE verificada (18 dígitos)
              <input type="text" id="cs-input-clabe" value="${escaparHtml(resultado.clabeCorreo)}" maxlength="22" required />
            </label>
            <label>
              RFC (opcional)
              <input type="text" id="cs-input-rfc" value="${escaparHtml(resultado.rfcCorreo)}" maxlength="13" placeholder="Ej. ABC120101XY9" />
            </label>
          </div>
          <div class="cs-confirmacion-error cs-oculto" id="cs-error-rapido"></div>
          <div class="cs-amarilla-acciones">
            <button type="submit" class="cs-btn cs-btn-ambar">Guardar proveedor verificado</button>
            <button type="button" class="cs-btn cs-btn-neutro" id="cs-btn-cancelar-rapido">Cancelar</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(raiz);

    const btnCerrar = raiz.querySelector('.cs-cerrar-amarillo');
    const btnMostrar = raiz.querySelector('#cs-btn-mostrar-registro');
    const btnOpciones = raiz.querySelector('#cs-btn-abrir-opciones');
    const bloqueBotones = raiz.querySelector('#cs-amarilla-botones');
    const form = raiz.querySelector('#cs-form-rapido');
    const btnCancelar = raiz.querySelector('#cs-btn-cancelar-rapido');
    const errorBox = raiz.querySelector('#cs-error-rapido');

    btnCerrar.addEventListener('click', () => {
      huellasDescartadas.add(huella);
      limpiarInterfaz();
    });

    btnMostrar.addEventListener('click', () => {
      bloqueBotones.classList.add('cs-oculto');
      form.classList.remove('cs-oculto');
    });

    btnCancelar.addEventListener('click', () => {
      form.classList.add('cs-oculto');
      bloqueBotones.classList.remove('cs-oculto');
    });

    btnOpciones.addEventListener('click', () => {
      chrome.runtime.sendMessage({
        accion: 'ABRIR_OPCIONES',
        params: {
          nombre: nombreSugerido,
          dominio: resultado.dominioCorreo,
          clabe: resultado.clabeCorreo,
          rfc: resultado.rfcCorreo || ''
        }
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      errorBox.classList.add('cs-oculto');

      const payload = {
        nombre: raiz.querySelector('#cs-input-nombre').value.trim(),
        dominio: raiz.querySelector('#cs-input-dominio').value.trim(),
        clabe: raiz.querySelector('#cs-input-clabe').value.trim(),
        rfc: raiz.querySelector('#cs-input-rfc').value.trim()
      };

      chrome.runtime.sendMessage({ accion: 'AGREGAR_PROVEEDOR', payload }, (resp) => {
        if (resp && resp.ok) {
          limpiarInterfaz();
          ultimaHuellaCorreo = '';
          ejecutarAnalisis();
        } else {
          errorBox.textContent = resp?.error || 'No se pudo guardar el proveedor.';
          errorBox.classList.remove('cs-oculto');
        }
      });
    });
  }

  // =========================================================================
  // 6. CICLO DE DETECCIÓN EN SPA (MUTATIONOBSERVER + CAMBIOS DE URL)
  // =========================================================================

  function ejecutarAnalisis() {
    chrome.runtime.sendMessage({ accion: 'OBTENER_DATOS' }, (respuesta) => {
      if (chrome.runtime.lastError || !respuesta || !respuesta.ok) return;

      if (!respuesta.extensionActiva) {
        limpiarInterfaz();
        return;
      }

      const correo = leerCorreoActual();
      if (!correo) {
        ultimaHuellaCorreo = '';
        limpiarInterfaz();
        return;
      }

      const huella = `${correo.remitente}|${correo.asunto}|${correo.cuerpo.slice(0, 300)}|${respuesta.proveedores.length}`;
      if (huella === ultimaHuellaCorreo) return;
      ultimaHuellaCorreo = huella;

      if (huellasDescartadas.has(huella)) {
        limpiarInterfaz();
        return;
      }

      const resultado = evaluarCorreo(correo, respuesta.proveedores);

      if (resultado.estado === 'fraude') {
        mostrarAlertaRoja(resultado, correo, huella);
        chrome.runtime.sendMessage({
          accion: 'REGISTRAR_ALERTA',
          payload: {
            tipo: 'fraude',
            remitente: correo.remitente,
            dominioRemitente: correo.dominio,
            proveedorRelacionado: resultado.proveedor.nombre,
            motivo: resultado.motivo,
            clabeDetectada: resultado.clabeCorreo,
            clabeVerificada: resultado.clabeVerificada,
            rfcDetectado: resultado.rfcCorreo,
            rfcVerificado: resultado.rfcVerificado,
            asunto: correo.asunto,
            servicio: correo.servicio
          }
        });
      } else if (resultado.estado === 'verificado') {
        mostrarInsigniaVerde(resultado);
      } else if (resultado.estado === 'no_verificado') {
        mostrarAlertaAmarilla(resultado, correo, huella);
        chrome.runtime.sendMessage({
          accion: 'REGISTRAR_ALERTA',
          payload: {
            tipo: 'no_verificado',
            remitente: correo.remitente,
            dominioRemitente: correo.dominio,
            proveedorRelacionado: '',
            motivo: resultado.motivo,
            clabeDetectada: resultado.clabeCorreo,
            rfcDetectado: resultado.rfcCorreo,
            asunto: correo.asunto,
            servicio: correo.servicio
          }
        });
      } else {
        limpiarInterfaz();
      }
    });
  }

  function programarAnalisis() {
    clearTimeout(temporizadorAnalisis);
    temporizadorAnalisis = setTimeout(ejecutarAnalisis, 350);
  }

  // Observar mutaciones del DOM (Gmail y Outlook Web cargan correos dinámicamente)
  const observador = new MutationObserver((mutaciones) => {
    // Ignorar mutaciones dentro de nuestra propia interfaz inyectada
    const esSoloPropio = mutaciones.every(
      (m) => m.target && m.target.closest && m.target.closest(`#${ID_BANNER}`)
    );
    if (!esSoloPropio) {
      programarAnalisis();
    }
  });

  observador.observe(document.body, {
    childList: true,
    subtree: true
  });

  window.addEventListener('hashchange', programarAnalisis);
  window.addEventListener('popstate', programarAnalisis);

  // Re-analizar automáticamente si el usuario agrega/edita un proveedor desde Opciones
  chrome.storage.onChanged.addListener((cambios, area) => {
    if (area === 'local' && (cambios.proveedores || cambios.extensionActiva)) {
      ultimaHuellaCorreo = '';
      programarAnalisis();
    }
  });

  // Análisis inicial al cargar el correo
  programarAnalisis();
})();
