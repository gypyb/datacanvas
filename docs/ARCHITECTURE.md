# Arquitectura

Aplicación estática, sin backend de datos ni autenticación. El flujo principal es archivo o texto → parser → normalización y perfilado → configuración → filtros y agregación → gráficos y tabla → exportación.

| Archivo             | Responsabilidad                                                                 |
| ------------------- | ------------------------------------------------------------------------------- |
| `src/App.tsx`       | Interfaz, diálogos accesibles, configuración, importación guiada y presentación |
| `src/lib/data.ts`   | Lectura, límites, tipos, agregaciones, filtros y restauración validada          |
| `src/lib/demo.ts`   | Tres conjuntos ficticios deterministas                                          |
| `src/lib/export.ts` | Descargas, proyecto versionado, CSV e informe HTML independiente                |
| `src/styles.css`    | Variables de cuatro temas, composición adaptable e impresión                    |
| `src/lib/*.test.ts` | Regresiones del tratamiento de datos y de la exportación                        |

`Dataset` conserva las celdas originales normalizadas y un esquema editable de columnas. La configuración referencia claves estables; las etiquetas son de presentación. El perfilado recorre todas las filas no vacías en lugar de decidir solo por una muestra.

Los filtros producen una lista de filas compartida por indicadores, gráficos y tabla. La suma y la media omiten valores inválidos. El límite de grupos se aplica después de agregar y ordenar, únicamente en el gráfico principal. La tabla pagina su resultado de búsqueda. La dispersión utiliza pares numéricos de los primeros 1.500 registros filtrados.

El proyecto portable utiliza la marca `datacanvas-v1`. La restauración vuelve a validar filas, columnas y opciones. La copia local utiliza una única clave de localStorage y solo se escribe por una acción explícita. Los archivos no se persisten automáticamente al abrirlos.

Los textos importados se renderizan mediante React o `textContent` en el informe. El JSON embebido en HTML neutraliza `<` y los separadores Unicode; los textos de cabecera se escapan. Los campos de prototipo peligrosos se omiten durante el aplanado. La exportación CSV utiliza la protección `escapeFormulae` de Papa Parse.

SheetJS se importa dinámicamente al leer un libro. Vite separa React y Recharts del código de la aplicación. La primera importación de Excel necesita descargar ese módulo de la propia web. El parser se ejecuta en el hilo principal; los límites de tamaño y filas reducen el trabajo, pero no garantizan una duración máxima frente a archivos especialmente complejos.

GitHub Actions tiene un workflow CI para PR y `main`, y otro para publicar GitHub Pages. El segundo prueba, compila, sube `dist/` y despliega con los permisos mínimos de Pages/OIDC en su job de despliegue. No se necesitan secretos ni servicios de pago.
