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
  buildSubscriptionReportSummary: summary,
  buildSubscriptionReportCycles: cycles,
  buildSubscriptionReportLists: lists,
  filterSubscriptionReportEntries: filter,
} = load("utils/subscriptionReports.ts");
const today = "2026-11-15";
function entry(id, extra = {}) {
  return {
    id,
    serviceName: id,
    amount: 100,
    startDate: today,
    nextBillingDate: today,
    endDate: "",
    billingFrequency: "monthly",
    isAutoRenewal: false,
    ...extra,
  };
}
test("summary counts saved entries and amounts rather than invented payments", () => {
  const s = summary(
    [
      entry("A", { amount: 250, isAutoRenewal: true }),
      entry("B", { amount: 750 }),
    ],
    today,
  );
  assert.deepEqual(s, { total: 2, active: 2, recorded: 1000, autoRenewal: 1 });
  assert.equal(summary([], today).total, 0);
});
test("active uses inclusive start/end; future plans remain tracked", () => {
  const data = [
    entry("future", { startDate: "2026-11-16", nextBillingDate: "2026-11-16" }),
    entry("ended", { startDate: "2026-11-01", endDate: "2026-11-14" }),
    entry("today", { endDate: today }),
  ];
  assert.equal(summary(data, today).total, 3);
  assert.equal(summary(data, today).active, 1);
  assert.equal(filter(data, "lifetime", today).length, 2);
});
test("7 and15 day boundaries use start dates inclusively", () => {
  const data = [
    entry("A", { startDate: "2026-11-09" }),
    entry("B", { startDate: "2026-11-08" }),
    entry("C", { startDate: "2026-11-01" }),
  ];
  assert.deepEqual(
    filter(data, "7", today).map((e) => e.id),
    ["A"],
  );
  assert.equal(filter(data, "15", today).length, 3);
});
test("cycle counts ignore price, preserve stable ordering/colors and shares", () => {
  const data = [
    entry("A", { amount: 1 }),
    entry("B", { amount: 9999 }),
    entry("C", { billingFrequency: "yearly" }),
  ];
  const result = cycles(data, "7", today);
  assert.equal(result[0].name, "Monthly");
  assert.equal(result[0].amount, 2);
  assert.ok(Math.abs(result[0].percent - 200 / 3) < 1e-9);
  assert.equal(result[1].amount, 1);
  assert.equal(cycles([data[2]], "7", today)[0].color, result[1].color);
});
test("upcoming includes today and future plan dates, sorted nearest first", () => {
  const data = [
    entry("C", { nextBillingDate: "2027-02-01" }),
    entry("A"),
    entry("B", { startDate: "2026-11-16", nextBillingDate: "2026-11-17" }),
  ];
  assert.deepEqual(
    lists(data, "7", today).upcoming.map((e) => e.id),
    ["A", "B", "C"],
  );
});
test("upcoming excludes overdue/invalid/before-start/after-end bills", () => {
  const data = [
    entry("past", { nextBillingDate: "2026-11-14" }),
    entry("bad", { nextBillingDate: "2026-02-30" }),
    entry("before", { startDate: "2026-11-16" }),
    entry("after", { nextBillingDate: "2026-11-20", endDate: "2026-11-19" }),
    entry("edge", { endDate: today }),
  ];
  assert.deepEqual(
    lists(data, "7", today).upcoming.map((e) => e.id),
    ["edge"],
  );
});
test("rank compares actual billing amounts across cycles with deterministic ties", () => {
  const data = [
    entry("B", { amount: 100 }),
    entry("C", { amount: 1000, billingFrequency: "yearly" }),
    entry("A", { amount: 100, billingFrequency: "weekly" }),
  ];
  assert.deepEqual(
    lists(data, "7", today).expensive.map((e) => e.id),
    ["C", "A", "B"],
  );
  assert.deepEqual(
    data.map((e) => e.id),
    ["B", "C", "A"],
  );
});
test("cycle/ranking ranges are independent and summary/upcoming all-time", () => {
  const data = [
    entry("old", { startDate: "2026-01-01", amount: 900 }),
    entry("new"),
  ];
  assert.equal(cycles(data, "7", today)[0].amount, 1);
  assert.equal(lists(data, "lifetime", today).expensive[0].id, "old");
  assert.equal(summary(data, today).total, 2);
  assert.equal(lists(data, "7", today).upcoming.length, 2);
});
test("invalid values never become chart/count rows", () => {
  const data = [
    entry("zero", { amount: 0 }),
    entry("negative", { amount: -1 }),
    entry("nan", { amount: NaN }),
    entry("inf", { amount: Infinity }),
    entry("start", { startDate: "bad" }),
    entry("end", { endDate: "2026-02-30" }),
    entry("reverse", { endDate: "2026-01-01" }),
    entry("cycle", { billingFrequency: "unknown" }),
  ];
  assert.equal(summary(data, today).total, 0);
  assert.deepEqual(cycles(data, "7", today), []);
  assert.deepEqual(lists(data, "7", "bad"), { upcoming: [], expensive: [] });
});
test("models recompute edits/deletion without mutating original records", () => {
  const original = [entry("A"), entry("B")];
  const edited = [
    { ...original[0], billingFrequency: "weekly", amount: 300 },
    original[1],
  ];
  assert.equal(cycles(edited, "7", today)[0].name, "Weekly");
  assert.equal(summary(edited, today).recorded, 400);
  assert.equal(summary(edited.slice(1), today).total, 1);
  assert.equal(original[0].billingFrequency, "monthly");
});
test("leap/year boundaries use valid date windows", () => {
  const data = [
    entry("leap", { startDate: "2024-02-29", nextBillingDate: "2024-03-01" }),
  ];
  assert.equal(filter(data, "7", "2024-03-06").length, 1);
  assert.equal(filter(data, "7", "2024-03-07").length, 0);
  assert.equal(summary(data, "2024-02-30").total, 0);
});

test("eight form cycles have defined report colors while original cycle ordering/colors stay stable",()=>{
 const options=load("utils/constants/subscription.ts").BILLING_FREQUENCY_OPTIONS;
 const data=options.map((option,index)=>entry(String(index),{billingFrequency:option.id}));
 const rows=cycles(data,"7",today);
 assert.equal(rows.length,8);assert.equal(new Set(rows.map(row=>row.color)).size,8);
 assert.deepEqual(rows.slice(0,4).map(row=>row.id),["weekly","monthly","quarterly","yearly"]);
 assert.equal(rows.find(row=>row.id==="monthly").color,"#FFC637");
});
