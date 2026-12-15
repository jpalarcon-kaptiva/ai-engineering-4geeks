import test from "node:test";
import assert from "node:assert/strict";
import {
  createDemoData, validateDataset, validateInventoryItem, validateWarehouse, validateClient,
  validateProduct, validateOrder, validateCarrier, validateShipment, validateReturn,
  validateIncident, validateSupportTicket, filterShipments, sortShipments, findShipmentLinear,
  findShipmentBinary, createReports, getStockBySku, lowStock, costReports
} from "../dist/index.js";

const fresh = () => createDemoData();
const change = (collection, update, index=0) => {
  const data = fresh();
  data[collection][index] = {...data[collection][index],...update};
  return data;
};
const errorContains = (data, needle) => {
  const errors=validateDataset(data);
  assert.ok(errors.some(x=>x.includes(needle)),JSON.stringify(errors));
};
const assertInvalid = (validator, input, field) => {
  const errors=validator(input);
  assert.ok(errors.some(x=>x.includes(field)),JSON.stringify(errors));
};
const empty = () => Object.fromEntries(Object.keys(fresh()).map(k=>[k,[]]));
const frozen = (value) => {
  if(value!==null && typeof value==="object"){Object.values(value).forEach(frozen);Object.freeze(value);}
  return value;
};

test("all synthetic records meet structural and cross-reference constraints",()=>{
  assert.deepEqual(validateDataset(fresh()),[]);
  assert.deepEqual(validateDataset(empty()),[]);
});
test("dataset rejects null, missing collections, null records and sparse arrays",()=>{
  assert.ok(validateDataset(null).length);
  assert.ok(validateDataset({}).length);
  assert.ok(validateDataset({...fresh(), orders:[null]}).length);
  assert.ok(validateDataset({...fresh(), inventory:Array(1)}).length);
});
test("warehouse city and country mapping",()=>{
  assertInvalid(validateWarehouse,{id:"LA",city:"Zaragoza",country:"ES"},"city/country");
  assertInvalid(validateWarehouse,{id:"NY",city:"Nueva York",country:"US"},"id");
});
test("client contract date coherence and strict dates",()=>{
  assertInvalid(validateClient,{...fresh().clients[0],contractEnd:"2025-12-01T00:00:00.000Z"},"contractEnd");
  assertInvalid(validateClient,{...fresh().clients[0],contractStart:"2026-02-30T00:00:00.000Z"},"contractStart");
  assertInvalid(validateClient,{...fresh().clients[0],name:"  "},"name");
});
test("product requires SKU, owner and name",()=>{
  assertInvalid(validateProduct,{sku:"P",name:"X"},"clientId");
  errorContains(change("products",{clientId:"missing"}),"cliente inexistente");
});
test("inventory is quantity in safe nonnegative integers",()=>{
  for(const quantity of [-1,0.5,Infinity,NaN,"5",null,Number.MAX_SAFE_INTEGER+1]){
    assertInvalid(validateInventoryItem,{sku:"SKU-A01",warehouseId:"LA",quantity},"quantity");
  }
  assert.deepEqual(validateInventoryItem({sku:"SKU-A01",warehouseId:"LA",quantity:0}),[]);
  errorContains(change("inventory",{sku:"missing"}),"SKU inexistente");
});
test("order lines require positive amount, unique SKU and correct owner",()=>{
  const order=fresh().orders[0];
  assertInvalid(validateOrder,{...order,items:[]},"items");
  assertInvalid(validateOrder,{...order,items:[{sku:"SKU-A01",quantity:0}]},"quantity");
  assertInvalid(validateOrder,{...order,items:[order.items[0],order.items[0]]},"duplicado");
  assertInvalid(validateOrder,{...order,items:Array(1)},"objeto requerido");
  errorContains(change("orders",{items:[{sku:"SKU-B01",quantity:1}]}),"otro cliente");
});
test("carrier covers known markets with no duplicate or sparse entry",()=>{
  const carrier=fresh().carriers[0];
  for(const countries of [[],["CL"],["US","US"],Array(1)]){
    assertInvalid(validateCarrier,{...carrier,countries},"countries");
  }
  errorContains(change("shipments",{carrierId:"MRW"}),"mercado no cubierto");
});
test("shipment requires tracking, valid enums, positive weight and integral minor currency units",()=>{
  const shipment=fresh().shipments[0];
  for(const [field,value] of [["trackingNumber",""],["status","lost"],["urgency","overnight"],
    ["weightKg",0],["weightKg",Infinity],["costMinorUnits",0.1],["currency","CLP"]]){
    assertInvalid(validateShipment,{...shipment,[field]:value},field);
  }
});
test("shipment lifecycle verifies deliveredAt and chronological order",()=>{
  const shipment=fresh().shipments[1];
  assertInvalid(validateShipment,{...shipment,deliveredAt:undefined},"deliveredAt");
  assertInvalid(validateShipment,{...shipment,deliveredAt:"2026-11-30T00:00:00.000Z"},"deliveredAt");
  assertInvalid(validateShipment,{...shipment,status:"pending"},"deliveredAt");
  errorContains(change("shipments",{orderId:"missing"}),"pedido inexistente");
  errorContains(change("shipments",{createdAt:"2026-11-30T00:00:00.000Z"}),"fecha anterior al pedido");
});
test("cross-reference checks prevent duplicated inventory, id and tracking",()=>{
  const data=fresh();
  data.inventory.push({...data.inventory[0]});
  data.shipments.push({...data.shipments[0]});
  errorContains(data,"inventory: identificador duplicado");
  errorContains(data,"shipments: identificador duplicado");
  errorContains(data,"trackingNumber: identificador duplicado");
  errorContains(data,"shipments.orderId: identificador duplicado");
});
test("return lifecycle validates delivery, SKU membership, dates, quantity and final status",()=>{
  const record=fresh().returns[0];
  assertInvalid(validateReturn,{...record,quantity:0},"quantity");
  assertInvalid(validateReturn,{...record,status:"closed"},"resolvedAt");
  errorContains(change("returns",{requestedAt:"2026-12-01T00:00:00.000Z"}),"entrega previa");
  errorContains(change("returns",{sku:"SKU-A01"}),"SKU del pedido inexistente");
  errorContains(change("returns",{quantity:2}),"supera cantidad original");
  const data=fresh();data.returns.push({...data.returns[0],id:"RET-002"});
  errorContains(data,"supera cantidad original");
});
test("incidents cannot precede shipment and resolution must follow opening",()=>{
  assertInvalid(validateIncident,{...fresh().incidents[0],status:"resolved"},"resolvedAt");
  errorContains(change("incidents",{reportedAt:"2026-12-01T00:00:00.000Z"}),"fecha anterior al envío");
});
test("CSAT allowed 1–5 on resolved tickets, optional omitted",()=>{
  for(const score of [0,6,2.5,"5",null]) assertInvalid(validateSupportTicket,{...fresh().tickets[0],csatScore:score},"csatScore");
  assertInvalid(validateSupportTicket,{...fresh().tickets[2],csatScore:4},"csatScore");
  assert.deepEqual(validateSupportTicket(fresh().tickets[2]),[]);
});
test("filter, status, market, warehouse, carrier and weight range work with immutable data",()=>{
  const data=frozen(fresh());
  assert.deepEqual(filterShipments(data,{country:"ES",status:"delivered"}).map(x=>x.id),["SHP-002"]);
  assert.deepEqual(filterShipments(data,{minimumWeightKg:2,maximumWeightKg:4}).map(x=>x.id),["SHP-001","SHP-002"]);
  assert.deepEqual(filterShipments(data,{warehouseId:"LA",carrierId:"UPS"}).map(x=>x.id),["SHP-001","SHP-005"]);
  assert.deepEqual(filterShipments(data,{status:"pending",country:"ES"}),[]);
  assert.deepEqual(filterShipments(empty(),{}),[]);
  assert.throws(()=>filterShipments(data,{minimumWeightKg:10,maximumWeightKg:1}),RangeError);
  assert.throws(()=>filterShipments(change("inventory",{quantity:-1}),{}),TypeError);
});
test("sorting and searches: orders, duplicated weights, absent IDs and empty arrays",()=>{
  const data=frozen(fresh());
  const sorted=sortShipments(data.shipments,{field:"id",direction:"asc"});
  assert.deepEqual(sorted.map(x=>x.id),["SHP-001","SHP-002","SHP-003","SHP-004","SHP-005"]);
  assert.equal(findShipmentLinear(data.shipments,"DEMO-001"),1);
  assert.equal(findShipmentBinary(sorted,"SHP-002"),1);
  assert.equal(findShipmentLinear([], "DEMO-001"),-1);
  assert.equal(findShipmentBinary(sorted,"SHP-999"),-1);
  assert.equal(findShipmentBinary([],"SHP-001"),-1);
  assert.equal(sortShipments(data.shipments,{field:"weightKg",direction:"desc"})[0].id,"SHP-004");
  assert.equal(data.shipments[0].id,"SHP-003");
});
test("binary search key extraction is logarithmic",async()=>{
  const {binarySearchBy}=await import("../dist/index.js");
  let reads=0;
  const sorted=Array.from({length:1024},(_,i)=>({id:i}));
  assert.equal(binarySearchBy(sorted,999,x=>{reads++;return x.id;},(a,b)=>a-b),999);
  assert.ok(reads<=12, "Too many selected keys: "+reads);
});
test("inventory reports: global SKU, warehouse filter, low stock, threshold boundary",()=>{
  const items=fresh().inventory;
  assert.equal(getStockBySku(items,"SKU-A01").length,2);
  assert.equal(getStockBySku(items,"SKU-A01","LA")[0].quantity,45);
  assert.deepEqual(getStockBySku(items,"missing"),[]);
  assert.deepEqual(lowStock(items,10).map(x=>x.quantity),[8,3]);
  assert.deepEqual(lowStock(items,3),[]);
  assert.throws(()=>lowStock(items,-1),RangeError);
});
test("operational reports match independent known fixture totals and denominators",()=>{
  const data=frozen(fresh());
  const before=JSON.stringify(data);
  const result=createReports(data,10);
  assert.equal(result.ok,true);
  const r=result.report;
  assert.equal(r.shipmentCount,5);
  assert.deepEqual(r.shipmentsByStatus,{in_transit:1,delivered:2,exception:1,pending:1});
  assert.deepEqual(r.weightKg,{count:5,total:13.5,average:2.7,minimum:1,maximum:5});
  assert.deepEqual(r.inventoryUnitsBySku,{"SKU-A01":53,"SKU-B01":27});
  assert.deepEqual(r.byCountry,[
    {country:"US",shipments:3,delivered:1,onTime:1,onTimeRate:100,shipmentsWithReturns:0,returnRate:0},
    {country:"ES",shipments:2,delivered:1,onTime:0,onTimeRate:0,shipmentsWithReturns:1,returnRate:100}
  ]);
  assert.equal(r.byCarrier.find(x=>x.carrierId==="SEUR").incidents,1);
  assert.deepEqual(r.costs,[{currency:"USD",totalMinorUnits:2900,weightKg:6.5,costPerKgMinorUnits:2900/6.5},
    {currency:"EUR",totalMinorUnits:2150,weightKg:7,costPerKgMinorUnits:2150/7}]);
  assert.deepEqual(r.returnsByReason,{"Producto incorrecto":1});
  assert.deepEqual(r.csat,{count:2,total:8,average:4,minimum:3,maximum:5});
  assert.equal(JSON.stringify(data),before);
});
test("report handles empty, invalid and null data; costs never mix currencies",()=>{
  const r=createReports(empty(),10);
  assert.equal(r.ok,true);
  assert.equal(r.report.shipmentCount,0);
  assert.equal(r.report.byCountry[0].onTimeRate,null);
  assert.equal(r.report.csat.average,null);
  assert.deepEqual(r.report.costs,[]);
  assert.deepEqual(costReports([]),[]);
  assert.equal(createReports(null,10).ok,false);
  assert.equal(createReports(fresh(),-1).ok,false);
  assert.equal(createReports(change("shipments",{weightKg:0}),10).ok,false);
});
test("monetary totals beyond safe integers fail closed",()=>{
  const data=fresh();data.shipments[0].costMinorUnits=Number.MAX_SAFE_INTEGER;
  assert.equal(createReports(data,10).ok,false);
});
