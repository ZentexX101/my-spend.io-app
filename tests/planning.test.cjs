/* global __dirname */
// Pure/legacy helper and parser regressions. Dedicated Budget/Note API tests establish the new server-backed UI contracts.
const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const vm = require("node:vm");
function load(file, imports = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync(`${__dirname}/../utils/${file}.ts`, "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
        },
      },
    ).outputText,
    { exports, require: (name) => imports[name] },
  );
  return exports;
}
const b = load("budget"),
  n = load("shoppingNotes", { "./budget": b });
const plan = {
  month: "2026-11",
  income: 100,
  thresholds: [80, 100],
  allocations: [
    { id: "food", name: "Food", amount: 70, rollover: false },
    { id: "travel", name: "Travel", amount: 30, rollover: false },
  ],
};
test("money precision, allocation bounds and leap-month validation", () => {
  assert.equal(b.parseMoney("0.10"), 0.1);
  assert.throws(() => b.parseMoney("1.001"));
  assert.throws(() => b.parseMoney("Infinity"));
  assert.equal(b.monthRange("2024-02").endDate, "2024-02-29");
  assert.equal(b.shiftMonth("2026-01", -1), "2025-12");
  assert.throws(() => b.validateBudget({ ...plan, income: 99 }));
});
test("legacy preview helper keeps date/copy arithmetic isolated; server Budget UI no longer uses its spending/move rules", () => {
  const expenses = [
    { date: "2026-11-01", amount: 20, category: { id: "food", name: "Food" } },
    { date: "2026-10-31", amount: 99, category: { id: "food", name: "Food" } },
  ];
  assert.equal(
    b.budgetSummary(plan, expenses, new Date(2026, 10, 18)).spent,
    20,
  );
  const moved = b.moveAllocation(plan, "food", "travel", 10, expenses);
  assert.equal(b.budgetTotal(moved), 100);
  assert.equal(moved.allocations[0].amount, 60);
  assert.equal(plan.allocations[0].amount, 70);
  assert.throws(() => b.moveAllocation(plan, "food", "travel", 51, expenses));
  const copied = b.copyBudget(plan, "2026-12");
  copied.allocations[0].amount = 0;
  assert.equal(plan.allocations[0].amount, 70);
});
test("quick text parses lines, reports invalid input and never partially saves automatically", () => {
  const result = n.parseNoteText(
    "Rice | 2 | kg | brown | 3.50\nMilk 2 litre - fresh\ninvalid",
  );
  assert.equal(result.items.length, 2);
  assert.equal(result.errors.length, 1);
  assert.equal(result.items[0].estimated, "3.50");
  assert.throws(() =>
    n.normalizeItems([{ ...n.emptyNoteItem(), name: "Rice", quantity: "0" }]),
  );
});
test("actual entered price is line total, explicit zero stays zero, blank falls back to estimate", () => {
  const item = {
    ...n.emptyNoteItem(),
    name: "Rice",
    quantity: "2",
    estimated: "5",
    purchased: true,
  };
  assert.equal(n.noteTotals([item]).actual, 10);
  assert.equal(n.noteTotals([{ ...item, actual: "3" }]).actual, 3);
  assert.equal(n.noteTotals([{ ...item, actual: "0" }]).actual, 0);
  assert.equal(n.noteTotals([{ ...item, purchased: false }]).actual, 0);
  assert.throws(() =>
    n.normalizeNote({
      id: "n",
      title: "",
      category: "Shopping",
      status: "completed",
      items: [{ ...item, purchased: false }],
    }),
  );
});

test("unknown expense categories stay visible, month spending is included and empty plans stay finite", () => {
  const empty = { ...plan, allocations: [] };
  const rows = [
    { date: "2026-11-02", amount: 3, category: { id: "new", name: "New" } },
    { date: "2026-11-30", amount: 40, category: { id: "new", name: "New" } },
  ];
  const result = b.budgetSummary(empty, rows, new Date(2026, 10, 18));
  assert.equal(result.spent, 43);
  assert.equal(result.categories[0].status, "Unbudgeted");
  assert.equal(result.categories[0].percent, 0);
  assert.equal(result.remaining, -43);
  assert.equal(result.unallocated, 100);
  assert.equal(result.safeDaily, null);
  assert.equal(
    b.budgetSummary(b.copyBudget(plan, "2026-12"), rows, new Date(2026, 10, 18))
      .projected,
    0,
  );
});
test("note normalization preserves explicit zero and unchecked intent, rejects duplicate IDs and invalid prices", () => {
  const item = { ...n.emptyNoteItem(), name: "Milk", actual: "0" };
  const saved = n.normalizeNote({
    id: "note",
    title: "  ",
    category: "Grocery",
    status: "active",
    items: [item],
  });
  assert.equal(saved.title, "Milk");
  assert.equal(saved.items[0].purchased, false); // Amount alone must not silently undo an explicit uncheck.
  assert.throws(() => n.normalizeItems([item, { ...item }]));
  assert.throws(() => n.normalizeItems([{ ...item, actual: "." }]));
  assert.ok(
    Number.isFinite(
      n.noteTotals([{ ...item, actual: ".", estimated: "." }]).actual,
    ),
  );
});
// Server Notes provider mutation/ownership/reconciliation coverage now lives in noteApi.test.cjs.
