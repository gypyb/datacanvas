import Papa from "papaparse";

export type Cell = string | number | boolean | null;
export type Row = Record<string, Cell>;
export type Kind = "text" | "number" | "date";
export type Column = { key: string; label: string; kind: Kind };
export type Dataset = { name: string; columns: Column[]; rows: Row[] };
export type Theme = "graphite" | "paper" | "ocean" | "sunset";
export type ChartKind = "area" | "bar" | "line" | "horizontal" | "scatter";
export type Config = {
  title: string;
  subtitle: string;
  dimension: string;
  metric: string;
  secondMetric: string;
  aggregation: "sum" | "average" | "count";
  chart: ChartKind;
  theme: Theme;
  sort: "source" | "asc" | "desc";
  limit: number;
  filterColumn: string;
  filterValue: string;
  dateColumn: string;
  from: string;
  to: string;
};
export type Group = { name: string; value: number; count: number };
export const MAX_BYTES = 15 * 1024 * 1024;
export const MAX_ROWS = 50000;
export const MAX_COLUMNS = 200;

export function numberValue(value: Cell | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || !value.trim()) return null;
  let s = value.trim().replace(/[€$£%\s\u00a0]/g, "");
  if (/^\(.*\)$/.test(s)) s = "-" + s.slice(1, -1);
  if (!/^[+-]?[\d.,]+$/.test(s)) return null;
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma >= 0 && dot >= 0)
    s =
      comma > dot
        ? s.replace(/\./g, "").replace(",", ".")
        : s.replace(/,/g, "");
  else if (comma >= 0)
    s = /^[-+]?\d{1,3}(,\d{3}){2,}$/.test(s)
      ? s.replace(/,/g, "")
      : s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function dateValue(value: Cell | undefined): string | null {
  if (typeof value !== "string") return null;
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  const eu = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!iso && !eu) return null;
  const y = Number(iso ? iso[1] : eu![3]);
  const m = Number(iso ? iso[2] : eu![2]);
  const d = Number(iso ? iso[3] : eu![1]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
    ? dt.toISOString().slice(0, 10)
    : null;
}

function flatten(
  value: unknown,
  prefix = "",
  out: Record<string, Cell> = Object.create(null),
  depth = 0,
): Record<string, Cell> {
  if (depth > 12)
    throw new Error("El JSON tiene demasiados niveles anidados (máximo 12).");
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  ) {
    for (const [k, v] of Object.entries(value)) {
      if (["__proto__", "constructor", "prototype"].includes(k)) continue;
      flatten(v, prefix ? `${prefix}.${k}` : k, out, depth + 1);
    }
  } else if (prefix)
    out[prefix] =
      value == null
        ? null
        : value instanceof Date
          ? value.toISOString().slice(0, 10)
          : Array.isArray(value)
            ? JSON.stringify(value)
            : typeof value === "number" || typeof value === "boolean"
              ? value
              : String(value);
  return out;
}

export function fromRecords(records: unknown[], name: string): Dataset {
  if (!records.length)
    throw new Error(
      "No hay filas de datos. Incluye una cabecera y al menos una fila.",
    );
  if (records.length > MAX_ROWS)
    throw new Error(
      "El límite de esta versión es de 50.000 filas por hoja. Divide el archivo en partes.",
    );
  if (records.some((r) => !r || typeof r !== "object" || Array.isArray(r)))
    throw new Error("Cada fila del JSON debe ser un objeto con columnas.");
  const rows = records
    .map((r) => flatten(r))
    .filter((r) => Object.values(r).some((v) => v !== null && v !== ""));
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  if (!keys.length || !rows.length)
    throw new Error("No se han encontrado datos utilizables.");
  if (keys.length > MAX_COLUMNS)
    throw new Error(
      "El límite es de 200 columnas. Reduce las columnas del archivo.",
    );
  const columns = keys.map((key) => {
    const values = rows
      .map((r) => r[key])
      .filter((v) => v !== null && v !== undefined && v !== "");
    const kind: Kind =
      values.length && values.every((v) => numberValue(v) !== null)
        ? "number"
        : values.length && values.every((v) => dateValue(v) !== null)
          ? "date"
          : "text";
    return { key, label: key, kind };
  });
  return {
    name,
    rows: rows.map((r) =>
      Object.fromEntries(keys.map((k) => [k, r[k] ?? null])),
    ),
    columns,
  };
}

export function fromMatrix(
  matrix: unknown[][],
  name: string,
  headerRow = 0,
): Dataset {
  if (!Number.isInteger(headerRow) || headerRow < 0 || headerRow > 19)
    throw new Error("Selecciona una cabecera entre las primeras 20 filas.");
  if (matrix.length - headerRow - 1 > MAX_ROWS)
    throw new Error(
      "El límite de esta versión es de 50.000 filas por hoja. Divide el archivo en partes.",
    );
  const header = matrix[headerRow];
  if (!header?.length)
    throw new Error("La fila elegida no contiene cabeceras.");
  const used = new Set<string>();
  const width = matrix
    .slice(headerRow + 1)
    .reduce((max, r) => Math.max(max, r.length), header.length);
  if (width > MAX_COLUMNS)
    throw new Error("El archivo supera el límite de 200 columnas.");
  const keys = Array.from({ length: width }, (_, i) => {
    const base = String(header[i] ?? "").trim() || `Columna ${i + 1}`;
    let key = base;
    let suffix = 2;
    while (used.has(key)) key = `${base} (${suffix++})`;
    used.add(key);
    return key;
  });
  return fromRecords(
    matrix
      .slice(headerRow + 1)
      .map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? null]))),
    name,
  );
}

export function parseCSV(text: string): unknown[][] {
  const result = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), {
    skipEmptyLines: "greedy",
  });
  if (result.errors.some((e) => e.code === "MissingQuotes"))
    throw new Error("El CSV tiene comillas sin cerrar. Revisa el archivo.");
  return result.data;
}
export function parseJSON(text: string, name: string): Dataset {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("JSON no válido. Revisa las comillas y las comas.");
  }
  if (!Array.isArray(data) && data && typeof data === "object") {
    const candidates = Object.values(data).filter(Array.isArray);
    if (candidates.length !== 1)
      throw new Error(
        "Usa un array de objetos o un objeto con una única lista de registros.",
      );
    data = candidates[0];
  }
  if (!Array.isArray(data))
    throw new Error("El JSON debe contener una lista de registros.");
  return data.every(Array.isArray)
    ? fromMatrix(data, name)
    : fromRecords(data, name);
}

export type ImportSource =
  | {
      type: "matrix";
      name: string;
      sheets: { name: string; matrix: unknown[][] }[];
    }
  | { type: "dataset"; dataset: Dataset };
export async function readSource(file: File): Promise<ImportSource> {
  if (file.size > MAX_BYTES)
    throw new Error(
      "El archivo supera los 15 MB. Reduce su tamaño antes de importarlo.",
    );
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "json")
    return {
      type: "dataset",
      dataset: parseJSON(await file.text(), file.name),
    };
  if (ext === "csv" || ext === "tsv" || ext === "txt")
    return {
      type: "matrix",
      name: file.name,
      sheets: [{ name: "Datos", matrix: parseCSV(await file.text()) }],
    };
  if (["xlsx", "xls", "ods"].includes(ext ?? "")) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer(), {
      type: "array",
      cellDates: true,
      sheetRows: MAX_ROWS + 21,
    });
    const sheets = wb.SheetNames.map((name) => {
      const ws = wb.Sheets[name];
      if (
        ws["!fullref"] &&
        XLSX.utils.decode_range(ws["!fullref"]).e.r > MAX_ROWS + 19
      )
        throw new Error(
          `La hoja «${name}» supera las 50.000 filas de datos. Divide el archivo en partes.`,
        );
      return {
        name,
        matrix: XLSX.utils.sheet_to_json<unknown[]>(ws, {
          header: 1,
          defval: null,
          blankrows: false,
        }),
      };
    });
    if (!sheets.length) throw new Error("El libro no contiene hojas.");
    return { type: "matrix", name: file.name, sheets };
  }
  throw new Error("Formato no admitido. Usa XLSX, XLS, ODS, CSV, TSV o JSON.");
}

export function defaultConfig(dataset: Dataset): Config {
  const dimension =
    dataset.columns.find((c) => c.kind === "date") ??
    dataset.columns.find((c) => c.kind === "text") ??
    dataset.columns[0];
  const metrics = dataset.columns.filter((c) => c.kind === "number");
  return {
    title: dataset.name.replace(/\.[^.]+$/, ""),
    subtitle: "Una nueva perspectiva sobre tus datos",
    dimension: dimension.key,
    metric: metrics[0]?.key ?? "",
    secondMetric: metrics[1]?.key ?? metrics[0]?.key ?? "",
    aggregation: metrics.length ? "sum" : "count",
    chart: "area",
    theme: "graphite",
    sort: "source",
    limit: 12,
    filterColumn: "",
    filterValue: "",
    dateColumn: dataset.columns.find((c) => c.kind === "date")?.key ?? "",
    from: "",
    to: "",
  };
}
export function filterRows(dataset: Dataset, config: Config): Row[] {
  return dataset.rows.filter((r) => {
    if (
      config.filterColumn &&
      config.filterValue &&
      String(r[config.filterColumn] ?? "(Vacío)") !== config.filterValue
    )
      return false;
    if (config.dateColumn && (config.from || config.to)) {
      const date = dateValue(r[config.dateColumn]);
      if (
        !date ||
        (config.from && date < config.from) ||
        (config.to && date > config.to)
      )
        return false;
    }
    return true;
  });
}
export function aggregate(rows: Row[], config: Config): Group[] {
  const groups = new Map<
    string,
    { sum: number; valid: number; count: number }
  >();
  for (const row of rows) {
    const name = String(row[config.dimension] ?? "(Vacío)");
    const g = groups.get(name) ?? { sum: 0, valid: 0, count: 0 };
    const n = numberValue(row[config.metric]);
    g.count++;
    if (n !== null) {
      g.sum += n;
      g.valid++;
    }
    groups.set(name, g);
  }
  const result = [...groups].map(([name, g]) => ({
    name,
    value:
      config.aggregation === "count"
        ? g.count
        : config.aggregation === "average"
          ? g.valid
            ? g.sum / g.valid
            : 0
          : g.sum,
    count: g.count,
  }));
  if (config.sort !== "source")
    result.sort((a, b) =>
      config.sort === "desc" ? b.value - a.value : a.value - b.value,
    );
  return result;
}
export function metricValue(rows: Row[], config: Config): number {
  if (config.aggregation === "count") return rows.length;
  const values = rows
    .map((r) => numberValue(r[config.metric]))
    .filter((n): n is number => n !== null);
  const sum = values.reduce((a, b) => a + b, 0);
  return config.aggregation === "average"
    ? values.length
      ? sum / values.length
      : 0
    : sum;
}
export const formatNumber = (n: number, compact = false) =>
  new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: compact ? 1 : 2,
    notation: compact ? "compact" : "standard",
  }).format(n);
export const labelOf = (ds: Dataset, key: string) =>
  ds.columns.find((c) => c.key === key)?.label ?? key;

export function restoreProject(text: string): {
  dataset: Dataset;
  config: Config;
} {
  let p: unknown;
  try {
    p = JSON.parse(text);
  } catch {
    throw new Error("El proyecto no es un JSON válido.");
  }
  if (
    !p ||
    typeof p !== "object" ||
    !("format" in p) ||
    p.format !== "datacanvas-v1" ||
    !("dataset" in p) ||
    !("config" in p)
  )
    throw new Error("No es un proyecto DataCanvas compatible.");
  const raw = p as { dataset: Dataset; config: Config };
  if (
    !raw.dataset ||
    !Array.isArray(raw.dataset.rows) ||
    !Array.isArray(raw.dataset.columns) ||
    typeof raw.dataset.name !== "string"
  )
    throw new Error("El proyecto contiene datos no válidos.");
  const dataset = fromRecords(raw.dataset.rows, raw.dataset.name);
  dataset.columns = dataset.columns.map((c) => {
    const saved = raw.dataset.columns.find((s) => s?.key === c.key);
    return {
      ...c,
      label:
        typeof saved?.label === "string" ? saved.label.slice(0, 100) : c.label,
      kind:
        saved && ["number", "text", "date"].includes(saved.kind)
          ? saved.kind
          : c.kind,
    };
  });
  const base = defaultConfig(dataset);
  const c = raw.config;
  if (!c || typeof c !== "object")
    throw new Error("La configuración del proyecto no es válida.");
  const has = (key: unknown) =>
    typeof key === "string" && dataset.columns.some((x) => x.key === key);
  const config: Config = {
    ...base,
    title: typeof c.title === "string" ? c.title.slice(0, 150) : base.title,
    subtitle:
      typeof c.subtitle === "string" ? c.subtitle.slice(0, 300) : base.subtitle,
    dimension: has(c.dimension) ? c.dimension : base.dimension,
    metric: has(c.metric) ? c.metric : base.metric,
    secondMetric: has(c.secondMetric) ? c.secondMetric : base.secondMetric,
    aggregation: ["sum", "average", "count"].includes(c.aggregation)
      ? c.aggregation
      : base.aggregation,
    theme: ["graphite", "paper", "ocean", "sunset"].includes(c.theme)
      ? c.theme
      : base.theme,
    chart: ["area", "bar", "line", "horizontal", "scatter"].includes(c.chart)
      ? c.chart
      : base.chart,
    sort: ["source", "asc", "desc"].includes(c.sort) ? c.sort : base.sort,
    limit:
      Number.isInteger(c.limit) && c.limit >= 3 && c.limit <= 50
        ? c.limit
        : base.limit,
    filterColumn: has(c.filterColumn) ? c.filterColumn : "",
    filterValue: typeof c.filterValue === "string" ? c.filterValue : "",
    dateColumn: has(c.dateColumn) ? c.dateColumn : "",
    from: dateValue(c.from) ?? "",
    to: dateValue(c.to) ?? "",
  };
  if (
    config.aggregation !== "count" &&
    !dataset.columns.some(
      (col) => col.key === config.metric && col.kind === "number",
    )
  )
    config.aggregation = "count";
  return { dataset, config };
}
