# Formatos de datos

## Tablas y hojas de cálculo

Una tabla contiene una fila de cabeceras seguida de registros. El importador admite columnas vacías o repetidas y les asigna nombres únicos. Las filas completamente vacías se omiten de los datos finales. En Excel se conservan las filas vacías en la vista previa para que la selección de cabecera respete su posición; se puede elegir entre las primeras 20 filas.

XLSX, XLS y ODS: se elige una hoja. Las fórmulas no se ejecutan; se leen sus resultados guardados, si existen. Las fechas almacenadas como fechas de Excel se normalizan a ISO. Los números con formato de moneda se leen como valores numéricos, sin deducir la unidad.

CSV/TSV: Papa Parse detecta delimitadores, admite campos entrecomillados y saltos de línea dentro de celdas. Se admite BOM UTF-8. Los archivos deben estar codificados en UTF-8. Los TXT se interpretan como tablas delimitadas, no como texto libre.

## JSON

Se admiten tres estructuras:

```json
[
  { "Categoría": "A", "Importe": 1250 },
  { "Categoría": "B", "Importe": 750 }
]
```

```json
{ "datos": [{ "cliente": { "región": "Norte" }, "importe": 1250 }] }
```

```json
[
  ["Categoría", "Importe"],
  ["A", 1250],
  ["B", 750]
]
```

En un objeto envoltorio debe haber una única propiedad cuyo valor sea una lista. Los campos anidados se aplanan con puntos (`cliente.región`). Las listas dentro de una celda se conservan como texto JSON. Se unen las columnas de todas las filas y los campos ausentes se convierten en vacíos. La profundidad máxima es 12. No se admiten listas de escalares. Evita mezclar una clave `a.b` con un objeto `a: { b: ... }`, porque representan la misma columna aplanada.

## Números

Se detecta como número una columna si todos sus valores no vacíos se pueden convertir. Una columna mixta se conserva como texto; puede forzarse a número en Configurar → Columnas. Los valores que no puedan convertirse se excluyen de sumas y medias, sin contarlos como cero. El recuento siempre cuenta registros.

| Entrada de texto |   Valor |
| ---------------- | ------: |
| `1.234,56`       | 1234.56 |
| `1,234.56`       | 1234.56 |
| `1 234,5 €`      |  1234.5 |
| `(25,5)`         |   -25.5 |
| `12%`            |      12 |
| `1,234`          |   1.234 |
| `1.234`          |   1.234 |
| `1,234,567`      | 1234567 |

Una única coma o punto se interpreta como separador decimal. Los signos de moneda se eliminan para el cálculo, sin conversión monetaria. El porcentaje conserva su escala; no se divide entre 100. Las cadenas con ceros iniciales pueden detectarse como números: cambia a texto si representan identificadores. No se realiza conversión de unidades.

## Fechas

Se admiten `AAAA-MM-DD`, fechas ISO con hora (se usa el día escrito en la cadena), `DD/MM/AAAA` y `DD-MM-AAAA`. Las fechas imposibles se rechazan. El orden mes/día/año no se infiere. El rango de fechas es inclusivo; las filas sin fecha válida quedan fuera cuando hay un rango activo. El orden original de los grupos se conserva salvo que se elija ordenar por valor.

## Qué incluye cada salida

| Salida                                    | Contenido                                                                                                                                                        |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Proyecto `.datacanvas.json` o copia local | Todas las filas, etiquetas, tipos y configuración; se puede editar de nuevo                                                                                      |
| Informe HTML                              | Filas filtradas, tema elegido, indicadores, hasta el límite de grupos, gráfico de barras/líneas y tabla interactiva; números y fechas se normalizan para ordenar |
| CSV                                       | Filas filtradas con las etiquetas actuales; protección de celdas que parecen fórmulas                                                                            |
| PDF desde el navegador                    | Vista imprimible del dashboard, incluida la página actual de la tabla                                                                                            |

El gráfico circular representa **recuentos de registros**, también cuando la métrica principal es una suma o una media. Las categorías adicionales al quinto grupo se reúnen como “Otros”; ese agregado no se puede usar como filtro exacto.
