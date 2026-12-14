/**
 * CLABE Segura — popup.js
 *
 * Muestra el estado de la extensión, el conteo de proveedores verificados,
 * las alertas recientes almacenadas en chrome.storage.local y el acceso a Opciones.
 */

(() => {
  'use strict';

  const textoEstado = document.getElementById('texto-estado');
  const btnToggle = document.getElementById('btn-toggle-estado');
  const contadorProveedores = document.getElementById('contador-proveedores');
  const contadorAlertas = document.getElementById('contador-alertas');
  const listaAlertas = document.getElementById('lista-alertas');
  const btnOpciones = document.getElementById('btn-opciones');

  let estadoActual = true;

  /**
   * Formatea una fecha ISO a formato legible en español mexicano.
   */
  function formatearFechaMX(iso) {
    try {
      return new Intl.DateTimeFormat('es-MX', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso));
    } catch {
      return iso || '';
    }
  }

  /**
   * Devuelve la etiqueta textual para el tipo de alerta.
   */
  function etiquetaTipo(tipo) {
    if (tipo === 'fraude') return 'Posible fraude SPEI';
    if (tipo === 'no_verificado') return 'Remitente no verificado';
    if (tipo === 'actualizacion') return 'Registro actualizado';
    return 'Aviso';
  }

  /**
   * Crea de forma segura (sin innerHTML) un elemento de alerta reciente.
   */
  function crearItemAlerta(alerta) {
    const item = document.createElement('div');
    item.className = 'alert-item';

    const top = document.createElement('div');
    top.className = 'alert-top';

    const tipo = document.createElement('span');
    tipo.className = `alert-tipo tipo-${alerta.tipo || 'fraude'}`;
    tipo.textContent = etiquetaTipo(alerta.tipo);

    const fecha = document.createElement('span');
    fecha.className = 'alert-fecha';
    fecha.textContent = formatearFechaMX(alerta.fecha);

    top.appendChild(tipo);
    top.appendChild(fecha);

    const remitente = document.createElement('div');
    remitente.className = 'alert-remitente';
    remitente.textContent = alerta.remitente || 'Remitente desconocido';

    const motivo = document.createElement('div');
    motivo.className = 'alert-motivo';
    motivo.textContent = alerta.motivo || '';

    item.appendChild(top);
    item.appendChild(remitente);
    item.appendChild(motivo);
    return item;
  }

  /**
   * Actualiza la vista del interruptor Activa / Pausada.
   */
  function pintarEstado(activa) {
    estadoActual = Boolean(activa);
    btnToggle.textContent = estadoActual ? 'Activa' : 'Pausada';
    btnToggle.classList.toggle('activa', estadoActual);
    btnToggle.classList.toggle('pausada', !estadoActual);
    textoEstado.textContent = estadoActual
      ? 'Protección SPEI activa'
      : 'Protección pausada temporalmente';
  }

  /**
   * Lee chrome.storage.local y renderiza métricas e historial reciente.
   */
  async function cargarDatos() {
    const datos = await chrome.storage.local.get([
      'proveedores',
      'alertas',
      'extensionActiva'
    ]);

    const proveedores = Array.isArray(datos.proveedores) ? datos.proveedores : [];
    const alertas = Array.isArray(datos.alertas) ? datos.alertas : [];
    const activa = typeof datos.extensionActiva === 'boolean' ? datos.extensionActiva : true;

    pintarEstado(activa);
    contadorProveedores.textContent = String(proveedores.length);
    contadorAlertas.textContent = String(alertas.length);

    listaAlertas.innerHTML = '';
    if (alertas.length === 0) {
      const vacio = document.createElement('div');
      vacio.className = 'empty';
      vacio.textContent =
        proveedores.length === 0
          ? 'Aún no hay alertas. Registra tus proveedores verificados en Opciones para comenzar.'
          : 'Sin alertas recientes. Tus correos revisados hasta ahora no muestran irregularidades.';
      listaAlertas.appendChild(vacio);
      return;
    }

    alertas.slice(0, 6).forEach((alerta) => {
      listaAlertas.appendChild(crearItemAlerta(alerta));
    });
  }

  btnToggle.addEventListener('click', async () => {
    const nuevoEstado = !estadoActual;
    await chrome.storage.local.set({ extensionActiva: nuevoEstado });
    pintarEstado(nuevoEstado);
  });

  btnOpciones.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // Limpiar badge rojo cuando el usuario abre el popup para revisar alertas
  chrome.runtime.sendMessage({ accion: 'LIMPIAR_BADGE' });

  cargarDatos();
})();
