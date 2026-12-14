# Declaración de Privacidad — CLABE Segura

**Última actualización:** 14 de diciembre de 2026  
**Alcance:** Extensión para Google Chrome «CLABE Segura» (Manifest V3)

---

## 1. Resumen claro (sin letra chiquita)

**CLABE Segura** protege a pequeños negocios, despachos y freelancers en México contra el fraude por suplantación de proveedores en transferencias SPEI.

Para detectar si un correo trae una CLABE cambiada, un RFC distinto o un dominio parecido al de un proveedor real, **la extensión necesita leer en tiempo real el correo que tienes abierto en pantalla** dentro de Gmail o Outlook Web.

Sin embargo:
- **Todo el análisis ocurre 100% dentro de tu navegador.**
- **Ningún correo, CLABE, RFC, contacto ni alerta se envía jamás a servidores externos.**
- **No existen cuentas de usuario, servidores propios, bases de datos en la nube, rastreadores, anuncios ni integraciones con terceros.**

---

## 2. Qué contenido lee la extensión y para qué

La extensión se ejecuta únicamente cuando abres una pestaña en:
- `https://mail.google.com/*` (Gmail)
- `https://outlook.live.com/*` (Outlook personal)
- `https://outlook.office.com/*` (Outlook / Microsoft 365)

Cuando abres un mensaje en cualquiera de esos sitios, el script local (`content.js`) inspecciona temporalmente en la memoria de tu navegador:
1. **La dirección y el dominio del remitente** del correo abierto.
2. **El texto visible del cuerpo del correo**, únicamente para buscar patrones de **CLABE interbancaria (18 dígitos)** y **RFC mexicano (12 o 13 caracteres)**.
3. **El asunto del correo**, únicamente para registrarlo como referencia local si se dispara una alerta de fraude o remitente no verificado.

**Importante:** El cuerpo completo de tus correos **nunca se guarda, nunca se copia a disco y nunca sale de tu computadora**. Una vez que cierras o cambias de correo, el texto analizado se descarta de la memoria.

---

## 3. Qué datos sí se guardan localmente (`chrome.storage.local`)

Toda la información persistente vive únicamente en el almacenamiento local de tu navegador (`chrome.storage.local`):

1. **Catálogo de proveedores verificados** que tú mismo capturas o confirmas:
   - Nombre o razón social del proveedor.
   - Dominio de correo verificado.
   - RFC del proveedor.
   - CLABE verificada (18 dígitos).
2. **Historial local de alertas** (cuando se detecta una discrepancia, un remitente no verificado con CLABE o cuando confirmas actualizar un proveedor):
   - Fecha y hora del evento.
   - Tipo de alerta y motivo detectado.
   - Remitente, asunto y servicio webmail (Gmail u Outlook Web).
   - CLABE y/o RFC detectados frente a los verificados.
3. **Estado de la extensión** (`extensionActiva`: activa o pausada).

---

## 4. Permisos solicitados y su justificación

- **`storage` (`chrome.storage.local`)**: necesario exclusivamente para guardar en tu propio dispositivo tu lista de proveedores verificados, el historial de alertas exportable a CSV y el estado activo/pausado.
- **Scripts de contenido en `mail.google.com`, `outlook.live.com` y `outlook.office.com`**: necesarios exclusivamente para leer en local el correo abierto y mostrar sobre la página la alerta roja de posible fraude, la insignia verde de proveedor verificado o la alerta amarilla de remitente nuevo.

La extensión **no solicita** permisos de acceso a otras páginas web, historial de navegación, cookies, pestañas ajenas ni solicitudes de red externas.

---

## 5. Transferencia de datos a terceros y Política de Uso Limitado de Chrome Web Store

- **Cero recolección y cero venta de datos:** CLABE Segura no recopila, transmite, vende, alquila ni comparte datos de usuario con el desarrollador ni con terceros.
- **Sin entrenamiento de IA ni perfilado:** el contenido de los correos jamás se utiliza para entrenar modelos, generar perfiles publicitarios ni evaluaciones crediticias.
- **Cumplimiento con la Política de Datos de Usuario de Chrome Web Store:** el uso de la información leída en el navegador se limita estrictamente a la única función visible para el usuario: verificar localmente si el dominio, la CLABE y el RFC de un correo coinciden con los proveedores registrados antes de hacer un pago SPEI.

---

## 6. Control total y eliminación de tus datos

En cualquier momento puedes:
- **Pausar la revisión** con un clic desde el menú emergente (popup) de la extensión.
- **Exportar tu historial de alertas a CSV** directamente en tu computadora desde la página de Opciones.
- **Editar o eliminar proveedores** y **limpiar el historial de alertas** desde la página de Opciones.
- **Desinstalar la extensión** desde `chrome://extensions`, lo cual elimina automáticamente todos los datos guardados en `chrome.storage.local`.

---

## 7. Texto corto listo para la ficha de Chrome Web Store

### Propósito único (Single Purpose Description)
> Verifica localmente en Gmail y Outlook Web que el dominio del remitente, la CLABE interbancaria (18 dígitos) y el RFC de un correo coincidan con el catálogo de proveedores verificados del usuario antes de realizar una transferencia SPEI, alertando sobre cambios de cuenta o suplantación de dominio.

### Justificación de acceso al contenido de correos (Host / Content Script Justification)
> La extensión necesita leer el remitente, asunto y texto visible del correo abierto en `mail.google.com`, `outlook.live.com` y `outlook.office.com` exclusivamente para detectar patrones de CLABE (18 dígitos) y RFC y compararlos localmente contra los proveedores guardados en `chrome.storage.local`. Todo el procesamiento se realiza en el navegador del usuario; ningún dato se transmite a servidores externos ni a terceros.

### Justificación del permiso `storage`
> Se utiliza únicamente para almacenar de manera local en el navegador (`chrome.storage.local`) el catálogo de proveedores verificados por el usuario, la preferencia de activación/pausa y el historial local de alertas exportable a CSV.
