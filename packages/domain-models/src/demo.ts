import { createDemoData } from "./demo-data.js";
import type { Country, Order, Shipment, ShipmentStatus, TrackFlowData, Incident } from "./types/models.js";
import { validateDataset } from "./utils/validations.js";
import { filterShipments, sortShipments, findShipmentLinear, findShipmentBinary,
  type ShipmentCriteria, type ShipmentSortField } from "./utils/operations.js";
import { createReports, type OperationsReport, type CountryReport, type CostReport, type StockSummary, type CarrierReport, type ReportResult } from "./utils/reports.js";
import type { Direction } from "./utils/collections.js";

const data: TrackFlowData = createDemoData();

function element<T extends HTMLElement>(id: string): T {
  const result: HTMLElement | null = document.getElementById(id);
  if (!result) throw new Error("Falta control: " + id);
  return result as T;
}
function format(value: number | null, decimals: number = 1): string {
  return value===null ? "N/D" : new Intl.NumberFormat("es-CL",{maximumFractionDigits:decimals}).format(value);
}
function money(minorUnits: number, currency: string): string {
  return new Intl.NumberFormat("es-CL",{style:"currency",currency}).format(minorUnits/100);
}
function labelStatus(status: ShipmentStatus): string {
  const labels: Record<ShipmentStatus,string> = {pending:"Pendiente",in_transit:"En tránsito",delivered:"Entregado",exception:"Incidencia"};
  return labels[status];
}
function value(id: string): string {
  return element<HTMLInputElement | HTMLSelectElement>(id).value;
}
function describeShipment(item: Shipment): string[] {
  const order: Order | undefined = data.orders.find((order: Order): boolean=>order.id===item.orderId);
  return [item.id,order?.destinationCountry ?? "—",item.carrierId,labelStatus(item.status),
    format(item.weightKg),money(item.costMinorUnits,item.currency)];
}
function renderRows(items: readonly Shipment[]): void {
  const body: HTMLElement = element("rows");
  body.replaceChildren();
  if (items.length===0) {
    const tr: HTMLTableRowElement = document.createElement("tr");
    const td: HTMLTableCellElement = document.createElement("td");
    td.colSpan=6;td.className="table-cell text-slate-500";td.textContent="No hay resultados";tr.append(td);body.append(tr);
  }
  for (const item of items) {
    const tr: HTMLTableRowElement = document.createElement("tr");
    tr.className="table-row";
    describeShipment(item).forEach((cell: string,index: number): void=>{
      const td: HTMLTableCellElement = document.createElement("td");
      td.className="table-cell"+(index===0?" font-semibold text-teal-800":"");
      td.textContent=cell;tr.append(td);
    });
    body.append(tr);
  }
  element("operation-message").textContent=items.length+" de "+data.shipments.length+" envíos de ejemplo.";
}
function currentCriteria(): ShipmentCriteria {
  const country: string=value("country");
  const status: string=value("status");
  const min: string=value("min");
  const max: string=value("max");
  return {...(country?{country:country as Country}:{}),...(status?{status:status as ShipmentStatus}:{}),
    ...(min?{minimumWeightKg:Number(min)}:{}),...(max?{maximumWeightKg:Number(max)}:{})};
}
function message(id: string, error: unknown): void {
  element(id).textContent=error instanceof Error?error.message:"Error de operación";
}
function renderFiltered(event: Event): void {
  event.preventDefault();
  try {
    const filtered: Shipment[]=filterShipments(data,currentCriteria());
    const sorted: Shipment[]=sortShipments(filtered,{field:value("sort") as ShipmentSortField,direction:value("direction") as Direction},{field:"id",direction:"asc"});
    renderRows(sorted);
  } catch(error: unknown){message("operation-message",error);}
}
function renderSearch(event: Event): void {
  event.preventDefault();
  const query: string=value("query").trim().toUpperCase();
  const binary: boolean=value("algorithm")==="binary";
  const items: readonly Shipment[]=binary?sortShipments(data.shipments,{field:"id",direction:"asc"}):data.shipments;
  const index: number=binary?findShipmentBinary(items,query):findShipmentLinear(items,query);
  const record: Shipment|undefined=items[index];
  element("search-result").textContent=record
    ? "Encontrado · "+describeShipment(record).join(" · ")+" · Índice "+index+" ("+(binary?"ordenado":"original")+")"
    : "No encontrado (índice −1).";
}
function appendReport(container: HTMLElement,title: string,rows: readonly string[]): void {
  const card: HTMLElement=document.createElement("section");
  card.className="rounded-lg border border-slate-200 bg-slate-50 p-3";
  const heading: HTMLElement=document.createElement("h3");heading.className="font-semibold";heading.textContent=title;card.append(heading);
  const list: HTMLUListElement=document.createElement("ul");list.className="mt-2 space-y-1 text-slate-700";
  for(const row of rows){const li:HTMLLIElement=document.createElement("li");li.textContent=row;list.append(li);}
  card.append(list);container.append(card);
}
function renderReport(): void {
  const container: HTMLElement=element("report-output");
  container.replaceChildren();
  const result: ReportResult=createReports(data,Number(value("threshold")));
  if(!result.ok){container.textContent=result.errors.join("; ");return;}
  const report: OperationsReport=result.report;
  appendReport(container,"Envíos y pesos",[
    ...Object.entries(report.shipmentsByStatus).map(([key,count]:[string,number]):string=>labelStatus(key as ShipmentStatus)+": "+count),
    "Total "+format(report.weightKg.total)+" kg · Media "+format(report.weightKg.average)+" kg",
    "Mínimo "+format(report.weightKg.minimum)+" kg · Máximo "+format(report.weightKg.maximum)+" kg"
  ]);
  appendReport(container,"Por país",report.byCountry.map((row: CountryReport):string=>
    row.country+" · "+row.shipments+" envíos · Puntualidad "+format(row.onTimeRate)+(row.onTimeRate===null?"":" %")+" · Devoluciones "+format(row.returnRate)+(row.returnRate===null?"":" %")));
  appendReport(container,"Por transportista",report.byCarrier.map((row: CarrierReport):string=>
    row.carrierId+" · "+row.shipments+" envíos · "+row.incidents+" incidencias · Puntualidad "+format(row.onTimeRate)+(row.onTimeRate===null?"":" %")));
  appendReport(container,"Coste por moneda",report.costs.map((row: CostReport):string=>row.currency+": "+money(row.totalMinorUnits,row.currency)+" · "+(row.costPerKgMinorUnits===null?"N/D":money(row.costPerKgMinorUnits,row.currency))+"/kg"));
  appendReport(container,"Stock por debajo del umbral",report.lowStock.length===0?["Sin alertas"]:report.lowStock.map((row: StockSummary):string=>row.sku+" · "+row.warehouseId+" · "+row.quantity+" unidades"));
  appendReport(container,"Inventario por SKU",Object.entries(report.inventoryUnitsBySku).map(([sku,quantity]:[string,number]):string=>sku+": "+quantity+" unidades"));
  appendReport(container,"Devoluciones y satisfacción",[
    ...Object.entries(report.returnsByReason).map(([reason,count]:[string,number]):string=>reason+": "+count),
    "CSAT promedio: "+format(report.csat.average)+" / 5 ("+report.csat.count+" respuestas)"
  ]);
  element("kpi-total").textContent=String(report.shipmentCount);
  element("kpi-delivered").textContent=String(report.shipmentsByStatus.delivered??0);
  element("kpi-incidents").textContent=String(new Set(data.incidents.map((x: Incident):string=>x.shipmentId)).size);
  element("kpi-csat").textContent=format(report.csat.average)+" / 5";
}
element("filter-form").addEventListener("submit",renderFiltered);
element("reset").addEventListener("click",():void=>{
  HTMLFormElement.prototype.reset.call(element<HTMLFormElement>("filter-form"));
  renderRows(data.shipments);
});
element("validate").addEventListener("click",():void=>{
  const issues: string[]=validateDataset(data);
  element("operation-message").textContent=issues.length===0?"Validación correcta: todos los registros de ejemplo cumplen el contrato propuesto.":issues.join("; ");
});
element("search-form").addEventListener("submit",renderSearch);
element("report-form").addEventListener("submit",(event: Event):void=>{event.preventDefault();renderReport();});
renderRows(data.shipments);
renderReport();
