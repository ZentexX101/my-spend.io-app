// Exercises report arithmetic and date/group boundaries without native UI or packages.
/* global __dirname */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const ts = require("typescript");
const cache = new Map();
function load(relativePath) {
  const filename = path.resolve(__dirname, "..", relativePath);
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = { exports: {} };
  cache.set(filename, module);
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const localRequire = (name) =>
    name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name);
  new vm.Script("(function(require,module,exports){" + code + "\n})", {
    filename,
  }).runInThisContext()(localRequire, module, module.exports);
  return module.exports;
}

const {
  buildProductReportSummary: summary,
  buildProductReportCategories: categories,
  buildProductReportLists: lists,
  filterProductReportEntries: filter,
  productReportDays: days,
  formatProductWarranty: duration,
} = load("utils/productReports.ts");
const today = "2026-11-15";
function entry(id, options = {}) {
  const {
    start = today,
    end = "2027-11-15",
    category = "electronics",
    name = id,
    price = 100,
  } = options;
  return {
    id,
    name,
    price,
    category: { id: category, name: category },
    warrantyStartDate: start,
    warrantyEndDate: end,
    createdAt: 1,
    shopDetails: "Shop",
    paymentMethod: "Cash",
    cardLastDigits: "",
    addToExpense: false,
    documents: { invoice: null, product: null },
    alert: { kind: null },
  };
}
test("summary counts products/categories rather than prices and has honest empty values", () => {
  const result = summary(
    [
      entry("a", { price: 5000 }),
      entry("b"),
      entry("c", { category: "home-appliances" }),
    ],
    today,
  );
  assert.equal(result.total, 3);
  assert.equal(result.categories, 2);
  assert.equal(result.topCategory.id, "electronics");
  assert.deepEqual(summary([], today), {
    total: 0,
    categories: 0,
    topCategory: null,
  });
});
test("7-day grouping includes exact boundaries and computes count shares", () => {
  const rows = categories(
    [
      entry("a"),
      entry("b", { start: "2026-11-09" }),
      entry("c", { category: "home-appliances" }),
      entry("outside", { start: "2026-11-08" }),
    ],
    "7",
    today,
  );
  assert.equal(rows[0].amount, 2);
  assert.ok(Math.abs(rows[0].percent - 200 / 3) < 0.0001);
  assert.equal(rows[1].amount, 1);
  assert.equal(
    rows.reduce((sum, row) => sum + row.amount, 0),
    3,
  );
});
test("independent ranges do not alter all-time summary", () => {
  const input = [
    entry("now"),
    entry("older", { start: "2026-11-01", category: "computers" }),
  ];
  assert.equal(categories(input, "7", today).length, 1);
  assert.equal(categories(input, "15", today).length, 2);
  assert.equal(summary(input, today).total, 2);
});
test("invalid/future starts and invalid prices are excluded", () => {
  const input = [
    entry("ok"),
    entry("future", { start: "2026-11-16" }),
    entry("bad", { start: "2026-02-30" }),
    entry("zero", { price: 0 }),
    entry("negative", { price: -1 }),
    entry("nan", { price: NaN }),
    entry("infinite", { price: Infinity }),
  ];
  assert.deepEqual(
    filter(input, "lifetime", today).map((x) => x.id),
    ["ok"],
  );
  assert.equal(summary(input, "invalid").total, 0);
});
test("expiring warranties include today and day30, excluding expired/day31/malformed/reversed", () => {
  const input = [
    entry("today", { end: today }),
    entry("day30", { end: "2026-12-15" }),
    entry("day31", { end: "2026-12-16" }),
    entry("expired", { start: "2026-11-01", end: "2026-11-14" }),
    entry("bad", { end: "oops" }),
    entry("reversed", { start: "2026-11-10", end: "2026-11-09" }),
  ];
  assert.deepEqual(
    lists(input, today, "7", "7").soon.map((x) => x.id),
    ["today", "day30"],
  );
});
test("oldest ranking sorts start dates ascending and uses its own range", () => {
  const input = [
    entry("new"),
    entry("earliest", { start: "2026-10-01" }),
    entry("middle", { start: "2026-11-09" }),
  ];
  assert.deepEqual(
    lists(input, today, "7", "lifetime").oldest.map((x) => x.id),
    ["middle", "new"],
  );
  assert.deepEqual(
    lists(input, today, "lifetime", "7").oldest.map((x) => x.id),
    ["earliest", "middle", "new"],
  );
});
test("longest ranking compares full warranty spans, not remaining days", () => {
  const input = [
    entry("expired-long", { start: "2023-11-15", end: "2025-11-15" }),
    entry("active-short", { start: today, end: "2027-11-15" }),
    entry("invalid", { end: "bad" }),
  ];
  assert.deepEqual(
    lists(input, today, "lifetime", "lifetime").longest.map((x) => x.id),
    ["expired-long", "active-short"],
  );
  assert.deepEqual(
    lists(input, today, "lifetime", "7").longest.map((x) => x.id),
    ["active-short"],
  );
});
test("civil-day differences handle leap day/year rollover without daylight time skew", () => {
  assert.equal(days("2024-02-28", "2024-03-01"), 2);
  assert.equal(days("2026-12-31", "2027-01-01"), 1);
  assert.equal(days("2026-03-07", "2026-03-09"), 2);
  assert.equal(days("bad", today), null);
});
test("duration formatting uses exact calendar years/months and safe day fallbacks", () => {
  assert.equal(duration(entry("year")), "1 year");
  assert.equal(duration(entry("months", { end: "2027-01-15" })), "2 months");
  assert.equal(duration(entry("day", { end: "2026-11-16" })), "1 day");
  assert.equal(duration(entry("zero", { end: today })), "0 days");
  assert.equal(duration(entry("bad", { end: "invalid" })), "N/A");
});
test("colors and tie ordering are stable; derivation does not mutate entries", () => {
  const a = entry("z", { name: "Zulu", category: "custom" });
  const b = entry("a", { name: "Alpha", category: "electronics" });
  const input = Object.freeze([Object.freeze(a), Object.freeze(b)]);
  const all = categories(input, "lifetime", today);
  const custom = all.find((x) => x.id === "custom");
  assert.equal(custom.color, categories([a], "7", today)[0].color);
  assert.equal(input[0], a);
  assert.deepEqual(
    lists([a, b], today, "7", "7").oldest.map((x) => x.id),
    ["a", "z"],
  );
});
test("derived models respond to changed category/date and deletion without cached snapshots", () => {
  const a = entry("a");
  const b = entry("b");
  assert.equal(categories([a, b], "7", today)[0].amount, 2);
  const edited = {
    ...a,
    category: { id: "computers", name: "Computers" },
    warrantyStartDate: "2026-10-01",
  };
  assert.equal(summary([edited, b], today).categories, 2);
  assert.equal(categories([edited, b], "7", today)[0].amount, 1);
  assert.equal(summary([b], today).total, 1);
  assert.equal(a.category.id, "electronics");
});
test("empty/invalid dates never produce phantom lists or NaN", () => {
  assert.deepEqual(lists([], today, "7", "7"), {
    soon: [],
    oldest: [],
    longest: [],
  });
  assert.deepEqual(lists([entry("a")], "bad", "7", "7"), {
    soon: [],
    oldest: [],
    longest: [],
  });
  const blank = entry("blank");
  blank.category = { id: "", name: " " };
  assert.equal(categories([blank], "7", today)[0].name, "Uncategorized");
});
