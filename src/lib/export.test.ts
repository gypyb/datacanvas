import { describe, expect, it } from "vitest";
import { createReportHTML, projectText } from "./export";
import { defaultConfig, fromRecords, restoreProject } from "./data";

function payload(html: string) {
  return JSON.parse(
    html.match(/<script id="payload" type="application\/json">([\s\S]*?)<\/script>/)![1],
  );
}
describe("Informes compartibles", () => {
  const ds = fromRecords(
    [
      { Fecha: "03/12/2026", Canal: "Web", Valor: "1,10" },
      { Fecha: "04/12/2026", Canal: "Tienda", Valor: "1,20" },
    ],
    "Informe",
  );
  it("exporta solo filas filtradas y normaliza tipos para ordenar correctamente", () => {
    const config = {
      ...defaultConfig(ds),
      dimension: "Canal",
      metric: "Valor",
      filterColumn: "Canal",
      filterValue: "Web",
    };
    const data = payload(createReportHTML(ds, config));
    expect(data.rows).toEqual([{ Fecha: "2026-12-03", Canal: "Web", Valor: 1.1 }]);
    expect(data.groups[0].value).toBe(1.1);
  });
  it("neutraliza cierres de script y etiquetas HTML en datos, título y etiquetas", () => {
    const attack = "</script><img src=x onerror=alert(1)>";
    const data = fromRecords([{ Nombre: attack, Valor: 1 }], attack);
    const html = createReportHTML(data, { ...defaultConfig(data), title: attack });
    expect(html).not.toContain("<img src=x");
    expect(html.match(/<script[ >]/g)).toHaveLength(2);
    expect(payload(html).rows[0].Nombre).toBe(attack);
    expect(html).toContain("&lt;/script&gt;");
  });
  it("mantiene el tema elegido sin modificar cadenas que parecen colores", () => {
    const data = fromRecords([{ Color: "#101114", Valor: 1 }], "Colores");
    const html = createReportHTML(data, { ...defaultConfig(data), theme: "paper" });
    expect(html).toContain("background:#f4f5f9");
    expect(html).toContain("fill:'#5667e8'");
    expect(payload(html).rows[0].Color).toBe("#101114");
  });
  it("no requiere scripts, estilos, imágenes ni fuentes remotas", () => {
    const html = createReportHTML(ds, defaultConfig(ds));
    expect(html).not.toMatch(/<(?:script|link|img)[^>]+(?:src|href)=["']https?:/);
    expect(html).not.toContain("@import");
  });
  it("el proyecto editable conserva todos los datos incluso si el informe está filtrado", () => {
    const project = restoreProject(
      projectText(ds, {
        ...defaultConfig(ds),
        filterColumn: "Canal",
        filterValue: "Web",
      }),
    );
    expect(project.dataset.rows).toHaveLength(2);
    expect(project.config.filterValue).toBe("Web");
  });
});
