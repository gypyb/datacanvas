import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, Dispatch, SetStateAction } from "react";
import {
  Activity,
  ArrowDownToLine,
  BarChart3,
  ChartArea,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Columns3,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  Filter,
  FolderOpen,
  Grip,
  LayoutDashboard,
  Link2,
  Maximize2,
  MoreHorizontal,
  Palette,
  Plus,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Table2,
  Upload,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell as PieCell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  aggregate,
  dateValue,
  defaultConfig,
  filterRows,
  formatNumber,
  fromMatrix,
  labelOf,
  metricValue,
  numberValue,
  parseCSV,
  parseJSON,
  readSource,
  restoreProject,
  MAX_BYTES,
} from "./lib/data";
import type {
  ChartKind,
  Column,
  Config,
  Dataset,
  ImportSource,
  Row,
  Theme,
} from "./lib/data";
import { demoDataset } from "./lib/demo";
import { download, exportCSV, exportHTML, projectText } from "./lib/export";

const themes: {
  id: Theme;
  label: string;
  caption: string;
  colors: string[];
}[] = [
  {
    id: "graphite",
    label: "Graphite",
    caption: "Oscuro y preciso",
    colors: ["#c5f277", "#8ca4f8", "#b69bf6", "#6dd5b3", "#f4bd6f", "#ee94a5"],
  },
  {
    id: "paper",
    label: "Studio",
    caption: "Claro y esencial",
    colors: ["#5667e8", "#36a58b", "#a16cdf", "#de9453", "#df6f91", "#52a2c7"],
  },
  {
    id: "ocean",
    label: "Ocean",
    caption: "Profundidad y calma",
    colors: ["#54d9d0", "#75a9fa", "#bd9efa", "#73db9c", "#f1cb75", "#f3a5c4"],
  },
  {
    id: "sunset",
    label: "Terracotta",
    caption: "Cálido y editorial",
    colors: ["#ffb48c", "#e89aaf", "#ad9ff0", "#e7ca76", "#8fceb2", "#91b6de"],
  },
];
const initialDataset = demoDataset();
const initialConfig = {
  ...defaultConfig(initialDataset),
  subtitle: "Una visión clara de lo que mueve tu negocio.",
};
const charts: { id: ChartKind; name: string }[] = [
  { id: "area", name: "Área" },
  { id: "bar", name: "Barras" },
  { id: "line", name: "Línea" },
  { id: "horizontal", name: "Horizontal" },
  { id: "scatter", name: "Dispersión" },
];
const aggregationLabels = { sum: "Suma", average: "Media", count: "Recuento" };
const showDate = (s: string) =>
  dateValue(s)
    ? new Date(dateValue(s)! + "T12:00:00Z").toLocaleDateString("es-ES", {
        month: "short",
        day: "numeric",
      })
    : s;

function Dialog({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const root = ref.current!;
    root.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab") {
        const nodes = [
          ...root.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input,select,textarea,[tabindex="0"]',
          ),
        ];
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === root)
        ) {
          e.preventDefault();
          last?.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last || document.activeElement === root)
        ) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.addEventListener("keydown", onKey);
    return () => {
      root.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`dialog ${wide ? "wide" : ""}`}
      >
        <div className="dialog-heading">
          <h2>{title}</h2>
          <button className="icon-button" onClick={close} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="select-wrap">
        <select
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          {children}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </div>
    </label>
  );
}

function DataTable({ dataset, rows }: { dataset: Dataset; rows: Row[] }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ key: string; dir: number } | null>(null);
  useEffect(() => {
    setPage(0);
  }, [query, rows, sort]);
  const result = useMemo(() => {
    const q = query.toLocaleLowerCase();
    const found = rows.filter((r) =>
      dataset.columns.some((c) =>
        String(r[c.key] ?? "")
          .toLocaleLowerCase()
          .includes(q),
      ),
    );
    if (sort) {
      const col = dataset.columns.find((c) => c.key === sort.key);
      found.sort((a, b) => {
        if (col?.kind === "number")
          return (
            ((numberValue(a[sort.key]) ?? -Infinity) -
              (numberValue(b[sort.key]) ?? -Infinity)) *
            sort.dir
          );
        if (col?.kind === "date")
          return (
            (dateValue(a[sort.key]) ?? "").localeCompare(dateValue(b[sort.key]) ?? "") *
            sort.dir
          );
        return (
          String(a[sort.key] ?? "").localeCompare(String(b[sort.key] ?? ""), "es", {
            numeric: true,
          }) * sort.dir
        );
      });
    }
    return found;
  }, [query, rows, sort, dataset.columns]);
  const pages = Math.max(1, Math.ceil(result.length / 8));
  const current = Math.min(page, pages - 1);
  return (
    <section className="panel data-panel">
      <div className="panel-head">
        <div>
          <h2>Detrás de los números</h2>
          <p>Explora los registros que dan forma a tu dashboard.</p>
        </div>
        <label className="search-box">
          <Search size={16} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar registros"
            placeholder="Buscar en los datos…"
          />
        </label>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {dataset.columns.map((c) => (
                <th
                  key={c.key}
                  aria-sort={
                    sort?.key === c.key
                      ? sort.dir === 1
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button
                    onClick={() =>
                      setSort({
                        key: c.key,
                        dir: sort?.key === c.key ? -sort.dir : 1,
                      })
                    }
                  >
                    <span className="column-type">
                      {c.kind === "number" ? "#" : c.kind === "date" ? "◷" : "Aa"}
                    </span>
                    {c.label}
                    <span className="sort-mark">
                      {sort?.key === c.key ? (sort.dir === 1 ? "↑" : "↓") : "↕"}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.slice(current * 8, (current + 1) * 8).map((r, i) => (
              <tr key={i}>
                {dataset.columns.map((c) => (
                  <td key={c.key} className={c.kind === "number" ? "numeric" : ""}>
                    {r[c.key] === null ? (
                      <span className="muted">—</span>
                    ) : c.kind === "number" && numberValue(r[c.key]) !== null ? (
                      formatNumber(numberValue(r[c.key])!)
                    ) : (
                      String(r[c.key])
                    )}
                  </td>
                ))}
              </tr>
            ))}
            {!result.length && (
              <tr>
                <td colSpan={dataset.columns.length}>
                  <div className="empty-state">No hay registros con esa búsqueda.</div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>
          {result.length ? current * 8 + 1 : 0}–
          {Math.min((current + 1) * 8, result.length)} de {formatNumber(result.length)}{" "}
          registros
        </span>
        <div className="pagination">
          <button
            disabled={current === 0}
            className="icon-button"
            onClick={() => setPage(current - 1)}
            aria-label="Página anterior"
          >
            <ChevronLeft size={17} />
          </button>
          <span>
            {current + 1} / {pages}
          </span>
          <button
            disabled={current + 1 >= pages}
            className="icon-button"
            onClick={() => setPage(current + 1)}
            aria-label="Página siguiente"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}

function Chart({
  rows,
  dataset,
  config,
  color,
}: {
  rows: Row[];
  dataset: Dataset;
  config: Config;
  color: string;
}) {
  const groups = aggregate(rows, config).slice(0, config.limit);
  const grid = (
    <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5" />
  );
  const tick = { fill: "var(--muted)", fontSize: 12 };
  const tip = (
    <Tooltip
      cursor={{
        stroke: "var(--muted)",
        strokeDasharray: "4 4",
        fill: "var(--hover)",
      }}
      contentStyle={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        color: "var(--text)",
        fontSize: 14,
      }}
      formatter={(v) => [
        formatNumber(Number(v)),
        config.aggregation === "count" ? "Registros" : labelOf(dataset, config.metric),
      ]}
      labelFormatter={(v) => showDate(String(v))}
    />
  );
  const axes = (
    <>
      <XAxis
        dataKey="name"
        axisLine={false}
        tickLine={false}
        tick={tick}
        tickFormatter={showDate}
        minTickGap={20}
        dy={10}
      />
      <YAxis
        axisLine={false}
        tickLine={false}
        tick={tick}
        tickFormatter={(n) => formatNumber(n, true)}
        width={65}
      />
    </>
  );
  if (!rows.length)
    return (
      <div className="chart-empty">
        <Filter size={32} />
        <h3>No hay datos para estos filtros</h3>
        <p>Prueba a ampliar el rango o quitar el filtro.</p>
      </div>
    );
  if (config.chart === "scatter") {
    if (!config.metric || !config.secondMetric)
      return (
        <div className="chart-empty">
          <ChartNoAxesCombined size={32} />
          <p>Selecciona dos columnas numéricas en Configurar.</p>
        </div>
      );
    const points = rows
      .slice(0, 1500)
      .map((r) => ({
        x: numberValue(r[config.metric]),
        y: numberValue(r[config.secondMetric]),
      }))
      .filter((p) => p.x !== null && p.y !== null);
    return (
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 20, right: 24, bottom: 20, left: 0 }}>
          {grid}
          <XAxis
            type="number"
            dataKey="x"
            name={labelOf(dataset, config.metric)}
            tick={tick}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="number"
            dataKey="y"
            name={labelOf(dataset, config.secondMetric)}
            tick={tick}
            tickLine={false}
            axisLine={false}
            width={65}
          />
          <Tooltip
            contentStyle={{
              background: "var(--surface)",
              color: "var(--text)",
              border: "1px solid var(--border)",
            }}
          />
          <Scatter data={points} fill={color} fillOpacity={0.65} />
        </ScatterChart>
      </ResponsiveContainer>
    );
  }
  if (config.chart === "horizontal")
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={groups}
          layout="vertical"
          margin={{ top: 10, right: 24, bottom: 10, left: 12 }}
        >
          <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="3 5" />
          <XAxis
            type="number"
            tick={tick}
            tickLine={false}
            axisLine={false}
            tickFormatter={(n) => formatNumber(n, true)}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={110}
            tick={tick}
            tickLine={false}
            axisLine={false}
            tickFormatter={(s) => String(s).slice(0, 18)}
          />
          {tip}
          <Bar dataKey="value" fill={color} radius={[0, 5, 5, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    );
  if (config.chart === "bar")
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={groups} margin={{ top: 20, right: 20, bottom: 10, left: 0 }}>
          {grid}
          {axes}
          {tip}
          <Bar dataKey="value" fill={color} radius={[5, 5, 0, 0]} maxBarSize={42} />
        </BarChart>
      </ResponsiveContainer>
    );
  if (config.chart === "line")
    return (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={groups} margin={{ top: 20, right: 20, bottom: 10, left: 0 }}>
          {grid}
          {axes}
          {tip}
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={3}
            dot={{ r: 3, fill: color, strokeWidth: 0 }}
            activeDot={{ r: 7 }}
          />
        </LineChart>
      </ResponsiveContainer>
    );
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={groups} margin={{ top: 20, right: 20, bottom: 10, left: 0 }}>
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        {axes}
        {tip}
        <Area
          type="monotone"
          dataKey="value"
          stroke={color}
          fill="url(#areaFill)"
          strokeWidth={2.5}
          activeDot={{ r: 6, stroke: "var(--surface)", strokeWidth: 3 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export default function App() {
  const [dataset, setDataset] = useState<Dataset>(initialDataset);
  const [config, setConfig] = useState<Config>(initialConfig);
  const [modal, setModal] = useState<"upload" | "paste" | "save" | "help" | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"layout" | "columns" | "filters">("layout");
  const [pending, setPending] = useState<Extract<
    ImportSource,
    { type: "matrix" }
  > | null>(null);
  const [sheet, setSheet] = useState(0);
  const [header, setHeader] = useState(0);
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [presentation, setPresentation] = useState(false);
  const [view, setView] = useState<"dashboard" | "data">("dashboard");
  const [isDemo, setIsDemo] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const update = <K extends keyof Config>(key: K, value: Config[K]) =>
    setConfig((c) => ({ ...c, [key]: value }));
  const rows = useMemo(
    () => filterRows(dataset, config),
    [
      dataset.rows,
      config.filterColumn,
      config.filterValue,
      config.dateColumn,
      config.from,
      config.to,
    ],
  );
  const groups = useMemo(() => aggregate(rows, config), [rows, config]);
  const palette = themes.find((t) => t.id === config.theme)!.colors;
  const numeric = dataset.columns.filter((c) => c.kind === "number");
  const missing = useMemo(
    () =>
      rows.reduce(
        (a, r) =>
          a + dataset.columns.filter((c) => r[c.key] === null || r[c.key] === "").length,
        0,
      ),
    [rows, dataset.columns],
  );
  const completeness = rows.length
    ? 100 - (missing / (rows.length * dataset.columns.length)) * 100
    : 0;
  const distribution = useMemo(() => {
    const key =
      dataset.columns.find((c) => c.kind === "text" && c.key !== config.dimension)?.key ??
      config.dimension;
    const counts = aggregate(rows, {
      ...config,
      dimension: key,
      aggregation: "count",
      sort: "desc",
    });
    return {
      key,
      all: counts,
      data: counts.slice(0, 5).concat(
        counts.length > 5
          ? [
              {
                name: "Otros",
                value: counts.slice(5).reduce((a, g) => a + g.value, 0),
                count: counts.slice(5).reduce((a, g) => a + g.count, 0),
              },
            ]
          : [],
      ),
    };
  }, [rows, config, dataset.columns]);
  useEffect(() => {
    document.documentElement.dataset.theme = config.theme;
  }, [config.theme]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 4500);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPresentation(false);
        setDrawer(false);
        setExportOpen(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const acceptDataset = (ds: Dataset) => {
    setDataset(ds);
    setConfig({ ...defaultConfig(ds), theme: config.theme });
    setIsDemo(false);
    setPending(null);
    setModal(null);
    setError("");
    setNotice(
      `${formatNumber(ds.rows.length)} registros importados. Tu dashboard está listo.`,
    );
  };
  const loadFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError("");
    setModal("upload");
    try {
      if (file.size > MAX_BYTES) throw new Error("El archivo supera el límite de 15 MB.");
      if (file.name.toLowerCase().endsWith(".json")) {
        const text = await file.text();
        let probe: unknown;
        try {
          probe = JSON.parse(text);
        } catch {
          /* Parser supplies a readable error. */
        }
        if (
          probe &&
          typeof probe === "object" &&
          "format" in probe &&
          probe.format === "datacanvas-v1"
        ) {
          const p = restoreProject(text);
          setDataset(p.dataset);
          setConfig(p.config);
          setIsDemo(false);
          setModal(null);
          setNotice("Proyecto restaurado con sus datos y configuración.");
          return;
        }
      }
      const source = await readSource(file);
      if (source.type === "dataset") acceptDataset(source.dataset);
      else {
        setPending(source);
        setSheet(0);
        setHeader(0);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se ha podido leer el archivo.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };
  const newDemo = (kind: string) => {
    const ds = demoDataset(kind);
    setDataset(ds);
    setConfig({
      ...defaultConfig(ds),
      theme: config.theme,
      subtitle: "Datos ficticios para explorar las posibilidades.",
    });
    setIsDemo(true);
    setNotice("Ejemplo cargado. Prueba los gráficos, los filtros y los estilos.");
  };
  const openUpload = () => {
    setError("");
    setPending(null);
    setModal("upload");
  };
  const exportAction = (action: "html" | "csv" | "project" | "pdf") => {
    setExportOpen(false);
    if (action === "html") exportHTML(dataset, config);
    if (action === "csv") exportCSV(dataset, rows);
    if (action === "project")
      download(projectText(dataset, config), "mi-dashboard.datacanvas.json");
    if (action === "pdf") window.print();
    if (action !== "pdf") setNotice("Exportación descargada.");
  };
  const filterActive =
    !!(config.filterColumn && config.filterValue) || !!config.from || !!config.to;
  const clearFilters = () =>
    setConfig((c) => ({
      ...c,
      filterColumn: "",
      filterValue: "",
      from: "",
      to: "",
    }));
  const colsOptions = (cols = dataset.columns) =>
    cols.map((c) => (
      <option value={c.key} key={c.key}>
        {c.label}
      </option>
    ));

  return (
    <div
      className={`app ${presentation ? "presenting" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (e.dataTransfer.types.includes("Files")) setDragging(true);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length > 1) {
          setError("Importa un archivo cada vez.");
          setModal("upload");
        } else void loadFile(e.dataTransfer.files[0]);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        className="visually-hidden"
        accept=".xlsx,.xls,.ods,.csv,.tsv,.txt,.json"
        onChange={(e) => void loadFile(e.target.files?.[0])}
        aria-label="Seleccionar archivo de datos"
      />
      <aside className="sidebar">
        <a
          href="#"
          className="brand"
          onClick={(e) => e.preventDefault()}
          aria-label="DataCanvas inicio"
        >
          <span className="brand-icon">
            <BarChart3 size={22} strokeWidth={2.5} />
          </span>
          data<span className="brand-light">canvas</span>
          <span className="beta">BETA</span>
        </a>
        <button className="new-button" onClick={openUpload}>
          <Plus size={18} /> Importar datos
        </button>
        <div className="nav-caption">TU ESPACIO DE TRABAJO</div>
        <nav>
          <button
            className={view === "dashboard" ? "nav-item active" : "nav-item"}
            onClick={() => setView("dashboard")}
          >
            <LayoutDashboard size={18} /> Vista general
            <span className="nav-dot" />
          </button>
          <button
            className={view === "data" ? "nav-item active" : "nav-item"}
            onClick={() => setView("data")}
          >
            <Database size={18} /> Mis datos
            <span className="nav-count">{dataset.columns.length}</span>
          </button>
          <button
            className="nav-item"
            onClick={() => {
              setDrawerTab("columns");
              setDrawer(true);
            }}
          >
            <Columns3 size={18} /> Columnas y etiquetas
          </button>
          <button
            className="nav-item"
            onClick={() => {
              setDrawerTab("filters");
              setDrawer(true);
            }}
          >
            <Filter size={18} /> Filtros
          </button>
        </nav>
        <div className="sidebar-divider" />
        <div className="nav-caption style-heading">
          ELIGE TU ESTILO <Palette size={14} />
        </div>
        <div className="theme-grid">
          {themes.map((t) => (
            <button
              key={t.id}
              title={t.caption}
              className={`theme-option ${config.theme === t.id ? "selected" : ""}`}
              onClick={() => update("theme", t.id)}
              aria-pressed={config.theme === t.id}
            >
              <div className={`theme-preview ${t.id}`}>
                <div className="mini-side" />
                <div className="mini-content">
                  <i />
                  <div className="mini-cards">
                    <b />
                    <b />
                    <b />
                  </div>
                  <svg viewBox="0 0 80 28">
                    <path
                      d="M0 26L12 19L24 21L36 8L48 13L60 5L79 0L79 28L0 28Z"
                      fill={t.colors[0]}
                      opacity=".3"
                    />
                    <path
                      d="M0 26L12 19L24 21L36 8L48 13L60 5L79 0"
                      stroke={t.colors[0]}
                      fill="none"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
                {config.theme === t.id && (
                  <span className="theme-check">
                    <Check size={10} />
                  </span>
                )}
              </div>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <ShieldCheck size={20} />
            <strong>Tus datos, contigo.</strong>
            <p>Se procesan en tu navegador. No se envían a un servidor.</p>
          </div>
          <button
            className="nav-item"
            onClick={() => {
              setError("");
              setModal("save");
            }}
          >
            <FolderOpen size={18} /> Guardar o abrir proyecto
          </button>
          <button className="nav-item" onClick={() => setModal("help")}>
            <CircleHelp size={18} /> Una pequeña guía
          </button>
          <div className="profile-row">
            <span className="avatar">TÚ</span>
            <div>
              <strong>Mi espacio personal</strong>
              <small>Sin cuenta. Sin complicaciones.</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <Grip size={17} />
            <span>Mi espacio</span>
            <span className="slash">/</span>
            <strong>Dashboard</strong>
          </div>
          <div className="topbar-right">
            <span className="local-badge">
              <ShieldCheck size={14} /> Procesamiento local
            </span>
            <button
              className="icon-button"
              title="Ayuda"
              aria-label="Abrir ayuda"
              onClick={() => setModal("help")}
            >
              <CircleHelp size={19} />
            </button>
          </div>
        </header>
        <main className="main">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-line" /> TUS DATOS, OTRA PERSPECTIVA
              </div>
              <h1>{config.title}</h1>
              <p>{config.subtitle}</p>
            </div>
            <div className="heading-actions">
              <button
                className="button secondary"
                onClick={() => {
                  setError("");
                  setModal("save");
                }}
              >
                <Save size={16} />
                <span>Guardar</span>
              </button>
              <div className="export-wrap">
                <button
                  className="button primary"
                  onClick={() => setExportOpen(!exportOpen)}
                  aria-expanded={exportOpen}
                >
                  <ArrowDownToLine size={17} /> Exportar <ChevronDown size={14} />
                </button>
                {exportOpen && (
                  <>
                    <div className="menu-backdrop" onClick={() => setExportOpen(false)} />
                    <div className="dropdown">
                      <button onClick={() => exportAction("html")}>
                        <LayoutDashboard size={17} />
                        <div>
                          Informe HTML interactivo
                          <small>Autocontenido, con los datos filtrados</small>
                        </div>
                      </button>
                      <button onClick={() => exportAction("pdf")}>
                        <FileSpreadsheet size={17} />
                        <div>
                          Imprimir / Guardar PDF
                          <small>Usa el diálogo de tu navegador</small>
                        </div>
                      </button>
                      <button onClick={() => exportAction("csv")}>
                        <Table2 size={17} />
                        <div>Datos filtrados en CSV</div>
                      </button>
                      <button onClick={() => exportAction("project")}>
                        <FileJson size={17} />
                        <div>Proyecto editable (.json)</div>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="source-bar">
            <div className="file-icon">
              <FileSpreadsheet size={21} />
            </div>
            <div className="source-name">
              <strong>{dataset.name}</strong>
              <span>
                {formatNumber(dataset.rows.length)} registros <i>·</i>{" "}
                {dataset.columns.length} columnas{" "}
                {isDemo && (
                  <>
                    <i>·</i>
                    <span className="demo-label">Datos de ejemplo</span>
                  </>
                )}
              </span>
            </div>
            <button className="text-button source-change" onClick={openUpload}>
              Cambiar datos
              <Upload size={15} />
            </button>
          </div>
          <div className="dashboard-toolbar">
            <div className="view-tabs">
              <button
                className={view === "dashboard" ? "selected" : ""}
                onClick={() => setView("dashboard")}
              >
                <LayoutDashboard size={16} /> Dashboard
              </button>
              <button
                className={view === "data" ? "selected" : ""}
                onClick={() => setView("data")}
              >
                <Table2 size={16} /> Datos
              </button>
            </div>
            <div className="toolbar-actions">
              {isDemo && (
                <div className="demo-select">
                  <select
                    value={
                      dataset.name.includes("marketing")
                        ? "marketing"
                        : dataset.name.includes("Encuesta")
                          ? "survey"
                          : "business"
                    }
                    aria-label="Elegir datos de ejemplo"
                    onChange={(e) => newDemo(e.target.value)}
                  >
                    <option value="business">Ejemplo: negocio</option>
                    <option value="marketing">Ejemplo: marketing</option>
                    <option value="survey">Ejemplo: encuesta</option>
                  </select>
                  <ChevronDown size={14} />
                </div>
              )}
              <button
                className={`button small secondary ${filterActive ? "has-filter" : ""}`}
                onClick={() => {
                  setDrawerTab("filters");
                  setDrawer(true);
                }}
              >
                <Filter size={15} />
                Filtros{filterActive && <span className="filter-dot" />}
              </button>
              <button
                className="button small secondary"
                onClick={() => {
                  setDrawerTab("layout");
                  setDrawer(true);
                }}
              >
                <Settings2 size={15} />
                Configurar
              </button>
              <button
                className="icon-button present-button"
                aria-label={presentation ? "Salir de presentación" : "Modo presentación"}
                title="Modo presentación"
                onClick={() => setPresentation(!presentation)}
              >
                {presentation ? <X size={18} /> : <Maximize2 size={17} />}
              </button>
            </div>
          </div>
          {filterActive && (
            <div className="filter-banner">
              <Filter size={14} />
              <span>
                {formatNumber(rows.length)} de {formatNumber(dataset.rows.length)}{" "}
                registros
                {config.filterValue &&
                  ` · ${labelOf(dataset, config.filterColumn)}: ${config.filterValue}`}
                {config.from && ` · Desde ${config.from}`}
                {config.to && ` · Hasta ${config.to}`}
              </span>
              <button onClick={clearFilters}>
                Quitar filtros
                <X size={13} />
              </button>
            </div>
          )}
          {view === "dashboard" && (
            <>
              <div className="kpi-grid">
                <Kpi
                  label={
                    config.aggregation === "count"
                      ? "Total de registros"
                      : labelOf(dataset, config.metric)
                  }
                  value={formatNumber(metricValue(rows, config))}
                  note={aggregationLabels[config.aggregation] + " de los datos visibles"}
                  icon={<Activity size={17} />}
                  highlight
                />
                <Kpi
                  label="Registros analizados"
                  value={formatNumber(rows.length)}
                  note={`${dataset.columns.length} columnas en tu conjunto`}
                  icon={<Database size={17} />}
                />
                <Kpi
                  label="Grupos únicos"
                  value={formatNumber(groups.length)}
                  note={`Por ${labelOf(dataset, config.dimension)}`}
                  icon={<Columns3 size={17} />}
                />
                <Kpi
                  label="Datos completos"
                  value={`${formatNumber(completeness)}%`}
                  note={`${formatNumber(missing)} celdas vacías`}
                  icon={<ShieldCheck size={17} />}
                />
              </div>
              <div className="chart-grid">
                <section className="panel main-chart">
                  <div className="panel-head">
                    <div>
                      <div className="section-label">EXPLORA LA TENDENCIA</div>
                      <h2>
                        {config.aggregation === "count"
                          ? "Registros"
                          : labelOf(dataset, config.metric)}{" "}
                        por {labelOf(dataset, config.dimension).toLowerCase()}
                      </h2>
                    </div>
                    <button
                      className="icon-button"
                      aria-label="Configurar gráfico"
                      onClick={() => {
                        setDrawerTab("layout");
                        setDrawer(true);
                      }}
                    >
                      <MoreHorizontal size={22} />
                    </button>
                  </div>
                  <div className="chart-meta">
                    <span className="chart-legend">
                      <i style={{ background: palette[0] }} />
                      {aggregationLabels[config.aggregation]} ·{" "}
                      {config.aggregation === "count"
                        ? "Registros"
                        : labelOf(dataset, config.metric)}
                    </span>
                    <div className="chart-switch">
                      {charts.slice(0, 3).map((c) => (
                        <button
                          key={c.id}
                          onClick={() => update("chart", c.id)}
                          className={config.chart === c.id ? "selected" : ""}
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="chart-body">
                    <Chart
                      rows={rows}
                      dataset={dataset}
                      config={config}
                      color={palette[0]}
                    />
                  </div>
                  <div className="chart-footer">
                    <span>
                      {config.chart === "scatter"
                        ? `Primeros ${Math.min(rows.length, 1500)} registros · Solo pares numéricos válidos`
                        : `${Math.min(groups.length, config.limit)} de ${groups.length} grupos · ${aggregationLabels[config.aggregation].toLowerCase()}`}
                    </span>
                    <span>
                      <ChartNoAxesCombined size={13} /> Interactivo
                    </span>
                  </div>
                </section>
                <section className="panel distribution">
                  <div className="panel-head">
                    <div>
                      <div className="section-label">EL REPARTO</div>
                      <h2>
                        Registros por {labelOf(dataset, distribution.key).toLowerCase()}
                      </h2>
                    </div>
                    <span className="subtle-icon">
                      <ChartArea size={19} />
                    </span>
                  </div>
                  <div className="donut-area">
                    {rows.length ? (
                      <>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={distribution.data}
                              dataKey="value"
                              nameKey="name"
                              innerRadius="68%"
                              outerRadius="90%"
                              startAngle={90}
                              endAngle={-270}
                              paddingAngle={4}
                              stroke="none"
                              cornerRadius={4}
                            >
                              {distribution.data.map((g, i) => (
                                <PieCell
                                  key={g.name}
                                  fill={palette[i % palette.length]}
                                />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                background: "var(--surface)",
                                color: "var(--text)",
                                border: "1px solid var(--border)",
                                borderRadius: 10,
                              }}
                              formatter={(v) => [`${v} registros`, "Total"]}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="donut-center">
                          <small>TOTAL</small>
                          <strong>{formatNumber(rows.length)}</strong>
                          <span>registros</span>
                        </div>
                      </>
                    ) : (
                      <div className="chart-empty">Sin datos</div>
                    )}
                  </div>
                  <div className="distribution-legend">
                    {distribution.data.map((g, i) => (
                      <button
                        key={g.name}
                        disabled={i === 5 && distribution.all.length > 5}
                        onClick={() =>
                          setConfig((c) => ({
                            ...c,
                            filterColumn: distribution.key,
                            filterValue: g.name,
                          }))
                        }
                        title={`Filtrar ${g.name}`}
                      >
                        <span>
                          <i style={{ background: palette[i % palette.length] }} />
                          {g.name}
                        </span>
                        <strong>
                          {formatNumber(rows.length ? (g.value / rows.length) * 100 : 0)}
                          <small>%</small>
                        </strong>
                      </button>
                    ))}
                  </div>
                  <div className="distribution-hint">
                    <Link2 size={12} /> Selecciona una categoría para filtrar
                  </div>
                </section>
              </div>
            </>
          )}
          <div ref={tableRef}>
            <DataTable key={dataset.name} dataset={dataset} rows={rows} />
          </div>
          <div className="bottom-note">
            <span>
              <ShieldCheck size={14} /> Tu archivo permanece en este dispositivo.
            </span>
            <span>
              Hecho para encontrar claridad <span className="tiny-brand">✳</span>{" "}
              DataCanvas
            </span>
          </div>
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          <span>
            <Check size={17} />
          </span>
          {notice}
          <button
            className="icon-button"
            aria-label="Cerrar aviso"
            onClick={() => setNotice("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {dragging && (
        <div
          className="drop-overlay"
          onDragLeave={(e) => {
            if (e.target === e.currentTarget) setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
            if (e.dataTransfer.files.length > 1) {
              setModal("upload");
              setError("Importa un archivo cada vez.");
            } else void loadFile(e.dataTransfer.files[0]);
          }}
        >
          <Upload size={48} />
          <h2>Suelta aquí tus datos</h2>
          <p>Excel, CSV, TSV, ODS o JSON</p>
        </div>
      )}
      {modal && (
        <Dialog
          title={
            modal === "upload"
              ? "Dale un lienzo a tus datos"
              : modal === "paste"
                ? "Pega tus datos"
                : modal === "save"
                  ? "Tu trabajo, siempre a mano"
                  : "De archivo a dashboard, en minutos"
          }
          close={() => {
            setModal(null);
            setError("");
          }}
          wide={!!pending}
        >
          {modal === "upload" && (
            <>
              {!pending ? (
                <>
                  <p className="dialog-intro">
                    Trae tu hoja de cálculo. Nosotros ponemos la primera perspectiva.
                  </p>
                  <button
                    className="upload-zone"
                    onClick={() => inputRef.current?.click()}
                    disabled={busy}
                  >
                    <span className="upload-symbol">
                      <Upload size={27} />
                    </span>
                    <strong>
                      {busy
                        ? "Leyendo tu archivo…"
                        : "Arrastra tu archivo o selecciónalo"}
                    </strong>
                    <span>XLSX, XLS, ODS, CSV, TSV y JSON</span>
                    <small>Hasta 15 MB · 50.000 filas · 200 columnas</small>
                  </button>
                  <div className="upload-options">
                    <button
                      className="button secondary"
                      onClick={() => {
                        setError("");
                        setModal("paste");
                      }}
                    >
                      <FileJson size={17} />
                      Pegar CSV o JSON
                    </button>
                    <button
                      className="text-button"
                      onClick={() => {
                        setModal(null);
                        newDemo("business");
                      }}
                    >
                      <Sparkles size={16} />
                      Probar un ejemplo
                    </button>
                  </div>
                  <p className="privacy-note">
                    <ShieldCheck size={15} /> El archivo se lee en tu navegador y no se
                    sube a un servidor.
                  </p>
                </>
              ) : (
                <>
                  <p className="dialog-intro">
                    Selecciona la hoja y la fila con los nombres de las columnas. La vista
                    previa muestra los valores originales.
                  </p>
                  <div className="two-fields">
                    <Select
                      label="Hoja de cálculo"
                      value={String(sheet)}
                      onChange={(v) => {
                        setSheet(Number(v));
                        setHeader(0);
                      }}
                    >
                      {pending.sheets.map((s, i) => (
                        <option value={i} key={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                    <Select
                      label="Fila de cabecera"
                      value={String(header)}
                      onChange={(v) => setHeader(Number(v))}
                    >
                      {pending.sheets[sheet].matrix.slice(0, 20).map((_, i) => (
                        <option value={i} key={i}>
                          Fila {i + 1}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="import-preview table-scroll">
                    <table>
                      <tbody>
                        {pending.sheets[sheet].matrix
                          .slice(0, Math.min(7 + header, 25))
                          .map((r, i) => (
                            <tr
                              key={i}
                              className={
                                i === header
                                  ? "header-preview"
                                  : i < header
                                    ? "ignored-row"
                                    : ""
                              }
                            >
                              <td className="row-index">{i + 1}</td>
                              {r.slice(0, 8).map((v, j) => (
                                <td key={j}>
                                  {v instanceof Date
                                    ? v.toISOString().slice(0, 10)
                                    : String(v ?? "")}
                                </td>
                              ))}
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="dialog-footer">
                    <button className="button secondary" onClick={() => setPending(null)}>
                      Otro archivo
                    </button>
                    <button
                      className="button primary"
                      onClick={() => {
                        try {
                          acceptDataset(
                            fromMatrix(
                              pending.sheets[sheet].matrix,
                              `${pending.name} · ${pending.sheets[sheet].name}`,
                              header,
                            ),
                          );
                        } catch (e) {
                          setError((e as Error).message);
                        }
                      }}
                    >
                      <Sparkles size={17} />
                      Crear dashboard
                    </button>
                  </div>
                </>
              )}
            </>
          )}
          {modal === "paste" && (
            <>
              <p className="dialog-intro">
                Pega un CSV con cabeceras o una lista de objetos JSON. También puedes
                copiar celdas de Excel.
              </p>
              <textarea
                className="paste-area"
                aria-label="Datos CSV o JSON"
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                placeholder={
                  "Fecha,Categoría,Importe\n2026-01-01,Producto A,1250\n2026-02-01,Producto B,1800"
                }
              />
              <div className="dialog-footer">
                <button
                  className="button secondary"
                  onClick={() => {
                    setError("");
                    setModal("upload");
                  }}
                >
                  Volver
                </button>
                <button
                  disabled={!paste.trim()}
                  className="button primary"
                  onClick={() => {
                    try {
                      if (new Blob([paste]).size > MAX_BYTES)
                        throw new Error("Los datos superan los 15 MB.");
                      if (/^[\[{]/.test(paste.trim()))
                        acceptDataset(parseJSON(paste, "Datos pegados"));
                      else {
                        setPending({
                          type: "matrix",
                          name: "Datos pegados",
                          sheets: [{ name: "Datos", matrix: parseCSV(paste) }],
                        });
                        setSheet(0);
                        setHeader(0);
                        setModal("upload");
                        setError("");
                      }
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  <Sparkles size={17} />
                  Visualizar datos
                </button>
              </div>
            </>
          )}
          {modal === "save" && (
            <>
              <p className="dialog-intro">
                Guarda los datos, las etiquetas y el diseño para continuar cuando quieras.
                Las copias incluyen el conjunto de datos completo.
              </p>
              <div className="save-options">
                <button
                  onClick={() => {
                    exportAction("project");
                    setModal(null);
                  }}
                >
                  <span>
                    <Download size={21} />
                  </span>
                  <div>
                    <strong>Descargar proyecto</strong>
                    <p>Un archivo .json editable para volver a abrir.</p>
                  </div>
                  <ChevronRight size={18} />
                </button>
                <button
                  onClick={() => {
                    setModal(null);
                    inputRef.current?.click();
                  }}
                >
                  <span>
                    <FolderOpen size={21} />
                  </span>
                  <div>
                    <strong>Abrir un proyecto</strong>
                    <p>Recupera un archivo de DataCanvas.</p>
                  </div>
                  <ChevronRight size={18} />
                </button>
                <button
                  onClick={() => {
                    try {
                      localStorage.setItem(
                        "datacanvas-project",
                        projectText(dataset, config),
                      );
                      setModal(null);
                      setNotice("Copia guardada en este navegador.");
                    } catch {
                      setError(
                        "No hay espacio o el almacenamiento está bloqueado. Descarga el proyecto.",
                      );
                    }
                  }}
                >
                  <span>
                    <Save size={21} />
                  </span>
                  <div>
                    <strong>Guardar en este navegador</strong>
                    <p>Una copia local. Sustituye la copia anterior.</p>
                  </div>
                  <ChevronRight size={18} />
                </button>
                <button
                  onClick={() => {
                    try {
                      const saved = localStorage.getItem("datacanvas-project");
                      if (!saved)
                        throw new Error(
                          "Todavía no hay una copia guardada en este navegador.",
                        );
                      const p = restoreProject(saved);
                      setDataset(p.dataset);
                      setConfig(p.config);
                      setIsDemo(false);
                      setModal(null);
                      setNotice("Copia local recuperada.");
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  <span>
                    <Database size={21} />
                  </span>
                  <div>
                    <strong>Recuperar copia local</strong>
                    <p>Continúa desde la última vez que guardaste.</p>
                  </div>
                  <ChevronRight size={18} />
                </button>
              </div>
            </>
          )}
          {modal === "help" && (
            <>
              <p className="dialog-intro">
                DataCanvas transforma tablas en una primera visualización que puedes
                ajustar con pocos clics.
              </p>
              <div className="guide-steps">
                <article>
                  <Upload size={24} />
                  <div>
                    <h3>Trae tus datos</h3>
                    <p>
                      Importa un archivo, pega una tabla o prueba uno de los tres
                      ejemplos. En Excel puedes elegir hoja y cabecera.
                    </p>
                  </div>
                </article>
                <article>
                  <Settings2 size={24} />
                  <div>
                    <h3>Dales significado</h3>
                    <p>
                      Elige una columna para agrupar y otra para medir. Ajusta la suma, la
                      media o el recuento; revisa los tipos y cambia las etiquetas.
                    </p>
                  </div>
                </article>
                <article>
                  <Palette size={24} />
                  <div>
                    <h3>Encuentra tu estilo</h3>
                    <p>
                      Prueba los cuatro temas y cinco tipos de gráfico. El reparto cuenta
                      registros y permite filtrar con un clic.
                    </p>
                  </div>
                </article>
                <article>
                  <ArrowDownToLine size={24} />
                  <div>
                    <h3>Compártelo a tu manera</h3>
                    <p>
                      Exporta un informe HTML con gráfico de barras o líneas y tabla
                      interactiva, imprime como PDF o guarda el proyecto editable. Los
                      archivos exportados incluyen datos.
                    </p>
                  </div>
                </article>
              </div>
              <div className="help-note">
                <strong>Una buena visualización empieza por una buena tabla.</strong>
                <p>
                  No se interpretan imágenes, macros, hojas protegidas ni fórmulas sin un
                  resultado guardado. Los números con coma se interpretan como decimales
                  (1,234 = 1.234); las fechas de texto usan ISO o día/mes/año. Los valores
                  con % conservan su escala, sin dividir entre 100. Revisa tipos y
                  agregaciones antes de presentar.
                </p>
              </div>
            </>
          )}
          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}
        </Dialog>
      )}
      {drawer && (
        <ConfigDrawer
          config={config}
          setConfig={setConfig}
          dataset={dataset}
          setDataset={setDataset}
          numeric={numeric}
          drawerTab={drawerTab}
          setDrawerTab={setDrawerTab}
          close={() => setDrawer(false)}
          colsOptions={colsOptions}
          clearFilters={clearFilters}
        />
      )}
    </div>
  );
}

function Kpi({
  label,
  value,
  note,
  icon,
  highlight = false,
}: {
  label: string;
  value: string;
  note: string;
  icon: ReactNode;
  highlight?: boolean;
}) {
  return (
    <section className={`kpi ${highlight ? "highlight" : ""}`}>
      <div className="kpi-top">
        <span>{label}</span>
        <span className="kpi-icon">{icon}</span>
      </div>
      <strong className="kpi-value">{value}</strong>
      <div className="kpi-note">
        {highlight && <span className="small-line" />}
        {note}
      </div>
    </section>
  );
}

function ConfigDrawer({
  config,
  setConfig,
  dataset,
  setDataset,
  numeric,
  drawerTab,
  setDrawerTab,
  close,
  colsOptions,
  clearFilters,
}: {
  config: Config;
  setConfig: Dispatch<SetStateAction<Config>>;
  dataset: Dataset;
  setDataset: Dispatch<SetStateAction<Dataset>>;
  numeric: Column[];
  drawerTab: "layout" | "columns" | "filters";
  setDrawerTab: Dispatch<SetStateAction<"layout" | "columns" | "filters">>;
  close: () => void;
  colsOptions: (cols?: Column[]) => ReactNode;
  clearFilters: () => void;
}) {
  const update = <K extends keyof Config>(key: K, value: Config[K]) =>
    setConfig((c) => ({ ...c, [key]: value }));
  const filterValues = useMemo(
    () => [
      ...new Set(dataset.rows.map((r) => String(r[config.filterColumn] ?? "(Vacío)"))),
    ],
    [dataset.rows, config.filterColumn],
  );
  const [valueQuery, setValueQuery] = useState("");
  return (
    <div className="drawer-overlay">
      <Dialog title="Hazlo tuyo" close={close}>
        <div className="drawer-tabs">
          {(
            [
              { id: "layout", label: "Visualización" },
              { id: "columns", label: "Columnas" },
              { id: "filters", label: "Filtros" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              className={drawerTab === t.id ? "selected" : ""}
              onClick={() => setDrawerTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="drawer-content">
          {drawerTab === "layout" && (
            <>
              <p className="dialog-intro">
                Unas pocas decisiones. Una perspectiva diferente.
              </p>
              <label className="field">
                <span>Título del dashboard</span>
                <input
                  value={config.title}
                  maxLength={150}
                  onChange={(e) => update("title", e.target.value)}
                />
              </label>
              <label className="field">
                <span>Descripción</span>
                <textarea
                  rows={2}
                  value={config.subtitle}
                  maxLength={300}
                  onChange={(e) => update("subtitle", e.target.value)}
                />
              </label>
              <div className="form-divider" />
              <Select
                label="Estilo visual"
                value={config.theme}
                onChange={(v) => update("theme", v as Theme)}
              >
                {themes.map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.label}
                  </option>
                ))}
              </Select>
              <Select
                label="Agrupar por (dimensión)"
                value={config.dimension}
                onChange={(v) => update("dimension", v)}
              >
                {colsOptions()}
              </Select>
              <Select
                label="Cálculo"
                value={config.aggregation}
                onChange={(v) => {
                  if (v !== "count" && !config.metric && numeric[0])
                    update("metric", numeric[0].key);
                  update("aggregation", v as Config["aggregation"]);
                }}
              >
                <option value="sum" disabled={!numeric.length}>
                  Suma
                </option>
                <option value="average" disabled={!numeric.length}>
                  Media
                </option>
                <option value="count">Contar registros</option>
              </Select>
              {(config.aggregation !== "count" || config.chart === "scatter") && (
                <Select
                  label="Columna numérica"
                  value={config.metric}
                  onChange={(v) => update("metric", v)}
                >
                  {!numeric.length && <option value="">No hay columnas numéricas</option>}
                  {colsOptions(numeric)}
                </Select>
              )}
              <Select
                label="Tipo de gráfico"
                value={config.chart}
                onChange={(v) => update("chart", v as ChartKind)}
              >
                {charts.map((c) => (
                  <option
                    key={c.id}
                    value={c.id}
                    disabled={c.id === "scatter" && !numeric.length}
                  >
                    {c.name}
                  </option>
                ))}
              </Select>
              {config.chart === "scatter" && (
                <>
                  <Select
                    label="Segunda columna (eje Y)"
                    value={config.secondMetric}
                    onChange={(v) => update("secondMetric", v)}
                  >
                    {colsOptions(numeric)}
                  </Select>
                  <p className="field-help">
                    La dispersión muestra valores por registro, sin agregarlos. Hasta
                    1.500 filas.
                  </p>
                </>
              )}
              <div className="two-fields">
                <Select
                  label="Orden de los grupos"
                  value={config.sort}
                  onChange={(v) => update("sort", v as Config["sort"])}
                >
                  <option value="source">Orden original</option>
                  <option value="desc">Mayor a menor</option>
                  <option value="asc">Menor a mayor</option>
                </Select>
                <Select
                  label="Grupos visibles"
                  value={String(config.limit)}
                  onChange={(v) => update("limit", Number(v))}
                >
                  {[6, 12, 24, 50].map((n) => (
                    <option key={n} value={n}>
                      {n} grupos
                    </option>
                  ))}
                </Select>
              </div>
              <p className="field-help">
                El límite se aplica al gráfico principal. Los indicadores y la tabla usan
                todos los registros filtrados.
              </p>
            </>
          )}
          {drawerTab === "columns" && (
            <>
              <p className="dialog-intro">
                Revisa los tipos detectados y pon nombres que tu audiencia entienda. Las
                etiquetas cambian la presentación.
              </p>
              <div className="column-editor">
                {dataset.columns.map((c) => (
                  <div className="column-edit" key={c.key}>
                    <small title={c.key}>{c.key}</small>
                    <input
                      aria-label={`Etiqueta de ${c.key}`}
                      value={c.label}
                      maxLength={100}
                      onChange={(e) =>
                        setDataset((ds) => ({
                          ...ds,
                          columns: ds.columns.map((col) =>
                            col.key === c.key ? { ...col, label: e.target.value } : col,
                          ),
                        }))
                      }
                    />
                    <div className="select-wrap">
                      <select
                        aria-label={`Tipo de ${c.key}`}
                        value={c.kind}
                        onChange={(e) => {
                          const kind = e.target.value as Column["kind"];
                          setDataset((ds) => ({
                            ...ds,
                            columns: ds.columns.map((col) =>
                              col.key === c.key ? { ...col, kind } : col,
                            ),
                          }));
                          if (kind !== "number" && config.metric === c.key)
                            setConfig((cfg) => ({
                              ...cfg,
                              metric:
                                dataset.columns.find(
                                  (col) => col.key !== c.key && col.kind === "number",
                                )?.key ?? "",
                              aggregation: "count",
                            }));
                          if (kind !== "number" && config.secondMetric === c.key)
                            update("secondMetric", "");
                        }}
                      >
                        <option value="text">Texto / categoría</option>
                        <option value="number">Número</option>
                        <option value="date">Fecha</option>
                      </select>
                      <ChevronDown size={14} />
                    </div>
                    {c.kind === "number" &&
                      dataset.rows.some(
                        (r) =>
                          r[c.key] !== null &&
                          r[c.key] !== "" &&
                          numberValue(r[c.key]) === null,
                      ) && (
                        <p className="field-help warning">
                          Los valores no numéricos se omiten en sumas y medias.
                        </p>
                      )}
                  </div>
                ))}
              </div>
            </>
          )}
          {drawerTab === "filters" && (
            <>
              <p className="dialog-intro">
                Los filtros se aplican a los indicadores, a ambos gráficos, a la tabla y a
                las exportaciones del informe.
              </p>
              <Select
                label="Filtrar una columna"
                value={config.filterColumn}
                onChange={(v) => {
                  setConfig((c) => ({
                    ...c,
                    filterColumn: v,
                    filterValue: "",
                  }));
                  setValueQuery("");
                }}
              >
                <option value="">Sin filtro de categoría</option>
                {colsOptions()}
              </Select>
              {config.filterColumn && (
                <>
                  <label className="field">
                    <span>Buscar valor</span>
                    <input
                      value={valueQuery}
                      placeholder="Buscar entre los valores…"
                      onChange={(e) => setValueQuery(e.target.value)}
                    />
                  </label>
                  <Select
                    label="Valor exacto"
                    value={config.filterValue}
                    onChange={(v) => update("filterValue", v)}
                  >
                    <option value="">Todos los valores</option>
                    {config.filterValue &&
                      !filterValues
                        .filter((v) => v.toLowerCase().includes(valueQuery.toLowerCase()))
                        .slice(0, 500)
                        .includes(config.filterValue) && (
                        <option value={config.filterValue}>{config.filterValue}</option>
                      )}
                    {filterValues
                      .filter((v) => v.toLowerCase().includes(valueQuery.toLowerCase()))
                      .slice(0, 500)
                      .map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                  </Select>
                  <p className="field-help">
                    {filterValues.length} valores distintos. Se muestran hasta 500
                    coincidencias; usa la búsqueda para encontrar los demás.
                  </p>
                </>
              )}
              <div className="form-divider" />
              <Select
                label="Columna para el rango de fechas"
                value={config.dateColumn}
                onChange={(v) =>
                  setConfig((c) => ({ ...c, dateColumn: v, from: "", to: "" }))
                }
              >
                <option value="">Sin rango de fechas</option>
                {colsOptions(dataset.columns.filter((c) => c.kind === "date"))}
              </Select>
              {config.dateColumn && (
                <div className="two-fields">
                  <label className="field">
                    <span>Desde</span>
                    <input
                      type="date"
                      value={config.from}
                      max={config.to || undefined}
                      onChange={(e) => update("from", e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Hasta</span>
                    <input
                      type="date"
                      value={config.to}
                      min={config.from || undefined}
                      onChange={(e) => update("to", e.target.value)}
                    />
                  </label>
                </div>
              )}
              <button className="button secondary" onClick={clearFilters}>
                <X size={15} />
                Quitar todos los filtros
              </button>
            </>
          )}
        </div>
        <div className="drawer-footer">
          <span>
            <Check size={14} /> Los cambios se aplican al instante
          </span>
          <button className="button primary" onClick={close}>
            Listo
          </button>
        </div>
      </Dialog>
    </div>
  );
}
