import { fromRecords } from "./data";

const months = [
  "2026-01-01",
  "2026-02-01",
  "2026-03-01",
  "2026-04-01",
  "2026-05-01",
  "2026-06-01",
  "2026-07-01",
  "2026-08-01",
  "2026-09-01",
  "2026-10-01",
  "2026-11-01",
  "2026-12-01",
];
export function demoDataset(kind = "business") {
  if (kind === "survey")
    return fromRecords(
      ["Muy satisfecho", "Satisfecho", "Neutral", "Insatisfecho"].flatMap(
        (Respuesta, i) =>
          Array.from({ length: [48, 32, 14, 6][i] }, (_, j) => ({
            Respuesta,
            Equipo: ["Producto", "Diseño", "Soporte"][j % 3],
            Puntuación: 5 - i,
            Antigüedad: 1 + (j % 8),
          })),
      ),
      "Encuesta de satisfacción",
    );
  if (kind === "marketing")
    return fromRecords(
      months.flatMap((Fecha, i) =>
        ["Orgánico", "Social", "Email", "Directo"].map((Canal, j) => ({
          Fecha,
          Canal,
          Visitas: Math.round(2200 * (1 + i * 0.12) * [1.4, 0.8, 0.65, 0.5][j]),
          Conversiones: Math.round(
            65 * (1 + i * 0.16) * [1.2, 0.5, 1.1, 0.6][j],
          ),
          Inversión: Math.round((450 + i * 30) * [0, 1.5, 0.5, 0][j]),
        })),
      ),
      "Rendimiento de marketing",
    );
  const growth = [
    1, 1.14, 1.08, 1.36, 1.24, 1.51, 1.44, 1.68, 1.55, 1.86, 1.77, 2.12,
  ];
  return fromRecords(
    months.flatMap((Fecha, i) =>
      ["Producto digital", "Consultoría", "Formación", "Suscripción"].map(
        (Categoría, j) => ({
          Fecha,
          Categoría,
          Ingresos: Math.round(2800 * growth[i] * [1.5, 1.1, 0.68, 0.92][j]),
          Gastos: Math.round(950 * growth[i] * [1.2, 1.4, 0.8, 0.6][j]),
          Clientes: Math.round(22 * growth[i] * [1.5, 0.5, 1, 2.2][j]),
          Región: ["Norte", "Centro", "Sur", "Centro"][j],
        }),
      ),
    ),
    "Resumen de negocio",
  );
}
