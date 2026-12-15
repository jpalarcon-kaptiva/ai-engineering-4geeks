import test from "node:test";
import assert from "node:assert/strict";
import { filterBy, byField, sortBy, compareValues, groupBy } from "../dist/utils/collections.js";
import { linearSearch, binarySearch } from "../dist/utils/search.js";
import { countBy, summarize, sumBy, averageBy, minBy, maxBy } from "../dist/utils/transformations.js";

const data = Object.freeze([
  Object.freeze({ id: "S3", country: "ES", weight: 2 }),
  Object.freeze({ id: "S1", country: "US", weight: 10 }),
  Object.freeze({ id: "S2", country: "ES", weight: 5 }),
  Object.freeze({ id: "S4", country: "US", weight: 5 })
]);

test("filter uses one or multiple criteria without mutation", () => {
  assert.deepEqual(filterBy(data, v => v.country === "ES").map(v => v.id), ["S3", "S2"]);
  assert.deepEqual(filterBy(data, v => v.country === "ES", v => v.weight >= 5).map(v => v.id), ["S2"]);
  assert.notEqual(filterBy(data), data);
  assert.deepEqual(filterBy([], () => true), []);
});
test("sort asc, desc and multiple fields without mutation", () => {
  const weight = byField(v => v.weight);
  const desc = byField(v => v.weight, "desc");
  assert.deepEqual(sortBy(data, weight).map(v => v.id), ["S3", "S2", "S4", "S1"]);
  assert.deepEqual(sortBy(data, desc).map(v => v.id), ["S1", "S2", "S4", "S3"]);
  assert.deepEqual(sortBy(data, byField(v => v.country), desc).map(v => v.id), ["S2", "S3", "S1", "S4"]);
  assert.deepEqual(data.map(v => v.id), ["S3", "S1", "S2", "S4"]);
  assert.deepEqual(sortBy([], weight), []);
});
test("sort missing values last in either direction", () => {
  const input = [null, 2, undefined, 1];
  // Array.sort puts undefined last independently of its comparator.
  assert.deepEqual(sortBy(input, (a,b)=>compareValues(a,b)), [1,2,null,undefined]);
  assert.deepEqual(sortBy(input, (a,b)=>compareValues(a,b,"desc")), [2,1,null,undefined]);
  assert.throws(() => compareValues(1, "1"), TypeError);
  assert.throws(() => compareValues(NaN, 1), RangeError);
});
test("linear search handles unsorted, absent, empty and null", () => {
  assert.equal(linearSearch(data, v => v.id === "S2"), 2);
  assert.equal(linearSearch(data, v => v.id === "S0"), -1);
  assert.equal(linearSearch([], () => true), -1);
  assert.equal(linearSearch([null, 1], v => v === null), 0);
});
test("binary search returns first duplicate, endpoints and absent", () => {
  const cmp = (a,b)=>a-b;
  assert.equal(binarySearch([1,2,2,2,5], 2, cmp), 1);
  assert.equal(binarySearch([1,2,5], 1, cmp), 0);
  assert.equal(binarySearch([1,2,5], 5, cmp), 2);
  assert.equal(binarySearch([1,2,5], 3, cmp), -1);
  assert.equal(binarySearch([], 1, cmp), -1);
  assert.equal(binarySearch([5,2,1], 2, (a,b)=>b-a), 1);
  assert.equal(binarySearch([null,1], null, (a,b)=> (a??0)-(b??0)), 0);
});
test("grouping and count by category including prototype-like key", () => {
  assert.deepEqual([...countBy(data, v => v.country)], [["ES",2],["US",2]]);
  assert.deepEqual(groupBy(data, v=>v.country).get("ES").map(v=>v.id),["S3","S2"]);
  assert.equal(countBy(["__proto__"], x=>x).get("__proto__"),1);
  assert.equal(groupBy([], x=>x).size,0);
});
test("aggregation covers totals, means, extrema, empty and negative values", () => {
  assert.deepEqual(summarize(data, v=>v.weight), { count:4,total:22,average:5.5,minimum:2,maximum:10 });
  assert.equal(sumBy(data, v=>v.weight),22);
  assert.equal(averageBy(data, v=>v.weight),5.5);
  assert.equal(minBy(data, v=>v.weight),2);
  assert.equal(maxBy(data, v=>v.weight),10);
  assert.deepEqual(summarize([], x=>x),{count:0,total:0,average:null,minimum:null,maximum:null});
  assert.deepEqual(summarize([-3,-5],x=>x),{count:2,total:-8,average:-4,minimum:-5,maximum:-3});
  assert.throws(()=>summarize([Infinity],x=>x),RangeError);
});
