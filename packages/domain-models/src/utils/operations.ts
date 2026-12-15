import type { Country, Order, Shipment, ShipmentStatus, TrackFlowData, WarehouseId } from "../types/models.js";
import { byField, filterBy, sortBy, type Direction, type Predicate, type Comparator } from "./collections.js";
import { binarySearchBy, linearSearch } from "./search.js";
import { validateDataset } from "./validations.js";

export interface ShipmentCriteria {
  readonly status?: ShipmentStatus;
  readonly country?: Country;
  readonly carrierId?: string;
  readonly warehouseId?: WarehouseId;
  readonly minimumWeightKg?: number;
  readonly maximumWeightKg?: number;
}
export type ShipmentSortField = "id" | "weightKg" | "status" | "estimatedDeliveryAt";
export interface ShipmentSort {
  readonly field: ShipmentSortField;
  readonly direction: Direction;
}
export function filterShipments(data: TrackFlowData, criteria: ShipmentCriteria): Shipment[] {
  const issues: string[] = validateDataset(data);
  if (issues.length > 0) throw new TypeError(issues.join("; "));
  const min: number = criteria.minimumWeightKg ?? 0;
  const max: number = criteria.maximumWeightKg ?? Number.MAX_VALUE;
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || min > max) throw new RangeError("Rango de peso inválido");
  const orders: Map<string, Order> = new Map(data.orders.map((order: Order): [string, Order] => [order.id, order]));
  const matches: Predicate<Shipment> = (item: Shipment): boolean => {
    const order: Order | undefined = orders.get(item.orderId);
    return (criteria.status === undefined || item.status === criteria.status) &&
      (criteria.country === undefined || order?.destinationCountry === criteria.country) &&
      (criteria.warehouseId === undefined || order?.warehouseId === criteria.warehouseId) &&
      (criteria.carrierId === undefined || item.carrierId === criteria.carrierId) &&
      item.weightKg >= min && item.weightKg <= max;
  };
  return filterBy(data.shipments, matches);
}
export function sortShipments(items: readonly Shipment[], ...criteria: readonly ShipmentSort[]): Shipment[] {
  return sortBy(items, ...criteria.map((criterion: ShipmentSort): Comparator<Shipment> =>
    byField((item: Shipment): string | number => item[criterion.field], criterion.direction)
  ));
}
export function findShipmentLinear(items: readonly Shipment[], id: string): number {
  return linearSearch(items, (item: Shipment): boolean => item.id === id || item.trackingNumber === id);
}
/** Input must be sorted ascending by id, consistently with compareIds. */
export function findShipmentBinary(items: readonly Shipment[], id: string): number {
  return binarySearchBy(items, id, (item: Shipment): string => item.id, (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0);
}
