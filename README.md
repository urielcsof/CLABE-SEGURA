# CLABE Segura

Extensión de Chrome que protege los pagos a proveedores contra el fraude por cambio de CLABE.

## El problema

Pequeños negocios y freelancers pagan a proveedores por transferencia SPEI. Un correo suplantado, casi idéntico al del proveedor real, pide depositar a una CLABE distinta: quien paga pierde el dinero y sigue debiendo la factura verdadera. Gmail y Outlook filtran spam, pero no detectan el cambio de cuenta en un cobro suplantado.

## Qué hace

- Registras a tus proveedores verificados: nombre, dominio de correo, RFC y CLABE.
- Al abrir un correo de cobro en Gmail u Outlook web, la extensión extrae el remitente, su dominio, las CLABE y los RFC del mensaje.
- Contrasta esos datos contra tu registro verificado:
  - **Alerta roja** si la CLABE o el RFC no coinciden, o si el dominio es parecido pero no idéntico al verificado. Muestra lado a lado el dato del correo contra el dato verificado y exige confirmar por un canal distinto antes de pagar.
  - **Insignia verde** si dominio y CLABE coinciden con el proveedor verificado.
  - **Alerta amarilla** si el remitente no está registrado, con opción de registrarlo.
- Guarda el historial de alertas en local y permite exportarlo en CSV.
- Todo el procesamiento y los datos viven en tu computadora (`chrome.storage.local`). Sin servidores externos ni cuentas.

## Instalación (modo desarrollador)

1. Descarga o clona este repositorio.
2. En Chrome abre `chrome://extensions` y activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y selecciona la carpeta `extension` de este repositorio.
4. Abre las opciones de la extensión y registra a tus proveedores verificados.

## Autor

Uriel Chávez — [github.com/urielcsof](https://github.com/urielcsof) · [urielcsof.github.io](https://urielcsof.github.io)

## Aviso de responsabilidad (disclaimer)

Este software se entrega «tal cual», como herramienta de apoyo para reducir el riesgo de fraude por cambio de CLABE. **Ninguna herramienta garantiza el 100 % de la seguridad de la información ni de las operaciones de pago.**

El autor no se hace responsable por el uso que se le dé a este software, ni por fallas, errores, omisiones o resultados derivados de su uso, incluyendo pérdidas económicas por pagos realizados a cuentas incorrectas o fraudulentas. La verificación final de cada pago —confirmar por un canal distinto cualquier cambio de cuenta, dominio o datos de cobro— es responsabilidad exclusiva de quien autoriza y realiza el pago.

Al usar este software aceptas estas condiciones. Consulta el archivo [LICENSE](LICENSE) para los términos completos de la licencia.
