import type { Country, Currency, InventoryItem, Order, Shipment, ShipmentStatus, TrackFlowData,
  ReturnRecord, SupportTicket, Incident, WarehouseId, Carrier } from "../types/models.js";
import { groupBy } from "./collections.js";
import { countBy, summarize, type NumericSummary } from "./transformations.js";
import { validateDataset } from "./validations.js";

export interface StockSummary {
  readonly sku: string;
  readonly warehouseId: WarehouseId;
  readonly quantity: number;
}
export interface CountryReport {
  readonly country: Country;
  readonly shipments: number;
  readonly delivered: number;
  readonly onTime: number;
  readonly onTimeRate: number | null;
  readonly shipmentsWithReturns: number;
  readonly returnRate: number | null;
}
export interface CarrierReport {
  readonly carrierId: string;
  readonly shipments: number;
  readonly delivered: number;
  readonly onTimeRate: number | null;
  readonly incidents: number;
}
export interface CostReport {
  readonly currency: Currency;
  readonly totalMinorUnits: number;
  readonly weightKg: number;
  readonly costPerKgMinorUnits: number | null;
}
export interface OperationsReport {
  readonly shipmentCount: number;
  readonly shipmentsByStatus: Record<string, number>;
  readonly weightKg: NumericSummary;
  readonly inventoryUnitsBySku: Record<string, number>;
  readonly lowStock: readonly StockSummary[];
  readonly byCountry: readonly CountryReport[];
  readonly byCarrier: readonly CarrierReport[];
  readonly costs: readonly CostReport[];
  readonly returnsByReason: Record<string, number>;
  readonly csat: NumericSummary;
}
export type ReportResult = { readonly ok: true; readonly report: OperationsReport } |
  { readonly ok: false; readonly errors: readonly string[] };

function rate(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : 100 * numerator / denominator;
}
function delivered(items: readonly Shipment[]): Shipment[] {
  return items.filter((item: Shipment): boolean => item.status === "delivered");
}
function onTime(items: readonly Shipment[]): Shipment[] {
  return delivered(items).filter((item: Shipment): boolean =>
    item.deliveredAt !== undefined && item.deliveredAt <= item.estimatedDeliveryAt
  );
}
function relevantReturns(records: readonly ReturnRecord[]): ReturnRecord[] {
  return records.filter((record: ReturnRecord): boolean =>
    record.status === "approved" || record.status === "received" || record.status === "closed"
  );
}
export function getStockBySku(items: readonly InventoryItem[], sku: string, warehouseId?: WarehouseId): StockSummary[] {
  return items.filter((item: InventoryItem): boolean =>
    item.sku === sku && (warehouseId === undefined || item.warehouseId === warehouseId)
  ).map((item: InventoryItem): StockSummary => ({...item}));
}
export function lowStock(items: readonly InventoryItem[], threshold: number): StockSummary[] {
  if (!Number.isSafeInteger(threshold) || threshold < 0) throw new RangeError("Umbral inválido");
  return items.filter((item: InventoryItem): boolean => item.quantity < threshold)
    .map((item: InventoryItem): StockSummary => ({...item}));
}
export function inventoryTotals(items: readonly InventoryItem[]): Record<string, number> {
  const groups: Map<string, InventoryItem[]> = groupBy(items, (item: InventoryItem): string=>item.sku);
  return Object.fromEntries([...groups].map(([sku, records]: [string,InventoryItem[]]): [string,number] =>
    [sku,summarize(records,(item: InventoryItem): number=>item.quantity).total]
  ));
}
export function countryReports(data: TrackFlowData): CountryReport[] {
  const orders: Map<string, Order> = new Map(data.orders.map((order: Order): [string,Order]=>[order.id,order]));
  const countries: readonly Country[] = ["US","ES"];
  const returnShipments: Set<string> = new Set(relevantReturns(data.returns).map((record: ReturnRecord): string=>record.shipmentId));
  return countries.map((country: Country): CountryReport => {
    const shipments: Shipment[] = data.shipments.filter((item: Shipment): boolean=>orders.get(item.orderId)?.destinationCountry===country);
    const completed: Shipment[] = delivered(shipments);
    const punctual: number = onTime(shipments).length;
    const returned: number = completed.filter((item: Shipment): boolean=>returnShipments.has(item.id)).length;
    return {
      country, shipments: shipments.length, delivered: completed.length, onTime: punctual,
      onTimeRate: rate(punctual,completed.length), shipmentsWithReturns: returned, returnRate: rate(returned,completed.length)
    };
  });
}
export function carrierReports(data: TrackFlowData): CarrierReport[] {
  return data.carriers.map((carrier: Carrier): CarrierReport => {
    const items: Shipment[] = data.shipments.filter((item: Shipment): boolean=>item.carrierId===carrier.id);
    const ids: Set<string> = new Set(items.map((item: Shipment): string=>item.id));
    const completed: number = delivered(items).length;
    return { carrierId: carrier.id, shipments: items.length, delivered: completed,
      onTimeRate: rate(onTime(items).length, completed),
      incidents: data.incidents.filter((incident: Incident): boolean=>ids.has(incident.shipmentId)).length
    };
  });
}
export function costReports(items: readonly Shipment[]): CostReport[] {
  const groups: Map<Currency,Shipment[]> = groupBy(items,(item: Shipment): Currency=>item.currency);
  return [...groups].map(([currency, shipments]: [Currency,Shipment[]]): CostReport => {
    const totalMinorUnits: number = summarize(shipments,(item: Shipment): number=>item.costMinorUnits).total;
    if (!Number.isSafeInteger(totalMinorUnits)) throw new RangeError("Total monetario fuera de rango seguro");
    const weightKg: number = summarize(shipments,(item: Shipment): number=>item.weightKg).total;
    return {currency,totalMinorUnits,weightKg,costPerKgMinorUnits:weightKg===0?null:totalMinorUnits/weightKg};
  });
}
export function createReports(data: unknown, lowStockThreshold: number): ReportResult {
  const errors: string[] = validateDataset(data);
  if (!Number.isSafeInteger(lowStockThreshold) || lowStockThreshold < 0) errors.push("lowStockThreshold: entero no negativo");
  if (errors.length > 0) return {ok:false,errors};
  const checked: TrackFlowData = data as TrackFlowData;
  const scored: number[] = checked.tickets.flatMap((item: SupportTicket): number[]=>item.csatScore===undefined?[]:[item.csatScore]);
  try {
    const report: OperationsReport = {
      shipmentCount: checked.shipments.length,
      shipmentsByStatus: Object.fromEntries(countBy(checked.shipments,(item: Shipment): ShipmentStatus=>item.status)),
      weightKg: summarize(checked.shipments,(item: Shipment): number=>item.weightKg),
      inventoryUnitsBySku: inventoryTotals(checked.inventory),
      lowStock: lowStock(checked.inventory,lowStockThreshold),
      byCountry: countryReports(checked),
      byCarrier: carrierReports(checked),
      costs: costReports(checked.shipments),
      returnsByReason: Object.fromEntries(countBy(checked.returns,(item: ReturnRecord): string=>item.reason)),
      csat: summarize(scored,(score: number): number=>score)
    };
    return {ok:true,report};
  } catch (error: unknown) {
    if (error instanceof RangeError) return {ok:false,errors:[error.message]};
    throw error;
  }
}
