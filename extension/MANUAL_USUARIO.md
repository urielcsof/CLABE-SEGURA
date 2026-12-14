# Manual de Usuario — CLABE Segura

**CLABE Segura** es una extensión gratuita y 100% local para Google Chrome que te avisa **antes de hacer una transferencia SPEI** si el correo de un proveedor trae una CLABE cambiada, un RFC distinto o viene de un dominio suplantado.

---

## 1. Instalación en Google Chrome (una sola vez)

1. Haz clic en **Descargar ZIP** y descomprime la carpeta en un lugar fijo de tu computadora (por ejemplo: `Documentos/clabe-segura`). **No borres esa carpeta después.**
2. Abre Google Chrome y escribe en la barra de direcciones: `chrome://extensions`
3. Activa el interruptor **Modo de desarrollador** (arriba a la derecha).
4. Haz clic en **Cargar extensión sin empaquetar** y selecciona la carpeta `clabe-segura` que descomprimiste.
5. Haz clic en el ícono de rompecabezas de Chrome (arriba a la derecha) y presiona la tachuela para **fijar el escudo de CLABE Segura** en tu barra.

---

## 2. Primer paso obligatorio: registra tus proveedores de confianza

La extensión funciona comparando los correos que recibes contra tu lista verificada. Por eso, lo primero es dar de alta a los proveedores a los que les pagas por SPEI:

1. Haz clic en el ícono de **CLABE Segura** en la barra de Chrome.
2. Presiona **Administrar proveedores y opciones**.
3. En el formulario de la izquierda llena los 4 campos usando datos que ya confirmaste por teléfono, contrato o carátula bancaria:
   - **Nombre o razón social:** ej. `Aceros del Bajío S.A. de C.V.`
   - **Dominio de correo verificado:** solo lo que va después de la `@`, ej. `acerosdelbajio.com.mx`
   - **RFC:** 12 caracteres (empresa) o 13 caracteres (persona física).
   - **CLABE verificada:** los 18 dígitos exactos (la extensión valida automáticamente el dígito verificador de Banxico).
4. Haz clic en **Guardar proveedor**.

Puedes **Editar** o **Eliminar** cualquier proveedor en cualquier momento desde esa misma tabla.

---

## 3. Uso diario en Gmail y Outlook Web

No tienes que presionar nada ni copiar/pegar nada. Cada vez que abras un correo en **Gmail** (`mail.google.com`) o **Outlook Web** (`outlook.live.com` / `outlook.office.com`), **CLABE Segura** revisa automáticamente el remitente y el cuerpo del mensaje y te muestra uno de estos tres avisos:

### A) Insignia VERDE — Todo bien
> **«Proveedor verificado: CLABE y dominio coinciden»**
- Significa que el correo viene del dominio exacto de un proveedor registrado y la CLABE (y RFC, si aparece) coinciden con tu registro.
- Puedes proceder con tu pago SPEI con tranquilidad.

### B) Alerta ROJA FIJA — ¡ALTO! Posible fraude
> **«ALTO: esta CLABE no coincide con la verificada de [proveedor]. No pagues hasta confirmar por un canal distinto...»**
- Aparece fija arriba del correo en tres casos peligrosos:
  1. **CLABE cambiada:** el correo pide depositar a otra CLABE diferente a la verificada.
  2. **Dominio parecido / falso:** el remitente usa un dominio casi idéntico (por ejemplo `acerosde1bajio.com.mx` con un `1` en vez de `l`, o letras cirílicas).
  3. **RFC distinto:** el correo trae un RFC diferente al del proveedor registrado.
- Verás **lado a lado** los datos del correo contra los datos verificados (con los dígitos cambiados marcados en rojo).
- **Qué hacer:**
  1. **NO pagues ni respondas a ese correo para preguntar** (si es un atacante, él mismo te contestará que sí es válido).
  2. Llama o manda WhatsApp al **número que ya conocías de antes** de tu proveedor.
  3. Si era fraude o vas a esperar, presiona **«Entendido, no pagaré»**.
  4. Si tu proveedor te confirmó por llamada/WhatsApp que realmente cambió de cuenta, presiona **«Es legítimo, actualizar registro»**, marca la casilla de confirmación obligatoria y guarda el cambio.

### C) Alerta AMARILLA — Remitente no verificado
> **«Remitente no verificado»**
- Aparece cuando llega un correo con una CLABE de 18 dígitos de alguien que todavía no está en tu catálogo.
- Confirma primero sus datos por un canal alterno. Si es un proveedor nuevo legítimo, haz clic en **«Registrar como proveedor verificado»**, revisa los campos prellenados y guárdalo ahí mismo.

---

## 4. Cómo usar el menú rápido (Popup)

Al hacer clic en el ícono de **CLABE Segura** en tu navegador verás:
- **Botón Activa / Pausada:** permite pausar temporalmente la revisión si alguna vez lo necesitas.
- **Contadores:** cuántos proveedores verificados tienes y cuántas alertas se han detectado.
- **Alertas recientes:** las últimas 6 detecciones con fecha, remitente y motivo.
- **Administrar proveedores y opciones:** abre la página completa de configuración.

---

## 5. Exportar historial de alertas a Excel (CSV)

1. Abre **Administrar proveedores y opciones**.
2. En la parte superior derecha haz clic en **Exportar alertas en CSV**.
3. Se descargará un archivo `clabe-segura-alertas-AAAA-MM-DD.csv` listo para abrir en Microsoft Excel o Google Sheets con acentos y ñ correctos.

---

## 6. Respaldo y privacidad

- Toda tu información vive **solo en tu navegador** (`chrome.storage.local`).
- Si borras el perfil de Chrome o desinstalas la extensión, tus proveedores registrados también se eliminan; guarda una copia de tu lista o tu CSV si cambias de computadora.
