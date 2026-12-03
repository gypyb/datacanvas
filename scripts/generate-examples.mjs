import * as XLSX from "xlsx";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../public/examples/", import.meta.url);
mkdirSync(root, { recursive: true });
const business = XLSX.read(readFileSync(new URL("negocio.csv", root)), {
  type: "buffer",
  raw: true,
});
const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(book, business.Sheets[business.SheetNames[0]], "Negocio");
const rows = JSON.parse(readFileSync(new URL("marketing.json", root), "utf8")).datos;
XLSX.utils.book_append_sheet(
  book,
  XLSX.utils.json_to_sheet(
    rows.map((r) => ({
      Fecha: r.fecha,
      Canal: r.canal.nombre,
      Tipo: r.canal.tipo,
      Visitas: r.visitas,
      Conversiones: r.conversiones,
    })),
  ),
  "Marketing",
);
writeFileSync(
  fileURLToPath(new URL("ejemplo.xlsx", root)),
  XLSX.write(book, { type: "buffer", bookType: "xlsx" }),
);
console.log("Ejemplo XLSX con hojas Negocio y Marketing generado.");
