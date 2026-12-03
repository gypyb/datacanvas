# Verificación de la beta 0.1.0

Comprobaciones realizadas el 3 de diciembre de 2026.

## Pruebas automáticas

`npm test`: **40 pruebas correctas**, distribuidas entre tratamiento de datos y exportación.

Se cubren CSV con punto y coma, tabulaciones, BOM y saltos de línea entrecomillados; cabeceras repetidas o desplazadas; JSON anidado y columnas irregulares; archivos XLSX reales con varias hojas, fechas y filas vacías; números europeos y anglosajones; fechas inválidas; sumas, medias y recuentos; filtros combinados; límites; proyectos portables y opciones malformadas.

Las pruebas del informe verifican que solo contiene los registros filtrados, normaliza números/fechas para ordenar, conserva el tema sin alterar los datos, neutraliza etiquetas y cierres de script introducidos por las celdas y no referencia recursos externos.

`npm run build`: TypeScript y compilación Vite correctos. Vite avisa del tamaño del módulo de gráficos (aproximadamente 520 kB antes de gzip, 147 kB comprimido). SheetJS queda en un módulo separado que se carga al importar libros.

`npm audit --omit=dev`: **0 vulnerabilidades conocidas** en las dependencias de producción según el registro consultado en esa fecha. Este resultado no sustituye una auditoría de seguridad.

## Flujo probado en el navegador

| Flujo                                  | Evidencia                                                                                                                        |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Pegar CSV europeo y crear dashboard    | Tres filas con 1250,50, 750,25 y 500,00 suman 2500,75                                                                            |
| Agrupar por canal y calcular media     | Web produce 875,25; la media global es 833,58                                                                                    |
| Filtrar desde el reparto de registros  | Web reduce la tabla y los indicadores a 2 registros                                                                              |
| Editar etiquetas y estilo              | Importe pasa a Facturación y el tema cambia a Ocean                                                                              |
| Exportar un HTML y abrirlo             | Barras/líneas funcionan y buscar Web muestra las dos filas correspondientes                                                      |
| Importar el XLSX de ejemplo            | Se elige Marketing entre dos hojas; 6 registros, 3 fechas y 16.400 visitas                                                       |
| Aplicar rango de fechas inclusivo      | Febrero produce 2 registros y 5.600 visitas                                                                                      |
| Cambiar estilo en pantalla estrecha    | Configurar permite seleccionar Studio; la página tiene 375 px de ancho útil y 375 px de contenido, sin desbordamiento horizontal |
| Descargar y volver a abrir un proyecto | Recupera los 6 registros, las 16.400 visitas y el tema Graphite guardado                                                         |
| Consola de la compilación probada      | Sin errores ni avisos durante el flujo final                                                                                     |

## Alcance pendiente

No se han probado todos los generadores de XLS/ODS, libros cifrados o estructuras de Excel posibles. La beta no interpreta hojas arbitrarias sin una tabla de registros. La impresión PDF depende del navegador y no se ha comprobado en todos los motores. El parser trabaja en el hilo principal y puede tardar con archivos complejos dentro de los límites. Los siguientes trabajos se recogen en el README.
