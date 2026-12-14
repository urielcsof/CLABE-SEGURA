/**
 * CLABE Segura — options.js
 *
 * Administra el catálogo local de proveedores verificados (alta, edición, baja)
 * y el historial de alertas con exportación a CSV compatible con Excel en México.
 */

(() => {
  'use strict';

  const REGEX_RFC = /^[A-ZÑ&]{3,4}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[A-Z0-9]{3}$/;

  const form = document.getElementById('form-proveedor');
  const tituloForm = document.getElementById('titulo-form');
  const inputId = document.getElementById('proveedor-id');
  const inputNombre = document.getElementById('input-nombre');
  const inputDominio = document.getElementById('input-dominio');
  const inputRfc = document.getElementById('input-rfc');
  const inputClabe = document.getElementById('input-clabe');
  const hintClabe = document.getElementById('hint-clabe');
  const btnGuardar = document.getElementById('btn-guardar');
  const btnCancelarEdicion = document.getElementById('btn-cancelar-edicion');
  const msgError = document.getElementById('msg-error');
  const msgOk = document.getElementById('msg-ok');

  const tablaProveedores = document.getElementById('tabla-proveedores');
  const totalProveedores = document.getElementById('total-proveedores');
  const buscarProveedor = document.getElementById('buscar-proveedor');

  const tablaAlertas = document.getElementById('tabla-alertas');
  const totalAlertas = document.getElementById('total-alertas');
  const filtroTipoAlerta = document.getElementById('filtro-tipo-alerta');
  const btnExportarCsv = document.getElementById('btn-exportar-csv');
  const btnLimpiarHistorial = document.getElementById('btn-limpiar-historial');

  let proveedores = [];
  let alertas = [];
  let idConfirmarEliminar = null;
  let confirmarLimpiarHistorial = false;

  // =========================================================================
  // UTILIDADES DE VALIDACIÓN Y FORMATO
  // =========================================================================

  function normalizarDominio(valor) {
    return String(valor || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^.*@/, '')
      .replace(/\/.*$/, '')
      .replace(/^www\./, '');
  }

  function normalizarClabe(valor) {
    return String(valor || '').replace(/\D/g, '');
  }

  function normalizarRfc(valor) {
    return String(valor || '').trim().toUpperCase().replace(/[\s-]/g, '');
  }

  function formatearClabe(clabe) {
    const c = normalizarClabe(clabe);
    if (c.length !== 18) return clabe || '—';
    return `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6, 17)} ${c.slice(17)}`;
  }

  function validarDigitoBanxico(clabe) {
    const c = normalizarClabe(clabe);
    if (c.length !== 18) return false;
    const pesos = [3, 7, 1];
    let suma = 0;
    for (let i = 0; i < 17; i++) {
      suma += (parseInt(c[i], 10) * pesos[i % 3]) % 10;
    }
    return ((10 - (suma % 10)) % 10) === parseInt(c[17], 10);
  }

  function formatearFechaMX(iso) {
    try {
      return new Intl.DateTimeFormat('es-MX', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso));
    } catch {
      return iso || '';
    }
  }

  function mostrarMensaje(tipo, texto) {
    msgError.style.display = 'none';
    msgOk.style.display = 'none';
    if (!texto) return;
    if (tipo === 'error') {
      msgError.textContent = texto;
      msgError.style.display = 'block';
    } else {
      msgOk.textContent = texto;
      msgOk.style.display = 'block';
    }
  }

  // =========================================================================
  // RENDERIZADO DE TABLAS
  // =========================================================================

  function renderizarProveedores() {
    const filtro = buscarProveedor.value.trim().toLowerCase();
    const filtrados = proveedores.filter((p) => {
      if (!filtro) return true;
      return (
        (p.nombre || '').toLowerCase().includes(filtro) ||
        (p.dominio || '').toLowerCase().includes(filtro) ||
        (p.rfc || '').toLowerCase().includes(filtro) ||
        (p.clabe || '').includes(filtro)
      );
    });

    totalProveedores.textContent = String(proveedores.length);
    tablaProveedores.innerHTML = '';

    if (filtrados.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.className = 'empty-row';
      td.textContent =
        proveedores.length === 0
          ? 'Todavía no tienes proveedores verificados. Agrega el primero en el formulario de la izquierda.'
          : 'Ningún proveedor coincide con tu búsqueda.';
      tr.appendChild(td);
      tablaProveedores.appendChild(tr);
      return;
    }

    filtrados.forEach((prov) => {
      const tr = document.createElement('tr');

      const tdNombre = document.createElement('td');
      tdNombre.style.fontWeight = '600';
      tdNombre.textContent = prov.nombre;

      const tdDominio = document.createElement('td');
      tdDominio.className = 'mono';
      tdDominio.textContent = prov.dominio;

      const tdRfc = document.createElement('td');
      tdRfc.className = 'mono';
      tdRfc.textContent = prov.rfc || '—';

      const tdClabe = document.createElement('td');
      tdClabe.className = 'mono';
      tdClabe.textContent = formatearClabe(prov.clabe);

      const tdAcciones = document.createElement('td');
      tdAcciones.style.whiteSpace = 'nowrap';

      const btnEditar = document.createElement('button');
      btnEditar.type = 'button';
      btnEditar.className = 'btn btn-edit-text';
      btnEditar.textContent = 'Editar';
      btnEditar.addEventListener('click', () => iniciarEdicion(prov));

      const btnEliminar = document.createElement('button');
      btnEliminar.type = 'button';
      btnEliminar.className = 'btn btn-danger-text';
      btnEliminar.textContent = idConfirmarEliminar === prov.id ? '¿Seguro? Eliminar' : 'Eliminar';
      btnEliminar.addEventListener('click', () => eliminarProveedor(prov.id));

      tdAcciones.appendChild(btnEditar);
      tdAcciones.appendChild(btnEliminar);

      tr.appendChild(tdNombre);
      tr.appendChild(tdDominio);
      tr.appendChild(tdRfc);
      tr.appendChild(tdClabe);
      tr.appendChild(tdAcciones);
      tablaProveedores.appendChild(tr);
    });
  }

  function etiquetaTipo(tipo) {
    if (tipo === 'fraude') return 'Posible fraude';
    if (tipo === 'no_verificado') return 'Remitente nuevo';
    if (tipo === 'actualizacion') return 'Actualización';
    return 'Evento';
  }

  function renderizarAlertas() {
    const tipoFiltro = filtroTipoAlerta.value;
    const filtradas = alertas.filter((a) => tipoFiltro === 'todas' || a.tipo === tipoFiltro);

    totalAlertas.textContent = String(alertas.length);
    tablaAlertas.innerHTML = '';

    if (filtradas.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.className = 'empty-row';
      td.textContent = 'No hay alertas registradas para este filtro.';
      tr.appendChild(td);
      tablaAlertas.appendChild(tr);
      return;
    }

    filtradas.forEach((alerta) => {
      const tr = document.createElement('tr');

      const tdFecha = document.createElement('td');
      tdFecha.className = 'mono';
      tdFecha.style.whiteSpace = 'nowrap';
      tdFecha.textContent = formatearFechaMX(alerta.fecha);

      const tdTipo = document.createElement('td');
      tdTipo.className = `estado-${alerta.tipo || 'fraude'}`;
      tdTipo.textContent = etiquetaTipo(alerta.tipo);

      const tdRemitente = document.createElement('td');
      tdRemitente.textContent = alerta.remitente || '—';

      const tdMotivo = document.createElement('td');
      tdMotivo.textContent = alerta.motivo || '—';

      const tdClabe = document.createElement('td');
      tdClabe.className = 'mono';
      tdClabe.style.fontSize = '12px';
      if (alerta.clabeDetectada && alerta.clabeVerificada && alerta.clabeDetectada !== alerta.clabeVerificada) {
        tdClabe.textContent = `Correo: ${alerta.clabeDetectada} | Verificada: ${alerta.clabeVerificada}`;
      } else {
        tdClabe.textContent = alerta.clabeDetectada || alerta.clabeVerificada || '—';
      }

      tr.appendChild(tdFecha);
      tr.appendChild(tdTipo);
      tr.appendChild(tdRemitente);
      tr.appendChild(tdMotivo);
      tr.appendChild(tdClabe);
      tablaAlertas.appendChild(tr);
    });
  }

  // =========================================================================
  // CRUD DE PROVEEDORES VERIFICADOS
  // =========================================================================

  function limpiarFormulario() {
    inputId.value = '';
    inputNombre.value = '';
    inputDominio.value = '';
    inputRfc.value = '';
    inputClabe.value = '';
    tituloForm.textContent = 'Nuevo proveedor verificado';
    btnGuardar.textContent = 'Guardar proveedor';
    btnCancelarEdicion.style.display = 'none';
    hintClabe.className = 'hint';
    hintClabe.textContent = 'Ingresa los 18 dígitos sin letras.';
  }

  function iniciarEdicion(prov) {
    mostrarMensaje('', '');
    inputId.value = prov.id;
    inputNombre.value = prov.nombre;
    inputDominio.value = prov.dominio;
    inputRfc.value = prov.rfc || '';
    inputClabe.value = prov.clabe;
    tituloForm.textContent = `Editar proveedor: ${prov.nombre}`;
    btnGuardar.textContent = 'Actualizar proveedor';
    btnCancelarEdicion.style.display = 'inline-block';
    actualizarHintClabe();
    inputNombre.focus();
  }

  async function eliminarProveedor(id) {
    if (idConfirmarEliminar !== id) {
      idConfirmarEliminar = id;
      renderizarProveedores();
      setTimeout(() => {
        if (idConfirmarEliminar === id) {
          idConfirmarEliminar = null;
          renderizarProveedores();
        }
      }, 4500);
      return;
    }

    idConfirmarEliminar = null;
    proveedores = proveedores.filter((p) => p.id !== id);
    await chrome.storage.local.set({ proveedores });
    if (inputId.value === id) limpiarFormulario();
    mostrarMensaje('ok', 'Proveedor eliminado del registro local.');
    renderizarProveedores();
  }

  function actualizarHintClabe() {
    const limpia = normalizarClabe(inputClabe.value);
    if (!limpia) {
      hintClabe.className = 'hint';
      hintClabe.textContent = 'Ingresa los 18 dígitos sin letras.';
      return;
    }
    if (limpia.length < 18) {
      hintClabe.className = 'hint';
      hintClabe.textContent = `Llevas ${limpia.length} de 18 dígitos.`;
      return;
    }
    if (limpia.length > 18) {
      hintClabe.className = 'hint warn';
      hintClabe.textContent = `Tiene ${limpia.length} dígitos; una CLABE debe tener exactamente 18.`;
      return;
    }
    if (validarDigitoBanxico(limpia)) {
      hintClabe.className = 'hint ok';
      hintClabe.textContent = '18 dígitos · Dígito verificador SPEI (Banxico) válido.';
    } else {
      hintClabe.className = 'hint warn';
      hintClabe.textContent = '18 dígitos · El dígito verificador no coincide con el cálculo Banxico; revísala bien.';
    }
  }

  inputClabe.addEventListener('input', actualizarHintClabe);

  btnCancelarEdicion.addEventListener('click', () => {
    limpiarFormulario();
    mostrarMensaje('', '');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    mostrarMensaje('', '');

    const idEditando = inputId.value.trim();
    const nombre = inputNombre.value.trim();
    const dominio = normalizarDominio(inputDominio.value);
    const rfc = normalizarRfc(inputRfc.value);
    const clabe = normalizarClabe(inputClabe.value);

    if (!nombre) {
      mostrarMensaje('error', 'Ingresa el nombre del proveedor.');
      return;
    }
    if (!dominio || !dominio.includes('.')) {
      mostrarMensaje('error', 'Ingresa un dominio de correo válido (por ejemplo: proveedor.com.mx).');
      return;
    }
    if (!REGEX_RFC.test(rfc)) {
      mostrarMensaje('error', 'El RFC no tiene formato válido (3 o 4 letras, 6 dígitos de fecha AAMMDD y 3 caracteres de homoclave).');
      return;
    }
    if (clabe.length !== 18) {
      mostrarMensaje('error', 'La CLABE debe tener exactamente 18 dígitos numéricos.');
      return;
    }

    const duplicado = proveedores.find(
      (p) => normalizarDominio(p.dominio) === dominio && p.id !== idEditando
    );
    if (duplicado) {
      mostrarMensaje('error', `Ya existe otro proveedor registrado con el dominio ${dominio} (${duplicado.nombre}).`);
      return;
    }

    const ahora = new Date().toISOString();

    if (idEditando) {
      proveedores = proveedores.map((p) =>
        p.id === idEditando
          ? { ...p, nombre, dominio, rfc, clabe, actualizadoEn: ahora }
          : p
      );
      await chrome.storage.local.set({ proveedores });
      limpiarFormulario();
      mostrarMensaje('ok', `Proveedor "${nombre}" actualizado correctamente.`);
    } else {
      const nuevo = {
        id: `prov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        nombre,
        dominio,
        rfc,
        clabe,
        creadoEn: ahora,
        actualizadoEn: ahora
      };
      proveedores = [nuevo, ...proveedores];
      await chrome.storage.local.set({ proveedores });
      limpiarFormulario();
      mostrarMensaje('ok', `Proveedor "${nombre}" registrado y verificado localmente.`);
    }

    renderizarProveedores();
  });

  // =========================================================================
  // EXPORTACIÓN CSV Y GESTIÓN DE HISTORIAL
  // =========================================================================

  /**
   * Escapa celdas CSV y protege contra inyección de fórmulas en Excel.
   */
  function escaparCeldaCsv(valor) {
    let texto = String(valor ?? '');
    if (/^[=+\-@\t\r]/.test(texto)) {
      texto = `'${texto}`;
    }
    return `"${texto.replace(/"/g, '""')}"`;
  }

  function exportarAlertasCsv() {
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
      'Asunto'
    ];

    const filas = alertas.map((a) => [
      formatearFechaMX(a.fecha),
      etiquetaTipo(a.tipo),
      a.servicio || '',
      a.remitente || '',
      a.dominioRemitente || '',
      a.proveedorRelacionado || '',
      a.motivo || '',
      a.clabeDetectada || '',
      a.clabeVerificada || '',
      a.rfcDetectado || '',
      a.rfcVerificado || '',
      a.asunto || ''
    ]);

    const contenidoCsv = [
      encabezados.map(escaparCeldaCsv).join(','),
      ...filas.map((fila) => fila.map(escaparCeldaCsv).join(','))
    ].join('\r\n');

    // Prefijo BOM UTF-8 para que Microsoft Excel abra correctamente acentos y Ñ
    const blob = new Blob(['\uFEFF' + contenidoCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    const fechaArchivo = new Date().toISOString().slice(0, 10);
    enlace.href = url;
    enlace.download = `clabe-segura-alertas-${fechaArchivo}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
  }

  btnExportarCsv.addEventListener('click', exportarAlertasCsv);

  btnLimpiarHistorial.addEventListener('click', async () => {
    if (!confirmarLimpiarHistorial) {
      confirmarLimpiarHistorial = true;
      btnLimpiarHistorial.textContent = 'Confirmar borrado de historial';
      setTimeout(() => {
        confirmarLimpiarHistorial = false;
        btnLimpiarHistorial.textContent = 'Limpiar historial';
      }, 4500);
      return;
    }

    confirmarLimpiarHistorial = false;
    btnLimpiarHistorial.textContent = 'Limpiar historial';
    alertas = [];
    await chrome.storage.local.set({ alertas: [] });
    renderizarAlertas();
  });

  buscarProveedor.addEventListener('input', renderizarProveedores);
  filtroTipoAlerta.addEventListener('change', renderizarAlertas);

  // =========================================================================
  // CARGA INICIAL Y PRELLENADO DESDE URL (CUANDO VIENE DE ALERTA AMARILLA)
  // =========================================================================

  function aplicarParametrosUrl() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('dominio') || params.get('clabe')) {
      inputNombre.value = params.get('nombre') || '';
      inputDominio.value = params.get('dominio') || '';
      inputClabe.value = params.get('clabe') || '';
      inputRfc.value = params.get('rfc') || '';
      actualizarHintClabe();
      inputNombre.focus();
    }
  }

  async function cargarTodo() {
    const datos = await chrome.storage.local.get(['proveedores', 'alertas']);
    proveedores = Array.isArray(datos.proveedores) ? datos.proveedores : [];
    alertas = Array.isArray(datos.alertas) ? datos.alertas : [];
    renderizarProveedores();
    renderizarAlertas();
  }

  chrome.storage.onChanged.addListener((cambios, area) => {
    if (area === 'local') {
      if (cambios.proveedores) {
        proveedores = Array.isArray(cambios.proveedores.newValue) ? cambios.proveedores.newValue : [];
        renderizarProveedores();
      }
      if (cambios.alertas) {
        alertas = Array.isArray(cambios.alertas.newValue) ? cambios.alertas.newValue : [];
        renderizarAlertas();
      }
    }
  });

  aplicarParametrosUrl();
  cargarTodo();
})();
