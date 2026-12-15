import type { TrackFlowData } from "./types/models.js";

// Synthetic records: no real customer, shipment, cost or performance data.
export function createDemoData(): TrackFlowData {
  return {
    warehouses: [
      {id:"LA",city:"Los Ángeles",country:"US"},
      {id:"ZAZ",city:"Zaragoza",country:"ES"}
    ],
    clients: [
      {id:"C-001",name:"Marca ficticia A",country:"US",contractStart:"2026-01-01T00:00:00.000Z",contractEnd:"2027-01-01T00:00:00.000Z"},
      {id:"C-002",name:"Marca ficticia B",country:"ES",contractStart:"2026-02-01T00:00:00.000Z",contractEnd:"2027-02-01T00:00:00.000Z"}
    ],
    products: [
      {sku:"SKU-A01",clientId:"C-001",name:"Mochila de demostración"},
      {sku:"SKU-B01",clientId:"C-002",name:"Accesorio de demostración"}
    ],
    inventory:[
      {sku:"SKU-A01",warehouseId:"LA",quantity:45},
      {sku:"SKU-A01",warehouseId:"ZAZ",quantity:8},
      {sku:"SKU-B01",warehouseId:"ZAZ",quantity:3},
      {sku:"SKU-B01",warehouseId:"LA",quantity:24}
    ],
    orders:[
      {id:"ORD-001",clientId:"C-001",warehouseId:"LA",destinationCountry:"US",createdAt:"2026-12-01T09:00:00.000Z",items:[{sku:"SKU-A01",quantity:2}]},
      {id:"ORD-002",clientId:"C-002",warehouseId:"ZAZ",destinationCountry:"ES",createdAt:"2026-12-01T10:00:00.000Z",items:[{sku:"SKU-B01",quantity:1}]},
      {id:"ORD-003",clientId:"C-001",warehouseId:"LA",destinationCountry:"US",createdAt:"2026-12-02T10:00:00.000Z",items:[{sku:"SKU-A01",quantity:1}]},
      {id:"ORD-004",clientId:"C-002",warehouseId:"ZAZ",destinationCountry:"ES",createdAt:"2026-12-03T10:00:00.000Z",items:[{sku:"SKU-B01",quantity:4}]},
      {id:"ORD-005",clientId:"C-001",warehouseId:"LA",destinationCountry:"US",createdAt:"2026-12-04T10:00:00.000Z",items:[{sku:"SKU-A01",quantity:1}]}
    ],
    carriers:[
      {id:"UPS",name:"UPS",countries:["US"]},
      {id:"FEDEX",name:"FedEx",countries:["US"]},
      {id:"MRW",name:"MRW",countries:["ES"]},
      {id:"SEUR",name:"SEUR",countries:["ES"]}
    ],
    shipments:[
      {id:"SHP-003",orderId:"ORD-003",carrierId:"FEDEX",trackingNumber:"DEMO-003",status:"in_transit",urgency:"standard",weightKg:1.5,costMinorUnits:800,currency:"USD",createdAt:"2026-12-02T11:00:00.000Z",estimatedDeliveryAt:"2026-12-16T18:00:00.000Z"},
      {id:"SHP-001",orderId:"ORD-001",carrierId:"UPS",trackingNumber:"DEMO-001",status:"delivered",urgency:"express",weightKg:4,costMinorUnits:1500,currency:"USD",createdAt:"2026-12-01T10:00:00.000Z",estimatedDeliveryAt:"2026-12-04T18:00:00.000Z",deliveredAt:"2026-12-03T15:00:00.000Z"},
      {id:"SHP-004",orderId:"ORD-004",carrierId:"SEUR",trackingNumber:"DEMO-004",status:"exception",urgency:"express",weightKg:5,costMinorUnits:1250,currency:"EUR",createdAt:"2026-12-03T11:00:00.000Z",estimatedDeliveryAt:"2026-12-05T18:00:00.000Z"},
      {id:"SHP-002",orderId:"ORD-002",carrierId:"MRW",trackingNumber:"DEMO-002",status:"delivered",urgency:"standard",weightKg:2,costMinorUnits:900,currency:"EUR",createdAt:"2026-12-01T11:00:00.000Z",estimatedDeliveryAt:"2026-12-04T18:00:00.000Z",deliveredAt:"2026-12-05T09:00:00.000Z"},
      {id:"SHP-005",orderId:"ORD-005",carrierId:"UPS",trackingNumber:"DEMO-005",status:"pending",urgency:"standard",weightKg:1,costMinorUnits:600,currency:"USD",createdAt:"2026-12-04T11:00:00.000Z",estimatedDeliveryAt:"2026-12-18T18:00:00.000Z"}
    ],
    returns:[
      {id:"RET-001",shipmentId:"SHP-002",sku:"SKU-B01",quantity:1,reason:"Producto incorrecto",status:"approved",requestedAt:"2026-12-06T10:00:00.000Z"}
    ],
    incidents:[
      {id:"INC-001",shipmentId:"SHP-004",reason:"Entrega fallida",status:"open",reportedAt:"2026-12-05T15:00:00.000Z"}
    ],
    tickets:[
      {id:"TIC-001",clientId:"C-001",customerType:"B2B",status:"resolved",createdAt:"2026-12-06T08:00:00.000Z",resolvedAt:"2026-12-06T10:00:00.000Z",csatScore:5},
      {id:"TIC-002",clientId:"C-002",customerType:"B2C",status:"resolved",createdAt:"2026-12-06T08:00:00.000Z",resolvedAt:"2026-12-06T10:00:00.000Z",csatScore:3},
      {id:"TIC-003",clientId:"C-002",customerType:"B2B",status:"open",createdAt:"2026-12-07T08:00:00.000Z"}
    ]
  };
}
