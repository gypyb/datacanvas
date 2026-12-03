import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  aggregate,
  dateValue,
  defaultConfig,
  filterRows,
  fromMatrix,
  fromRecords,
  MAX_BYTES,
  metricValue,
  numberValue,
  parseCSV,
  parseJSON,
  readSource,
  restoreProject,
} from "./data";

describe("Importación y perfilado", () => {
  it("conserva filas vacías del Excel para elegir la cabecera real", async () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([[], ["Informe"], [], ["Grupo", "Valor"], ["A", 25]]),
      "Datos",
    );
    const source = await readSource(
      new File([XLSX.write(wb, { type: "array", bookType: "xlsx" })], "cabeceras.xlsx"),
    );
    if (source.type !== "matrix") throw new Error("Expected workbook");
    expect(source.sheets[0].matrix[3]).toEqual(["Grupo", "Valor"]);
    expect(fromMatrix(source.sheets[0].matrix, "x", 3).rows[0]).toEqual({
      Grupo: "A",
      Valor: 25,
    });
  });
  it("detecta CSV con separador punto y coma, comillas y decimales europeos", () => {
    const ds = fromMatrix(
      parseCSV(
        '\uFEFFFecha;Producto;Importe\n01/12/2026;"A; B";"1.250,50"\n02/12/2026;C;"250,25"',
      ),
      "ventas.csv",
    );
    expect(ds.columns.map((c) => c.kind)).toEqual(["date", "text", "number"]);
    expect(ds.rows[0].Producto).toBe("A; B");
    expect(metricValue(ds.rows, { ...defaultConfig(ds), metric: "Importe" })).toBe(
      1500.75,
    );
  });
  it("lee saltos de línea dentro de una celda entrecomillada", () => {
    expect(
      fromMatrix(parseCSV('Nombre,Notas\nAna,"primera\nsegunda"'), "x").rows[0].Notas,
    ).toBe("primera\nsegunda");
  });
  it("rechaza comillas sin cerrar", () =>
    expect(() => parseCSV('a,b\n1,"sin cierre')).toThrow("comillas"));
  it("lee celdas copiadas con tabulaciones", () =>
    expect(fromMatrix(parseCSV("Nombre\tValor\nA\t10"), "x").rows[0].Valor).toBe("10"));
  it("permite elegir una cabecera y evita colisiones en nombres repetidos", () => {
    const ds = fromMatrix(
      [["Informe"], ["Nombre", "Nombre", "", "Nombre (2)"], ["A", "B", 2, "C"]],
      "x",
      1,
    );
    expect(ds.columns.map((c) => c.key)).toEqual([
      "Nombre",
      "Nombre (2)",
      "Columna 3",
      "Nombre (2) (2)",
    ]);
    expect(ds.rows).toHaveLength(1);
  });
  it("respeta columnas más largas que la cabecera", () =>
    expect(fromMatrix([["A"], [1, 2]], "x").columns).toHaveLength(2));
  it("normaliza JSON anidado y une columnas irregulares sin perder ceros ni booleanos", () => {
    const ds = parseJSON(
      '{"data":[{"persona":{"nombre":"Ana"},"valor":0,"activo":false},{"otro":3}]}',
      "x",
    );
    expect(ds.rows[0]).toEqual({
      "persona.nombre": "Ana",
      valor: 0,
      activo: false,
      otro: null,
    });
    expect(ds.rows[1]["persona.nombre"]).toBeNull();
  });
  it("admite JSON en forma de matriz", () =>
    expect(parseJSON('[["a","b"],[1,2]]', "x").rows[0]).toEqual({
      a: 1,
      b: 2,
    }));
  it("rechaza objetos ambiguos, listas escalares y JSON inválido", () => {
    expect(() => parseJSON('{"a":[],"b":[]}', "x")).toThrow("única");
    expect(() => parseJSON("[1,2]", "x")).toThrow("objeto");
    expect(() => parseJSON("{oops}", "x")).toThrow("JSON no válido");
  });
  it("omite claves peligrosas sin alterar el prototipo", () => {
    const ds = parseJSON(
      '[{"__proto__":{"polluted":true},"constructor":1,"safe":2}]',
      "x",
    );
    expect(ds.columns.map((c) => c.key)).toEqual(["safe"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
  it("rechaza datos vacíos y límites excedidos sin truncamiento silencioso", () => {
    expect(() => fromRecords([], "x")).toThrow("No hay filas");
    expect(() => fromMatrix([["a"]], "x")).toThrow("No hay filas");
    expect(() =>
      fromRecords(
        Array.from({ length: 50001 }, () => ({ a: 1 })),
        "x",
      ),
    ).toThrow("50.000");
    expect(() =>
      fromRecords(
        [Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`c${i}`, i]))],
        "x",
      ),
    ).toThrow("200");
  });
  it("lee un XLSX real con dos hojas y fechas tipadas", async () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Nombre", "Fecha", "Importe"],
        ["Ana", new Date("2026-12-03T00:00:00Z"), 35],
      ]),
      "Ventas",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Grupo", "Total"],
        ["A", 12],
      ]),
      "Resumen",
    );
    const file = new File(
      [XLSX.write(wb, { type: "array", bookType: "xlsx" })],
      "test.xlsx",
    );
    const source = await readSource(file);
    expect(source.type).toBe("matrix");
    if (source.type !== "matrix") throw new Error("Expected workbook");
    expect(source.sheets.map((s) => s.name)).toEqual(["Ventas", "Resumen"]);
    const ds = fromMatrix(source.sheets[0].matrix, "x");
    expect(ds.rows[0].Fecha).toBe("2026-12-03");
    expect(ds.columns.find((c) => c.key === "Importe")?.kind).toBe("number");
  });
  it("rechaza archivos grandes y formatos no admitidos", async () => {
    await expect(readSource(new File(["x"], "image.png"))).rejects.toThrow("Formato");
    await expect(
      readSource(new File([new Uint8Array(MAX_BYTES + 1)], "x.csv")),
    ).rejects.toThrow("15 MB");
  });
});

describe("Tipos y cálculos", () => {
  it.each([
    ["1.234,56", 1234.56],
    ["1,234.56", 1234.56],
    ["1 234,5 €", 1234.5],
    ["(25,5)", -25.5],
    ["12%", 12],
    ["0", 0],
    ["1,234", 1.234],
    ["1,234,567", 1234567],
  ])("interpreta %s", (input, value) => expect(numberValue(input)).toBe(value));
  it.each(["abc", "", "1,2,3", "2-3", "Infinity"])(
    "no inventa un número para %s",
    (input) => expect(numberValue(input)).toBeNull(),
  );
  it("valida fechas e interpreta día/mes/año de manera explícita", () => {
    expect(dateValue("03/12/2026")).toBe("2026-12-03");
    expect(dateValue("2024-02-29")).toBe("2024-02-29");
    expect(dateValue("2026-02-29")).toBeNull();
    expect(dateValue("12/31/2026")).toBeNull();
    expect(dateValue(12345)).toBeNull();
  });
  const ds = fromRecords(
    [
      { Grupo: "A", Valor: 10, Fecha: "2026-01-01" },
      { Grupo: "A", Valor: 30, Fecha: "2026-02-01" },
      { Grupo: "B", Valor: null, Fecha: "2026-03-01" },
      { Grupo: "B", Valor: -5, Fecha: null },
    ],
    "x",
  );
  const config = { ...defaultConfig(ds), dimension: "Grupo", metric: "Valor" };
  it("calcula suma, media y recuento excluyendo vacíos de la media", () => {
    expect(aggregate(ds.rows, config).map((g) => g.value)).toEqual([40, -5]);
    expect(
      aggregate(ds.rows, { ...config, aggregation: "average" }).map((g) => g.value),
    ).toEqual([20, -5]);
    expect(
      aggregate(ds.rows, { ...config, aggregation: "count" }).map((g) => g.value),
    ).toEqual([2, 2]);
    expect(metricValue(ds.rows, { ...config, aggregation: "average" })).toBeCloseTo(
      35 / 3,
    );
  });
  it("combina filtro de categoría y rango inclusivo de fechas", () => {
    expect(
      filterRows(ds, {
        ...config,
        filterColumn: "Grupo",
        filterValue: "A",
        dateColumn: "Fecha",
        from: "2026-02-01",
        to: "2026-02-01",
      }),
    ).toEqual([ds.rows[1]]);
  });
  it("ordena sin truncar los cálculos completos", () => {
    expect(
      aggregate(ds.rows, { ...config, sort: "asc", limit: 3 }).map((g) => g.value),
    ).toEqual([-5, 40]);
    expect(metricValue([], config)).toBe(0);
  });
  it("permite conjuntos sin métricas numéricas mediante recuentos", () => {
    const text = fromRecords(
      [{ Respuesta: "Sí" }, { Respuesta: "No" }, { Respuesta: "Sí" }],
      "x",
    );
    expect(defaultConfig(text).aggregation).toBe("count");
    expect(aggregate(text.rows, defaultConfig(text))[0].value).toBe(2);
  });
});

describe("Proyectos portables", () => {
  it("restaura los datos originales, etiquetas y configuración", () => {
    const dataset = fromRecords([{ Grupo: "A", Valor: 20 }], "Mi archivo");
    dataset.columns[1].label = "Ingresos";
    const config = {
      ...defaultConfig(dataset),
      theme: "ocean",
      title: "Mi informe",
    };
    const p = restoreProject(
      JSON.stringify({ format: "datacanvas-v1", dataset, config }),
    );
    expect(p.dataset.columns[1].label).toBe("Ingresos");
    expect(p.config.theme).toBe("ocean");
    expect(p.config.title).toBe("Mi informe");
  });
  it("sanea opciones desconocidas y referencias a columnas inexistentes", () => {
    const dataset = fromRecords([{ A: "texto" }], "x");
    const p = restoreProject(
      JSON.stringify({
        format: "datacanvas-v1",
        dataset,
        config: {
          theme: "invalid",
          dimension: "missing",
          metric: "missing",
          aggregation: "sum",
          limit: -10,
          chart: "unknown",
        },
      }),
    );
    expect(p.config.theme).toBe("graphite");
    expect(p.config.dimension).toBe("A");
    expect(p.config.aggregation).toBe("count");
    expect(p.config.limit).toBe(12);
  });
  it("rechaza proyectos malformados", () => {
    expect(() => restoreProject("{}")).toThrow("compatible");
    expect(() => restoreProject("{")).toThrow("JSON");
  });
});
