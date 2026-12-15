import type { TrackFlowData, Warehouse, Client, Product, InventoryItem, Order, Carrier,
  Shipment, ReturnRecord, Incident, SupportTicket, OrderItem } from "../types/models.js";

type RecordData = Record<string, unknown>;
type Validator = (value: unknown) => string[];

function isRecord(value: unknown): value is RecordData {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
function oneOf(value: unknown, choices: readonly string[]): boolean {
  return typeof value === "string" && choices.includes(value);
}
function whole(value: unknown, minimum: number): boolean {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;
}
function positive(value: unknown): boolean {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}
function timestamp(value: unknown): value is string {
  // Canonical UTC ISO timestamp with seconds and milliseconds; roundtrip catches invalid calendar dates.
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const date: Date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}
function requireFields(data: RecordData, fields: readonly string[], issues: string[]): void {
  for (const field of fields) if (!nonempty(data[field])) issues.push(field + ": texto obligatorio");
}
function requireTimestamp(data: RecordData, field: string, issues: string[]): void {
  if (!timestamp(data[field])) issues.push(field + ": fecha UTC ISO válida obligatoria");
}
function validateChronology(data: RecordData, start: string, end: string, issues: string[]): void {
  const a: unknown = data[start];
  const b: unknown = data[end];
  if (timestamp(a) && timestamp(b) && b < a) issues.push(end + ": anterior a " + start);
}
function optionalTimestamp(data: RecordData, field: string, issues: string[]): void {
  if (data[field] !== undefined) requireTimestamp(data, field, issues);
}
function validateResolution(data: RecordData, start: string, issues: string[]): void {
  requireTimestamp(data, start, issues);
  optionalTimestamp(data, "resolvedAt", issues);
  validateChronology(data, start, "resolvedAt", issues);
  if (!oneOf(data.status, ["open", "resolved"])) issues.push("status: estado inválido");
  if (data.status === "resolved" && !timestamp(data.resolvedAt)) issues.push("resolvedAt: obligatorio al resolver");
  if (data.status === "open" && data.resolvedAt !== undefined) issues.push("resolvedAt: no corresponde a abierto");
}
export function validateWarehouse(value: unknown): string[] {
  if (!isRecord(value)) return ["warehouse: objeto requerido"];
  const issues: string[] = [];
  if (!oneOf(value.id, ["LA", "ZAZ"])) issues.push("id: almacén inválido");
  requireFields(value, ["city"], issues);
  if (value.id === "LA" && (value.country !== "US" || value.city !== "Los Ángeles") ||
      value.id === "ZAZ" && (value.country !== "ES" || value.city !== "Zaragoza")) {
    issues.push("city/country: combinación incompatible con el almacén");
  }
  return issues;
}
export function validateClient(value: unknown): string[] {
  if (!isRecord(value)) return ["client: objeto requerido"];
  const issues: string[] = [];
  requireFields(value, ["id", "name"], issues);
  if (!oneOf(value.country, ["US", "ES"])) issues.push("country: mercado inválido");
  requireTimestamp(value, "contractStart", issues);
  requireTimestamp(value, "contractEnd", issues);
  validateChronology(value, "contractStart", "contractEnd", issues);
  if (value.contractStart === value.contractEnd) issues.push("contractEnd: debe ser posterior");
  return issues;
}
export function validateProduct(value: unknown): string[] {
  if (!isRecord(value)) return ["product: objeto requerido"];
  const issues: string[] = [];
  requireFields(value, ["sku", "clientId", "name"], issues);
  return issues;
}
export function validateInventoryItem(value: unknown): string[] {
  if (!isRecord(value)) return ["inventory: objeto requerido"];
  const issues: string[] = [];
  requireFields(value, ["sku"], issues);
  if (!oneOf(value.warehouseId, ["LA", "ZAZ"])) issues.push("warehouseId: almacén inválido");
  if (!whole(value.quantity, 0)) issues.push("quantity: entero no negativo");
  return issues;
}
export function validateOrderItem(value: unknown): string[] {
  if (!isRecord(value)) return ["item: objeto requerido"];
  const issues: string[] = [];
  requireFields(value, ["sku"], issues);
  if (!whole(value.quantity, 1)) issues.push("quantity: entero positivo");
  return issues;
}
export function validateOrder(value: unknown): string[] {
  if (!isRecord(value)) return ["order: objeto requerido"];
  const issues: string[] = [];
  requireFields(value, ["id", "clientId"], issues);
  if (!oneOf(value.warehouseId, ["LA", "ZAZ"])) issues.push("warehouseId: almacén inválido");
  if (!oneOf(value.destinationCountry, ["US", "ES"])) issues.push("destinationCountry: mercado inválido");
  requireTimestamp(value, "createdAt", issues);
  if (!Array.isArray(value.items) || value.items.length === 0) issues.push("items: colección no vacía");
  else {
    const items: unknown[] = value.items;
    const seen: Set<string> = new Set<string>();
    Array.from(items).forEach((item: unknown, index: number): void => {
      for (const issue of validateOrderItem(item)) issues.push("items[" + index + "]." + issue);
      if (isRecord(item) && nonempty(item.sku)) {
        if (seen.has(item.sku)) issues.push("items[" + index + "].sku: duplicado");
        seen.add(item.sku);
      }
    });
  }
  return issues;
}
export function validateCarrier(value: unknown): string[] {
  if (!isRecord(value)) return ["carrier: objeto requerido"];
  const issues: string[] = [];
  requireFields(value, ["id", "name"], issues);
  if (!Array.isArray(value.countries) || value.countries.length === 0 ||
      !Array.from(value.countries).every((country: unknown): boolean => oneOf(country, ["US","ES"]))) {
    issues.push("countries: mercados válidos requeridos");
  } else if (new Set<unknown>(value.countries).size !== value.countries.length) {
    issues.push("countries: mercados duplicados");
  }
  return issues;
}
export function validateShipment(value: unknown): string[] {
  if (!isRecord(value)) return ["shipment: objeto requerido"];
  const issues: string[] = [];
  requireFields(value, ["id", "orderId", "carrierId", "trackingNumber"], issues);
  if (!oneOf(value.status, ["pending","in_transit","delivered","exception"])) issues.push("status: estado inválido");
  if (!oneOf(value.urgency, ["standard","express"])) issues.push("urgency: urgencia inválida");
  if (!positive(value.weightKg)) issues.push("weightKg: número positivo finito");
  if (!whole(value.costMinorUnits, 0)) issues.push("costMinorUnits: entero no negativo");
  if (!oneOf(value.currency, ["USD","EUR"])) issues.push("currency: moneda inválida");
  requireTimestamp(value, "createdAt", issues);
  requireTimestamp(value, "estimatedDeliveryAt", issues);
  optionalTimestamp(value, "deliveredAt", issues);
  validateChronology(value, "createdAt", "estimatedDeliveryAt", issues);
  validateChronology(value, "createdAt", "deliveredAt", issues);
  if (value.status === "delivered" && !timestamp(value.deliveredAt)) issues.push("deliveredAt: obligatorio para entregado");
  if (value.status !== "delivered" && value.deliveredAt !== undefined) issues.push("deliveredAt: requiere estado entregado");
  return issues;
}
export function validateReturn(value: unknown): string[] {
  if (!isRecord(value)) return ["return: objeto requerido"];
  const issues: string[] = [];
  requireFields(value, ["id","shipmentId","sku","reason"], issues);
  if (!whole(value.quantity, 1)) issues.push("quantity: entero positivo");
  if (!oneOf(value.status, ["requested","approved","rejected","received","closed"])) issues.push("status: estado inválido");
  requireTimestamp(value, "requestedAt", issues);
  optionalTimestamp(value, "resolvedAt", issues);
  validateChronology(value, "requestedAt", "resolvedAt", issues);
  if (oneOf(value.status, ["rejected","closed"]) && !timestamp(value.resolvedAt)) issues.push("resolvedAt: obligatorio al finalizar");
  if (!oneOf(value.status, ["rejected","closed"]) && value.resolvedAt !== undefined) issues.push("resolvedAt: solo para estado final");
  return issues;
}
export function validateIncident(value: unknown): string[] {
  if (!isRecord(value)) return ["incident: objeto requerido"];
  const issues: string[] = [];
  requireFields(value, ["id","shipmentId","reason"], issues);
  validateResolution(value, "reportedAt", issues);
  return issues;
}
export function validateSupportTicket(value: unknown): string[] {
  if (!isRecord(value)) return ["ticket: objeto requerido"];
  const issues: string[] = [];
  requireFields(value, ["id","clientId"], issues);
  if (!oneOf(value.customerType, ["B2B","B2C"])) issues.push("customerType: tipo inválido");
  validateResolution(value, "createdAt", issues);
  if (value.csatScore !== undefined &&
      (!whole(value.csatScore, 1) || Number(value.csatScore) > 5 || value.status !== "resolved")) {
    issues.push("csatScore: entero de 1 a 5 para ticket resuelto");
  }
  return issues;
}

function unique<T>(items: readonly T[], select: (item: T) => string, path: string, issues: string[]): void {
  const seen: Set<string> = new Set<string>();
  for (const item of items) {
    const key: string = select(item);
    if (seen.has(key)) issues.push(path + ": identificador duplicado " + key);
    seen.add(key);
  }
}

/** Validate incoming collections, then verify links using the same data set. */
export function validateDataset(value: unknown): string[] {
  if (!isRecord(value)) return ["dataset: objeto requerido"];
  const issues: string[] = [];
  const validators: Readonly<Record<keyof TrackFlowData, Validator>> = {
    warehouses: validateWarehouse, clients: validateClient, products: validateProduct,
    inventory: validateInventoryItem, orders: validateOrder, carriers: validateCarrier,
    shipments: validateShipment, returns: validateReturn, incidents: validateIncident,
    tickets: validateSupportTicket
  };
  for (const [field, validate] of Object.entries(validators)) {
    const records: unknown = value[field];
    if (!Array.isArray(records)) issues.push(field + ": colección requerida");
    else Array.from(records).forEach((record: unknown, index: number): void => {
      for (const issue of validate(record)) issues.push(field + "[" + index + "]." + issue);
    });
  }
  if (issues.length > 0) return issues;
  // Every required field and element has passed its structural validator.
  const data: TrackFlowData = value as unknown as TrackFlowData;
  unique(data.warehouses,(x: Warehouse): string=>x.id,"warehouses",issues);
  unique(data.clients,(x: Client): string=>x.id,"clients",issues);
  unique(data.products,(x: Product): string=>x.sku,"products",issues);
  unique(data.inventory,(x: InventoryItem): string=>JSON.stringify([x.sku,x.warehouseId]),"inventory",issues);
  unique(data.orders,(x: Order): string=>x.id,"orders",issues);
  unique(data.carriers,(x: Carrier): string=>x.id,"carriers",issues);
  unique(data.shipments,(x: Shipment): string=>x.id,"shipments",issues);
  unique(data.shipments,(x: Shipment): string=>JSON.stringify([x.carrierId,x.trackingNumber]),"trackingNumber",issues);
  unique(data.returns,(x: ReturnRecord): string=>x.id,"returns",issues);
  unique(data.incidents,(x: Incident): string=>x.id,"incidents",issues);
  unique(data.tickets,(x: SupportTicket): string=>x.id,"tickets",issues);
  // Scope of first iteration: SKU globally unique; one shipment per order.
  unique(data.shipments,(x: Shipment): string=>x.orderId,"shipments.orderId",issues);

  const clients: Map<string, Client> = new Map(data.clients.map((x: Client): [string,Client]=>[x.id,x]));
  const products: Map<string, Product> = new Map(data.products.map((x: Product): [string,Product]=>[x.sku,x]));
  const warehouses: Set<WarehouseIdLike> = new Set(data.warehouses.map((x: Warehouse): WarehouseIdLike=>x.id));
  const orders: Map<string, Order> = new Map(data.orders.map((x: Order): [string,Order]=>[x.id,x]));
  const shipments: Map<string, Shipment> = new Map(data.shipments.map((x: Shipment): [string,Shipment]=>[x.id,x]));
  const carriers: Map<string, Carrier> = new Map(data.carriers.map((x: Carrier): [string,Carrier]=>[x.id,x]));

  for (const product of data.products) if (!clients.has(product.clientId)) issues.push("products." + product.sku + ": cliente inexistente");
  for (const item of data.inventory) {
    if (!products.has(item.sku)) issues.push("inventory." + item.sku + ": SKU inexistente");
    if (!warehouses.has(item.warehouseId)) issues.push("inventory." + item.sku + ": almacén inexistente");
  }
  for (const order of data.orders) {
    if (!clients.has(order.clientId)) issues.push("orders." + order.id + ": cliente inexistente");
    if (!warehouses.has(order.warehouseId)) issues.push("orders." + order.id + ": almacén inexistente");
    for (const item of order.items) {
      if (products.get(item.sku)?.clientId !== order.clientId) issues.push("orders." + order.id + ": SKU inexistente o de otro cliente");
    }
  }
  for (const shipment of data.shipments) {
    const order: Order | undefined = orders.get(shipment.orderId);
    const carrier: Carrier | undefined = carriers.get(shipment.carrierId);
    if (!order) issues.push("shipments." + shipment.id + ": pedido inexistente");
    if (!carrier) issues.push("shipments." + shipment.id + ": transportista inexistente");
    if (order && carrier && !carrier.countries.includes(order.destinationCountry)) issues.push("shipments." + shipment.id + ": mercado no cubierto");
    if (order && shipment.createdAt < order.createdAt) issues.push("shipments." + shipment.id + ": fecha anterior al pedido");
  }
  const returned: Map<string,number> = new Map<string,number>();
  for (const record of data.returns) {
    const shipment: Shipment | undefined = shipments.get(record.shipmentId);
    const item: OrderItem | undefined = shipment && orders.get(shipment.orderId)?.items.find((x: OrderItem): boolean=>x.sku === record.sku);
    if (!shipment || !item) issues.push("returns." + record.id + ": envío o SKU del pedido inexistente");
    else {
      if (shipment.status !== "delivered" || !shipment.deliveredAt || record.requestedAt < shipment.deliveredAt) {
        issues.push("returns." + record.id + ": requiere entrega previa");
      }
      if (record.status !== "rejected") {
        const key: string = JSON.stringify([record.shipmentId,record.sku]);
        const quantity: number = (returned.get(key) ?? 0) + record.quantity;
        returned.set(key,quantity);
        if (quantity > item.quantity) issues.push("returns." + record.id + ": supera cantidad original");
      } else if (record.quantity > item.quantity) issues.push("returns." + record.id + ": supera cantidad original");
    }
  }
  for (const incident of data.incidents) {
    const shipment: Shipment | undefined = shipments.get(incident.shipmentId);
    if (!shipment) issues.push("incidents." + incident.id + ": envío inexistente");
    else if (incident.reportedAt < shipment.createdAt) issues.push("incidents." + incident.id + ": fecha anterior al envío");
  }
  for (const ticket of data.tickets) if (!clients.has(ticket.clientId)) issues.push("tickets." + ticket.id + ": cliente inexistente");
  return issues;
}

type WarehouseIdLike = Warehouse["id"];
