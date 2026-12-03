import type { Config, Dataset, Row, Theme } from "./data";
import {
  aggregate,
  filterRows,
  formatNumber,
  labelOf,
  metricValue,
  numberValue,
  dateValue,
} from "./data";
import Papa from "papaparse";

export function download(content: string, name: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const projectText = (dataset: Dataset, config: Config) =>
  JSON.stringify({ format: "datacanvas-v1", dataset, config }, null, 2);
export const exportCSV = (dataset: Dataset, rows: Row[]) =>
  download(
    "\uFEFF" +
      Papa.unparse(
        {
          fields: dataset.columns.map((c) => c.label),
          data: rows.map((r) => dataset.columns.map((c) => r[c.key])),
        },
        { escapeFormulae: true },
      ),
    "datacanvas-datos.csv",
    "text/csv;charset=utf-8",
  );
const esc = (v: unknown) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

const originalColors = [
  "#101114",
  "#f2f4f8",
  "#aeb5c5",
  "#1b1d22",
  "#30333b",
  "#262932",
  "#424753",
  "#7c8499",
  "#b9ec6b",
];
const reportPalettes: Record<Theme, string[]> = {
  graphite: originalColors,
  paper: [
    "#f4f5f9",
    "#202535",
    "#71798c",
    "#ffffff",
    "#e1e4ed",
    "#f0f2f7",
    "#c2c7d8",
    "#71798c",
    "#5667e8",
  ],
  ocean: [
    "#0b1821",
    "#e6f4f8",
    "#88a5b5",
    "#102431",
    "#25404f",
    "#17303f",
    "#426476",
    "#88a5b5",
    "#54d9d0",
  ],
  sunset: [
    "#21191b",
    "#faefec",
    "#b39ba2",
    "#2d2225",
    "#4d383e",
    "#37292d",
    "#73565e",
    "#b39ba2",
    "#ffb48c",
  ],
};
function recolor(source: string, theme: Theme) {
  return source.replace(
    /#101114|#f2f4f8|#aeb5c5|#1b1d22|#30333b|#262932|#424753|#7c8499|#b9ec6b/g,
    (color) => reportPalettes[theme][originalColors.indexOf(color)],
  );
}
function reportTheme(html: string, theme: Theme) {
  // Recolor only CSS; imported strings in the payload must remain untouched.
  return html.replace(
    /<style>([\s\S]*?)<\/style>/,
    (_, css: string) => `<style>${recolor(css, theme)}</style>`,
  );
}
export function exportHTML(dataset: Dataset, config: Config) {
  download(
    createReportHTML(dataset, config),
    "datacanvas-informe.html",
    "text/html;charset=utf-8",
  );
}

export function createReportHTML(dataset: Dataset, config: Config) {
  const rows = filterRows(dataset, config);
  const groups = aggregate(rows, config).slice(0, config.limit);
  const payload = JSON.stringify({
    groups,
    rows: rows.map((row) =>
      Object.fromEntries(
        dataset.columns.map((column) => [
          column.key,
          column.kind === "number"
            ? (numberValue(row[column.key]) ?? row[column.key])
            : column.kind === "date"
              ? (dateValue(row[column.key]) ?? row[column.key])
              : row[column.key],
        ]),
      ),
    ),
    columns: dataset.columns,
    metric: labelOf(dataset, config.metric),
    aggregation: config.aggregation,
  })
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  const script = `const data=JSON.parse(document.getElementById('payload').textContent);let mode='bar',sort=null,page=0;const size=25;const fmt=n=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}).format(n);const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text??'');return e};function draw(){const svg=document.getElementById('chart');svg.replaceChildren();if(!data.groups.length){svg.append(svgEl('text',{x:40,y:100},'Sin datos'));return}const w=1000,h=320,p=55;const values=data.groups.map(g=>g.value);const lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1;const y=v=>h-p-(v-lo)/span*(h-p*2);const step=(w-p*2)/data.groups.length;svg.append(svgEl('line',{x1:p,x2:w-p,y1:y(0),y2:y(0),stroke:'#7c8499'}));let points=[];data.groups.forEach((g,i)=>{const x=p+step*(i+.5);const v=y(g.value);const node=mode==='bar'?svgEl('rect',{x:x-step*.3,y:Math.min(v,y(0)),width:step*.6,height:Math.max(1,Math.abs(y(0)-v)),rx:4,fill:'#b9ec6b'}):svgEl('circle',{cx:x,cy:v,r:5,fill:'#b9ec6b'});node.append(svgEl('title',{},g.name+': '+fmt(g.value)));svg.append(node);points.push(x+','+v);svg.append(svgEl('text',{x,y:h-20,'text-anchor':'middle',fill:'#aeb5c5','font-size':11},g.name.length>14?g.name.slice(0,12)+'…':g.name));});if(mode==='line')svg.prepend(svgEl('polyline',{points:points.join(' '),fill:'none',stroke:'#b9ec6b','stroke-width':3}));}function svgEl(tag,attrs,text){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(text)e.textContent=text;return e}function table(){const query=document.getElementById('search').value.toLocaleLowerCase();let rows=data.rows.filter(r=>Object.values(r).some(v=>String(v??'').toLocaleLowerCase().includes(query)));if(sort)rows.sort((a,b)=>{const av=a[sort.key]??'',bv=b[sort.key]??'';return (typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv),'es',{numeric:true}))*sort.dir});const body=document.getElementById('body');body.replaceChildren();rows.slice(page*size,(page+1)*size).forEach(r=>{const tr=el('tr');data.columns.forEach(c=>tr.append(el('td',r[c.key]??'—')));body.append(tr)});document.getElementById('count').textContent=rows.length+' registros · Página '+(page+1)+' de '+Math.max(1,Math.ceil(rows.length/size));document.getElementById('prev').disabled=page===0;document.getElementById('next').disabled=(page+1)*size>=rows.length;}data.columns.forEach(c=>{const th=el('th');const b=el('button',c.label+' ↕');b.onclick=()=>{sort={key:c.key,dir:sort?.key===c.key?-sort.dir:1};page=0;table()};th.append(b);document.getElementById('head').append(th)});document.getElementById('search').oninput=()=>{page=0;table()};document.getElementById('bars').onclick=()=>{mode='bar';draw()};document.getElementById('line').onclick=()=>{mode='line';draw()};document.getElementById('prev').onclick=()=>{page--;table()};document.getElementById('next').onclick=()=>{page++;table()};document.getElementById('print').onclick=()=>window.print();draw();table();`;
  return reportTheme(
    `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(config.title)} — DataCanvas</title><style>*{box-sizing:border-box}body{margin:0;background:#101114;color:#f2f4f8;font:16px system-ui}main{max-width:1180px;margin:auto;padding:40px 24px}header{display:flex;justify-content:space-between;gap:16px}small,p{color:#aeb5c5}h1{font-size:36px;margin-bottom:8px}.kpis{display:flex;gap:16px;margin:32px 0}.card{background:#1b1d22;border:1px solid #30333b;border-radius:16px;padding:24px;flex:1}.big{font-size:32px;margin-top:12px}button,input{font:inherit;background:#262932;color:inherit;border:1px solid #424753;border-radius:8px;padding:9px 14px}button{cursor:pointer}button:disabled{opacity:.4}svg{width:100%;height:auto}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;white-space:nowrap}td,th{text-align:left;padding:14px;border-bottom:1px solid #30333b}th button{border:0;background:none;padding:0}footer{display:flex;align-items:center;justify-content:space-between;margin-top:20px;gap:10px}input{width:min(100%,360px)}@media(max-width:600px){.kpis{flex-direction:column}main{padding:24px 12px}}@media print{body{background:white;color:black}.card{background:white;border-color:#ddd}button,input{display:none}.scroll{overflow:visible}small,p{color:#555}td,th{white-space:normal}}</style><main><header><div><small>DATACANVAS / INFORME INTERACTIVO</small><h1>${esc(config.title)}</h1><p>${esc(config.subtitle)}</p></div><div><button id="print">Imprimir / PDF</button></div></header><div class="kpis"><section class="card"><small>${esc(config.aggregation === "count" ? "Recuento de registros" : labelOf(dataset, config.metric))} · ${esc({ sum: "Suma", average: "Media", count: "Recuento" }[config.aggregation])}</small><div class="big">${esc(formatNumber(metricValue(rows, config)))}</div></section><section class="card"><small>Registros filtrados</small><div class="big">${rows.length}</div></section><section class="card"><small>Grupos</small><div class="big">${aggregate(rows, config).length}</div></section></div><section class="card"><h2>${esc(labelOf(dataset, config.dimension))}</h2><p>Vista de barras y líneas · ${groups.length} de ${aggregate(rows, config).length} grupos. Pasa el cursor para ver valores. El archivo conserva los filtros al exportar.</p><button id="bars">Barras</button> <button id="line">Líneas</button><svg id="chart" viewBox="0 0 1000 320" role="img" aria-label="Gráfico del informe"></svg></section><section class="card" style="margin-top:24px"><h2>Explora los datos</h2><input id="search" type="search" placeholder="Buscar en los registros" aria-label="Buscar en los registros"><div class="scroll"><table><thead><tr id="head"></tr></thead><tbody id="body"></tbody></table></div><footer><small id="count"></small><div><button id="prev">Anterior</button> <button id="next">Siguiente</button></div></footer></section><p>Generado con DataCanvas · ${esc(dataset.name)} · Exportación autocontenida sin conexiones externas. Este archivo incluye los datos filtrados.</p></main><script id="payload" type="application/json">${payload}</script><script>${recolor(script, config.theme)}</script></html>`,
    config.theme,
  );
}
