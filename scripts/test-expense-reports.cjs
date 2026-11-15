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
  buildExpenseReportGroups: groups,
  buildExpenseReportSummary: summary,
  buildExpenseComparison: compare,
} = load("utils/expenseReports.ts");
const today = "2026-11-15";
function entry(id, amount, date, category = "food", event = "Regular") {
  return {
    id,
    name: id,
    amount,
    date,
    category: { id: category, name: category },
    event,
  };
}
const entries = [
  entry("lunch", 600, today),
  entry("rent", 300, today, "housing", "Weddings"),
  entry("snack", 100, "2026-11-14"),
  entry("old", 200, "2026-11-07"),
];

test("category totals and shares aggregate repeated categories; prior-period change is independent", () => {
  const result = groups(entries, "7", today, "category");
  assert.deepEqual(
    result.map(({ id, amount, percent, change }) => ({
      id,
      amount,
      percent,
      change,
    })),
    [
      { id: "food", amount: 700, percent: 70, change: 250 },
      { id: "housing", amount: 300, percent: 30, change: "New" },
    ],
  );
  assert.equal(groups(entries, "15", today, "category")[0].amount, 900);
  assert.equal(groups(entries, "7", today, "category")[0].amount, 700);
});
test("event ranking groups across categories without inventing unassigned events", () => {
  const data = [
    ...entries,
    entry("gift", 200, today, "gifts", "Weddings"),
    entry("unassigned", 50, today, "food", ""),
  ];
  assert.deepEqual(
    groups(data, "7", today, "event").map(({ name, amount }) => ({
      name,
      amount,
    })),
    [
      { name: "Regular", amount: 700 },
      { name: "Weddings", amount: 500 },
    ],
  );
  assert.equal(
    groups(data, "7", today, "category").reduce(
      (sum, row) => sum + row.amount,
      0,
    ),
    1250,
  );
});
test("inclusive date boundaries reject malformed, future and non-positive amounts", () => {
  const data = [
    entry("start", 10.25, "2026-11-09"),
    entry("end", 0.75, today),
    entry("before", 50, "2026-11-08"),
    entry("future", 999, "2026-11-16"),
    entry("bad-date", 999, "2026-02-30"),
    entry("zero", 0, today),
    entry("negative", -2, today),
    entry("nan", NaN, today),
  ];
  const result = groups(data, "7", today, "category");
  assert.equal(result[0].amount, 11);
  assert.equal(result[0].change, -78);
});
test("Lifetime shows all valid past spending and hides growth; empty state has no fake groups", () => {
  const result = groups(entries, "lifetime", today, "category");
  assert.equal(
    result.reduce((sum, row) => sum + row.amount, 0),
    1200,
  );
  assert.ok(result.every((row) => row.change === null));
  assert.deepEqual(groups([], "7", today, "category"), []);
  assert.deepEqual(summary([], [], today), {
    income: null,
    expense: null,
    daily: null,
    monthly: null,
  });
});
test("summary uses independent income/expense totals and inclusive calendar days/months", () => {
  const result = summary(
    entries,
    [
      { amount: 2000, date: today },
      { amount: 999, date: "2026-11-16" },
    ],
    today,
  );
  assert.equal(result.income, 2000);
  assert.equal(result.expense, 1200);
  assert.equal(result.daily, 1200 / 9);
  assert.equal(result.monthly, 1200);
  const acrossMonths = summary(
    [entry("oct", 100, "2026-10-31"), entry("nov", 200, today)],
    [],
    today,
  );
  assert.equal(acrossMonths.monthly, 150);
  assert.equal(acrossMonths.daily, 300 / 16);
});
test("ranking ties are deterministic, colors survive filtering and input entries stay unchanged", () => {
  const data = [entry("b", 100, today, "housing"), entry("a", 100, today)];
  const original = JSON.stringify(data);
  const result = groups(data, "7", today, "category");
  assert.deepEqual(
    result.map((row) => row.id),
    ["food", "housing"],
  );
  assert.equal(
    result[1].color,
    groups(data.slice(0, 1), "7", today, "category")[0].color,
  );
  assert.equal(JSON.stringify(data), original);
});

test("comparison aligns preceding-period dates and preserves both category breakdowns", () => {
  const result = compare(
    [
      entry("new", 600, today),
      entry("same-day", 200, today, "housing"),
      entry("previous", 500, "2026-11-08", "shopping"),
      entry("outside", 999, "2026-11-01"),
      entry("future", 999, "2026-11-16"),
    ],
    "7",
    today,
  );
  assert.equal(result.points.length, 7);
  const last = result.points.at(-1);
  assert.equal(last.current.value, 800);
  assert.equal(last.previous.value, 500);
  assert.match(last.current.dateLabel, /Nov 15, 2026/);
  assert.match(last.previous.dateLabel, /Nov 8, 2026/);
  assert.deepEqual(last.current.breakdown, [
    { name: "food", amount: 600 },
    { name: "housing", amount: 200 },
  ]);
  assert.deepEqual(last.previous.breakdown, [
    { name: "shopping", amount: 500 },
  ]);
});
test("empty comparison has zero buckets without fake totals; invalid dates are safe", () => {
  const empty = compare([], "7", today);
  assert.equal(empty.hasData, false);
  assert.equal(empty.points.length, 7);
  assert.ok(
    empty.points.every(
      (point) => point.current.value === 0 && point.previous.value === 0,
    ),
  );
  assert.deepEqual(compare(entries, "7", "invalid"), {
    points: [],
    hasData: false,
  });
});
test("comparison handles year rollover and leap day without calendar-overflow shifting", () => {
  const year = compare(
    [entry("new", 10, "2025-12-31"), entry("old", 20, "2025-12-24")],
    "7",
    "2026-01-03",
  );
  assert.equal(
    year.points.find((point) => point.current.value === 10).previous.value,
    20,
  );
  const leap = compare(
    [entry("leap", 10, "2024-02-29"), entry("old", 20, "2024-02-22")],
    "7",
    "2024-03-01",
  );
  assert.equal(
    leap.points.find((point) => point.current.value === 10).previous.value,
    20,
  );
});
test("365-day monthly display preserves totals of both complete windows", () => {
  const result = compare(
    [
      entry("start", 100, "2025-11-16"),
      entry("end", 50, today),
      entry("previous-end", 20, "2025-11-15"),
      entry("previous-start", 40, "2024-11-16"),
    ],
    "365",
    today,
  );
  assert.equal(
    result.points.reduce((sum, point) => sum + point.current.value, 0),
    150,
  );
  assert.equal(
    result.points.reduce((sum, point) => sum + point.previous.value, 0),
    60,
  );
  assert.equal(result.points.length, 13);
});
