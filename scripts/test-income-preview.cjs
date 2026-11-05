// Runs pure preview-flow checks without a device or another package.
/* global __dirname */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const modules = new Map();

// Compile helpers in memory: no generated source files are written.
function loadSource(relativePath) {
  const filename = path.join(root, relativePath);
  if (modules.has(filename)) return modules.get(filename).exports;
  const module = { exports: {} };
  modules.set(filename, module);
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const localRequire = (name) =>
    name.startsWith("@/") ? loadSource(name.slice(2) + ".ts") : require(name);
  new vm.Script("(function(require,module,exports){" + code + "\n})", {
    filename,
  }).runInThisContext()(localRequire, module, module.exports);
  return module.exports;
}

const helpers = loadSource("utils/income.ts");
const { validateIncomeDraft } = loadSource(
  "utils/validators/incomeValidator.ts",
);
const { validateExpenseDraft } = loadSource(
  "utils/validators/expenseValidator.ts",
);
const { INITIAL_EXPENSE_DRAFT } = loadSource("utils/constants/transaction.ts");
const { groupTransactionOptions } = loadSource("utils/transactionOptions.ts");
const {
  EXPENSE_CATEGORY_OPTIONS,
  EXPENSE_EVENT_OPTIONS,
  FIGMA_EXPENSE_EVENTS,
  TEST_EXPENSE_EVENTS,
} = loadSource("utils/constants/expense.ts");
const { createResetIncomeFilters } = loadSource("utils/constants/income.ts");
const salary = {
  id: "salary",
  name: "Salary",
  imageUrl: "https://example.invalid/icon.png",
};
const freelance = { id: "freelance", name: "Freelance / Gig" };
const entries = [
  {
    id: "a",
    amount: 100.25,
    date: "2025-04-01",
    source: salary,
    paymentMethod: "Bank",
    notes: "First payment",
  },
  {
    id: "b",
    amount: 200,
    date: "2025-04-05",
    source: freelance,
    paymentMethod: "Cash",
    notes: "Project",
  },
  {
    id: "c",
    amount: 300,
    date: "2025-05-02",
    source: salary,
    paymentMethod: "Bank",
    notes: "",
  },
];
const initial = () => ({
  startDate: "",
  endDate: "",
  categories: [],
  method: "Default",
});

test("Expense defaults match the first form and identify every missing required input", () => {
  assert.equal(INITIAL_EXPENSE_DRAFT.paymentMethod, "Cash");
  assert.equal(INITIAL_EXPENSE_DRAFT.category, "Food & Dining");
  assert.equal(INITIAL_EXPENSE_DRAFT.event, "Regular");
  assert.equal(INITIAL_EXPENSE_DRAFT.transactionId, "");
  const errors = validateExpenseDraft({
    ...INITIAL_EXPENSE_DRAFT,
    category: "",
  });
  assert.deepEqual(Object.keys(errors).sort(), [
    "amount",
    "category",
    "date",
    "name",
  ]);
});

const validExpense = () => ({
  ...INITIAL_EXPENSE_DRAFT,
  name: "Coffee",
  amount: "10.25",
  date: "2025-04-05",
});

test("shared groups preserve order without duplicating preferred options", () => {
  const groups = groupTransactionOptions(
    EXPENSE_CATEGORY_OPTIONS,
    ["food & dining"],
    "Most Used Categories",
    "All Categories",
  );
  assert.equal(groups[0].data.length, 1);
  assert.equal(groups[0].data[0].id, "food");
  assert.equal(groups[1].data.length, 12);
  assert.equal(groups[1].data[0].id, "transportation");
  assert.equal(
    new Set(groups.flatMap((group) => group.data.map((item) => item.id))).size,
    13,
  );
  assert.equal(EXPENSE_CATEGORY_OPTIONS[0].id, "food");
});

test("empty shortcut data creates no fake Most Used section", () => {
  const groups = groupTransactionOptions(
    EXPENSE_CATEGORY_OPTIONS,
    [],
    "Most Used",
    "All",
  );
  assert.equal(groups.length, 1);
  assert.equal(groups[0].data.length, 13);
  const empty = groupTransactionOptions([], ["Regular"], "Recent", "All");
  assert.equal(empty.flatMap((group) => group.data).length, 0);
});

test("event fixture metadata stays separate from the Figma event options", () => {
  assert.equal(FIGMA_EXPENSE_EVENTS.length, 4);
  assert.equal(TEST_EXPENSE_EVENTS.length, 3);
  assert.ok(TEST_EXPENSE_EVENTS.every((event) => event.isTestFixture));
  const groups = groupTransactionOptions(
    EXPENSE_EVENT_OPTIONS,
    ["Regular"],
    "Recent Events",
    "All Events",
  );
  assert.equal(groups[0].data[0].name, "Regular");
  assert.equal(groups[1].data.length, 6);
});

test("every Expense category has a nonempty, original-size local SVG", () => {
  for (const option of EXPENSE_CATEGORY_OPTIONS) {
    const file = path.join(
      root,
      "assets/icons/transactions",
      `expense-category-${option.iconKey}-list.svg`,
    );
    assert.ok(fs.statSync(file).size > 0);
    const rootTag =
      fs.readFileSync(file, "utf8").match(/<svg[^>]*>/)?.[0] || "";
    assert.match(rootTag, /width="32"/);
    assert.match(rootTag, /height="32"/);
  }
});

test("Expense accepts decimals and keeps event, payment, reference and notes optional", () => {
  assert.deepEqual(
    validateExpenseDraft({
      ...validExpense(),
      event: "",
      paymentMethod: "",
      notes: "",
      transactionId: "",
    }),
    {},
  );
  for (const paymentMethod of ["Cash", "Bank", "Credit Card"]) {
    assert.deepEqual(
      validateExpenseDraft({ ...validExpense(), paymentMethod }),
      {},
    );
  }
});

test("Expense rejects malformed amounts without losing the tested Income rules", () => {
  for (const amount of ["", "0", "-2", "Infinity", "1e3", "1.2.3", "1,000"]) {
    assert.ok(
      validateExpenseDraft({ ...validExpense(), amount }).amount,
      amount,
    );
  }
});

test("Expense rejects invalid/future dates and whitespace descriptions", () => {
  assert.ok(
    validateExpenseDraft({ ...validExpense(), date: "2025-02-30" }).date,
  );
  assert.ok(
    validateExpenseDraft({ ...validExpense(), date: "9999-12-31" }).date,
  );
  assert.ok(validateExpenseDraft({ ...validExpense(), name: "   " }).name);
});
const period = {
  startDate: "2025-04-01",
  endDate: "2025-04-30",
  label: "April 2025",
};

test("short filtered content gets enough footer space to reopen filters", () => {
  const extra = helpers.getIncomeFilterExtraSpace(790, 639, 69);
  assert.equal(extra, 220);
  assert.ok(639 + extra - 790 >= 69);
  assert.equal(helpers.getIncomeFilterExtraSpace(790, 1000, 100), 0);
});

test("Reset All does not resurrect entries deleted in this session", () => {
  const remaining = entries.filter((entry) => entry.id !== "a");
  assert.deepEqual(
    helpers
      .filterIncomeEntries(remaining, createResetIncomeFilters(), "")
      .map((entry) => entry.id),
    ["c", "b"],
  );
});

test("inclusive dates, newest-first order and immutable input", () => {
  const result = helpers.filterIncomeEntries(
    entries,
    { ...initial(), startDate: "2025-04-01", endDate: "2025-04-05" },
    "",
  );
  assert.deepEqual(
    result.map((entry) => entry.id),
    ["b", "a"],
  );
  assert.deepEqual(
    entries.map((entry) => entry.id),
    ["a", "b", "c"],
  );
});
test("category, payment method and search intersect", () => {
  const filters = { ...initial(), categories: ["Salary"], method: "Bank" };
  assert.deepEqual(
    helpers
      .filterIncomeEntries(entries, filters, "first")
      .map((entry) => entry.id),
    ["a"],
  );
  assert.equal(
    helpers.filterIncomeEntries(entries, { ...filters, method: "Cash" }, "")
      .length,
    0,
  );
});
test("Default and empty categories permit every entry", () => {
  assert.equal(helpers.filterIncomeEntries(entries, initial(), "").length, 3);
});
test("Reset All removes every restriction and returns fresh arrays", () => {
  const reset = createResetIncomeFilters();
  assert.deepEqual(reset, initial());
  assert.equal(helpers.filterIncomeEntries(entries, reset, "").length, 3);
  reset.categories.push("Salary");
  assert.deepEqual(createResetIncomeFilters().categories, []);
});
test("category-only filters show no date label", () => {
  assert.equal(
    helpers.formatIncomeDateRange({ ...initial(), categories: ["Salary"] }),
    "",
  );
});
test("date labels support one day, start-only and cross-year ranges", () => {
  assert.equal(
    helpers.formatIncomeDateRange({
      startDate: "2025-04-01",
      endDate: "2025-04-01",
    }),
    "Apr 1, 2025",
  );
  assert.equal(
    helpers.formatIncomeDateRange({ startDate: "2025-04-01", endDate: "" }),
    "From Apr 1, 2025",
  );
  assert.equal(
    helpers.formatIncomeDateRange({
      startDate: "2025-12-31",
      endDate: "2026-01-02",
    }),
    "Dec 31, 2025 – Jan 2, 2026",
  );
});
test("edits preserve IDs, decimal values and unchanged source artwork", () => {
  const draft = {
    ...helpers.incomeEntryToDraft(entries[0]),
    amount: "444.55",
    notes: " Updated ",
  };
  const updated = helpers.applyIncomeDraft(entries[0], draft, [
    salary,
    freelance,
  ]);
  assert.equal(updated.id, "a");
  assert.equal(updated.amount, 444.55);
  assert.equal(updated.notes, "Updated");
  assert.equal(updated.source, salary);
  assert.equal(entries[0].amount, 100.25);
});
test("changing source replaces old artwork with the matching option", () => {
  const updated = helpers.applyIncomeDraft(
    entries[0],
    { ...helpers.incomeEntryToDraft(entries[0]), source: freelance.name },
    [salary, freelance],
  );
  assert.equal(updated.source, freelance);
});
test("overview uses its own period and recalculates after deletion", () => {
  assert.equal(
    helpers.buildIncomePreviewOverview(entries, period).totalAmount,
    300.25,
  );
  const overview = helpers.buildIncomePreviewOverview(
    entries.filter((entry) => entry.id !== "b"),
    period,
  );
  assert.equal(overview.totalAmount, 100.25);
  assert.equal(overview.averageMonthlyAmount, 100.25);
  assert.equal(overview.topSources[0].changePercent, null);
  assert.equal(
    helpers.buildIncomePreviewOverview([], period).topSources.length,
    0,
  );
});
test("Edit retains the existing required-field validation", () => {
  assert.deepEqual(
    validateIncomeDraft(helpers.incomeEntryToDraft(entries[0])),
    {},
  );
  assert.ok(
    validateIncomeDraft({
      ...helpers.incomeEntryToDraft(entries[0]),
      amount: "-1",
    }).amount,
  );
  assert.ok(
    validateIncomeDraft({
      ...helpers.incomeEntryToDraft(entries[0]),
      date: "2025-02-30",
    }).date,
  );
  assert.ok(
    validateIncomeDraft({
      ...helpers.incomeEntryToDraft(entries[0]),
      source: "",
    }).source,
  );
});
