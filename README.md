# Registro de presión arterial

Aplicación web para registrar controles domiciliarios de presión arterial. Funciona sin base de datos externa: los datos quedan guardados en el navegador del dispositivo usado.

## Funciones incluidas

- Carga de mediciones con fecha, hora, sistólica, diastólica, pulso, brazo, posición, momento, contexto, medicación y observaciones.
- Clasificación visual orientativa de la medición.
- Promedios de 7 y 30 días.
- Gráfico de evolución por rango temporal.
- Historial con búsqueda, filtro y paginación.
- Vista móvil en tarjetas para que la tabla sea usable desde el teléfono.
- Edición y eliminación de mediciones.
- Exportación a Excel `.xlsx` con dos hojas: `Mediciones` y `Resumen`.
- Exportación CSV y JSON.
- Importación CSV.
- Impresión de reporte.
- Manifest, íconos y service worker para instalación como PWA cuando se publica por HTTPS.

## Uso rápido en una computadora

1. Descomprimir el archivo ZIP.
2. Abrir `index.html` en el navegador.

Esta modalidad sirve para usarla en la computadora. Para instalarla bien en un teléfono, conviene publicarla en una URL HTTPS.

## Uso desde teléfono móvil

La forma más práctica es publicarla como página web estática. No requiere servidor con base de datos.

### Opción recomendada: GitHub Pages

1. Crear un repositorio privado o público en GitHub.
2. Subir los archivos de esta carpeta: `index.html`, `styles.css`, `app.js`, `manifest.webmanifest`, `sw.js` y la carpeta `icons`.
3. Entrar a `Settings` → `Pages`.
4. En `Build and deployment`, elegir `Deploy from a branch`.
5. Seleccionar la rama principal y la carpeta raíz.
6. Abrir desde el teléfono la URL que genera GitHub Pages.

### Android

1. Abrir la URL HTTPS en Chrome.
2. Si aparece el botón `Instalar app`, tocarlo.
3. Si no aparece, abrir el menú de Chrome y elegir `Agregar a pantalla principal` o `Instalar app`.

### iPhone

1. Abrir la URL HTTPS en Safari.
2. Tocar el botón de compartir.
3. Elegir `Agregar a pantalla de inicio`.

## Exportación a Excel

Desde la app, usar `Exportar Excel`. Se descarga un archivo `.xlsx` con:

- hoja `Mediciones`: todos los registros cargados;
- hoja `Resumen`: total de mediciones, promedios de 7 y 30 días, última medición y conteo por categoría.

En Android el archivo suele quedar en `Descargas`. En iPhone queda en `Archivos` o en la carpeta de descargas configurada para Safari.

## Datos y privacidad

La app no envía datos a servidores externos. Aun si se publica en GitHub Pages, los registros se guardan localmente en el navegador mediante `localStorage`.

Consecuencia práctica: si cargás datos en el teléfono, quedan en ese teléfono/navegador. Si cargás datos en la computadora, quedan en la computadora/navegador. Para pasar datos entre dispositivos, exportá CSV/JSON desde uno e importá el CSV en el otro.

## Aviso de uso

La clasificación incluida es orientativa y no sustituye diagnóstico ni indicación médica. Ante mediciones muy altas, síntomas, mediciones repetidamente elevadas o dudas clínicas, se debe consultar a un profesional de salud.
