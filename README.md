# DataCanvas

**De hoja de cálculo a dashboard interactivo, en unos pocos clics.**

[Abrir DataCanvas](https://gypyb.github.io/datacanvas/) · [Formatos de datos](docs/DATA_FORMATS.md) · [Contribuir](CONTRIBUTING.md) · [Licencia MIT](LICENSE)

DataCanvas es un estudio de visualización que funciona en el navegador. Importa tu tabla, revisa las columnas, elige cómo agrupar y medir, y prepara una presentación clara sin escribir código ni configurar un servidor.

## Qué puedes hacer

- Importar **XLSX, XLS, ODS, CSV, TSV y JSON** mediante un archivo o arrastrándolo; pegar CSV, celdas copiadas o JSON.
- Elegir la **hoja y la cabecera** del libro, revisar una muestra y detectar columnas numéricas, de texto y de fecha.
- Cambiar **etiquetas y tipos**, agrupar por una columna y calcular sumas, medias o recuentos.
- Seleccionar **área, barras, líneas, barras horizontales o dispersión**, con tooltips y controles interactivos.
- Aplicar un **filtro de valor exacto** y un **rango de fechas**, o filtrar con un clic desde el reparto de registros.
- Elegir cuatro estilos: **Graphite, Studio, Ocean y Terracotta**. También se pueden cambiar desde Configurar en móvil.
- Buscar, ordenar y paginar los datos, consultar indicadores de completitud y usar el modo presentación.
- Descargar un **informe HTML autocontenido** con el tema elegido, gráfico de barras/líneas y tabla con búsqueda, ordenación y paginación.
- Imprimir el dashboard como PDF con el navegador, exportar los registros filtrados a CSV y guardar/abrir proyectos editables `.datacanvas.json`.

Incluye tres ejemplos integrados: negocio, marketing y encuesta. Un conjunto sin columnas numéricas se visualiza mediante recuentos.

## Pruébalo en un minuto

1. Abre la [aplicación](https://gypyb.github.io/datacanvas/) y pulsa **Importar datos**.
2. Selecciona tu archivo. Para Excel, elige hoja y fila de cabecera y pulsa **Crear dashboard**.
3. En **Configurar**, selecciona dimensión, cálculo y métrica. Revisa **Columnas** si la detección necesita un ajuste.
4. Elige un estilo, filtra los datos y pulsa **Exportar**.

Archivos de ejemplo con datos ficticios: [CSV de negocio](public/examples/negocio.csv), [JSON anidado](public/examples/marketing.json) y [Excel con dos hojas](public/examples/ejemplo.xlsx).

## Desarrollo local

Requiere **Node.js 22.12 o posterior** y npm. No utiliza claves API ni variables de entorno.

```bash
git clone https://github.com/gypyb/datacanvas.git
cd datacanvas
npm ci
npm run dev
```

Abre la dirección que indique Vite, normalmente `http://127.0.0.1:5173`.

```bash
npm test          # Pruebas de importación, cálculos, proyectos y exportación
npm run build    # TypeScript y compilación de producción
npm run preview  # Sirve dist para una comprobación local
```

El proyecto utiliza React, TypeScript, Vite, Recharts, Papa Parse y SheetJS CE. SheetJS se instala desde su [CDN oficial](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/) y se carga bajo demanda al importar Excel.

## Privacidad y límites

Los datos se procesan en el navegador. La aplicación no tiene backend de datos, cuentas, analítica ni envío de los archivos a un servidor. El alojamiento recibe las peticiones normales de la web; las fuentes de la interfaz se solicitan a Google Fonts. Los informes HTML exportados no requieren conexiones externas.

La copia en `localStorage` es **opcional y explícita**. Cada guardado sustituye la copia anterior del mismo navegador. Los proyectos descargados incluyen **todo el conjunto de datos**; el informe HTML y el CSV contienen **los registros filtrados**. Revisa esos archivos antes de compartirlos.

Esta beta admite hasta **15 MB**, **50.000 filas de datos** y **200 columnas**. Visualiza una hoja de un archivo cada vez, hasta 50 grupos en el gráfico principal y hasta 1.500 filas en dispersión. Los indicadores y la tabla usan todas las filas filtradas. La impresión PDF muestra la página actual de la tabla; el HTML incluye todas las filas filtradas.

No interpreta imágenes, tablas escaneadas, macros, hojas cifradas ni fórmulas sin un resultado guardado. Tampoco une hojas o archivos, calcula fórmulas, ni deduce el significado empresarial de una columna. La detección es conservadora; **revisa los tipos, las unidades y el cálculo antes de presentar**. Consulta los [criterios de números, fechas y JSON](docs/DATA_FORMATS.md).

## Publicación

GitHub Actions ejecuta las pruebas y la compilación en cada PR. El workflow de Pages publica la rama `main` después de pasar sus propias comprobaciones. Para un fork, activa **Settings → Pages → Source → GitHub Actions**. La compilación usa rutas relativas y `dist/` se puede alojar en cualquier servidor estático.

La publicación automática se describe en la [arquitectura](docs/ARCHITECTURE.md). Las comprobaciones de esta versión están en [VERIFICATION.md](docs/VERIFICATION.md).

## Próximos pasos

- Mover el análisis de archivos a un Web Worker para mantener la interfaz fluida con archivos grandes.
- Añadir varias visualizaciones configurables en un mismo lienzo y plantillas de composición.
- Incorporar filtros combinados, selección de separadores decimales y formatos de moneda/unidad.
- Mejorar la accesibilidad de gráficos y la exportación vectorial.

Las contribuciones son bienvenidas. El proyecto se distribuye bajo [MIT](LICENSE); las dependencias conservan sus propias licencias.
