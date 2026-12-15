// Proposed Hito 2 domain contract, not an official data dictionary.
export type Country = "US" | "ES";
export type WarehouseId = "LA" | "ZAZ";
export type Currency = "USD" | "EUR";
export type ShipmentStatus = "pending" | "in_transit" | "delivered" | "exception";
export type Urgency = "standard" | "express";
export type ReturnStatus = "requested" | "approved" | "rejected" | "received" | "closed";
export type TicketStatus = "open" | "resolved";

export interface Warehouse {
  readonly id: WarehouseId;
  readonly city: string;
  readonly country: Country;
}

export interface Client {
  readonly id: string;
  readonly name: string;
  readonly country: Country;
  readonly contractStart: string;
  readonly contractEnd: string;
}

export interface Product {
  readonly sku: string;
  readonly clientId: string;
  readonly name: string;
}

export interface InventoryItem {
  readonly sku: string;
  readonly warehouseId: WarehouseId;
  readonly quantity: number;
}

export interface OrderItem {
  readonly sku: string;
  readonly quantity: number;
}

export interface Order {
  readonly id: string;
  readonly clientId: string;
  readonly warehouseId: WarehouseId;
  readonly destinationCountry: Country;
  readonly createdAt: string;
  readonly items: readonly OrderItem[];
}

export interface Carrier {
  readonly id: string;
  readonly name: string;
  readonly countries: readonly Country[];
}

export interface Shipment {
  readonly id: string;
  readonly orderId: string;
  readonly carrierId: string;
  readonly trackingNumber: string;
  readonly status: ShipmentStatus;
  readonly urgency: Urgency;
  readonly weightKg: number;
  readonly costMinorUnits: number;
  readonly currency: Currency;
  readonly createdAt: string;
  readonly estimatedDeliveryAt: string;
  readonly deliveredAt?: string;
}

export interface ReturnRecord {
  readonly id: string;
  readonly shipmentId: string;
  readonly sku: string;
  readonly quantity: number;
  readonly reason: string;
  readonly status: ReturnStatus;
  readonly requestedAt: string;
  readonly resolvedAt?: string;
}

export interface Incident {
  readonly id: string;
  readonly shipmentId: string;
  readonly reason: string;
  readonly status: TicketStatus;
  readonly reportedAt: string;
  readonly resolvedAt?: string;
}

export interface SupportTicket {
  readonly id: string;
  readonly clientId: string;
  readonly customerType: "B2B" | "B2C";
  readonly status: TicketStatus;
  readonly createdAt: string;
  readonly resolvedAt?: string;
  readonly csatScore?: number;
}

export interface TrackFlowData {
  readonly warehouses: readonly Warehouse[];
  readonly clients: readonly Client[];
  readonly products: readonly Product[];
  readonly inventory: readonly InventoryItem[];
  readonly orders: readonly Order[];
  readonly carriers: readonly Carrier[];
  readonly shipments: readonly Shipment[];
  readonly returns: readonly ReturnRecord[];
  readonly incidents: readonly Incident[];
  readonly tickets: readonly SupportTicket[];
}
