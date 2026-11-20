// Verify Budget ownership, canonical category transport and website history math without live mutations.
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
function load(file, req) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    { exports, require: req, Date, Intl },
  );
  return exports;
}
const budget = load("utils/budget.ts", () => ({})),
  plain = (v) => JSON.parse(JSON.stringify(v));
const record = {
  budgetId: "BDG1",
  userId: "A",
  month: "2026-11",
  expectedIncome: 200,
  categories: [
    {
      categoryId: "server-food",
      categoryName: "Food",
      plannedAmount: 100,
      rolloverEnabled: true,
      rolloverAmount: -10,
      alertThresholds: [80, 100],
    },
  ],
  preferences: { defaultAlertThresholds: [80, 100] },
};
function service(api) {
  return load("api/apis/budgetService.ts", (name) =>
    name.endsWith("/api")
      ? { default: api }
      : name.endsWith("/budget")
        ? budget
        : {
            unpack: (b) => {
              if (!b.success) throw Error("Rejected");
              return b.data;
            },
            getDefaultChoices: async () => [
              { subCategoryId: "server-food", name: "Food" },
            ],
            getCatalog: async () => [],
          },
  );
}
const wrap = (data) => ({ data: { success: true, data } });
test("Budget GET null is genuine absence; owner/month and numeric fields are validated", async () => {
  const s = service({ get: async () => wrap(null) });
  assert.equal(await s.getBudget("2026-11", "A"), null);
  assert.throws(() => s.budgetRecord(record, "B"), /owner/);
  assert.throws(() => s.budgetRecord(record, "A", "2026-12"), /owner/);
  assert.throws(
    () =>
      s.budgetSummaryRecord(
        { hasBudget: true, month: "2026-11", categories: [] },
        "2026-11",
      ),
    /amount/,
  );
  assert.equal(s.budgetDraft(record).allocations[0].thresholds[0], 80);
});
test("create resolves local artwork IDs to canonical Expense catalog; zero income is valid and no Income POST occurs", async () => {
  const calls = [],
    s = service({
      post: async (...args) => {
        calls.push(args);
        return wrap({ ...record, expectedIncome: 0 });
      },
    });
  await s.writeBudget(
    {
      kind: "create",
      draft: {
        month: "2026-11",
        income: 0,
        allocations: [{ id: "food", name: "Food", amount: 0, rollover: true }],
        thresholds: [],
      },
    },
    "A",
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "/budgets");
  assert.equal(calls[0][1].categories[0].categoryId, "server-food");
  assert.equal(calls[0][1].expectedIncome, 0);
  assert.deepEqual(plain(calls[0][1].preferences.defaultAlertThresholds), []);
});
test("partial category/settings patches do not replace other fields; copy uses existing target and move sends planned transfer only", async () => {
  const calls = [],
    s = service({
      patch: async (...a) => {
        calls.push(["PATCH", ...a]);
        return wrap(record);
      },
      post: async (...a) => {
        calls.push(["POST", ...a]);
        return wrap(record);
      },
    });
  await s.writeBudget(
    {
      kind: "category",
      id: "BDG1",
      categoryId: "server-food",
      patch: { rolloverEnabled: false },
    },
    "A",
  );
  await s.writeBudget(
    {
      kind: "update",
      id: "BDG1",
      patch: { preferences: { defaultAlertThresholds: [100] } },
    },
    "A",
  );
  await s.writeBudget({ kind: "copy", id: "BDG1" }, "A");
  await s.writeBudget(
    {
      kind: "move",
      id: "BDG1",
      sourceCategoryId: "s",
      destinationCategoryId: "d",
      amount: 10,
    },
    "A",
  );
  assert.deepEqual(plain(calls[0]), [
    "PATCH",
    "/budgets/BDG1/categories/server-food",
    { rolloverEnabled: false },
  ]);
  assert.deepEqual(plain(calls[2]), [
    "POST",
    "/budgets/BDG1/copy-previous",
    {},
  ]);
  assert.deepEqual(plain(calls[3][2]), {
    sourceCategoryId: "s",
    destinationCategoryId: "d",
    amount: 10,
  });
});
test("server negative rollover/remaining and nullable safe daily survive; failure is not no-budget", async () => {
  const s = service({
    get: async () => ({ data: { success: false, message: "Offline" } }),
  });
  const summary = {
    hasBudget: true,
    month: "2026-11",
    budgetId: "BDG1",
    expectedIncome: 200,
    plannedBudget: 100,
    effectiveBudget: 90,
    totalSpent: 120,
    remaining: -30,
    availableToBudget: 100,
    percentageUsed: 133,
    projectedSpend: 150,
    safeDailySpend: null,
    daysRemaining: 10,
    categories: [
      {
        ...record.categories[0],
        effectiveBudget: 90,
        spent: 120,
        remaining: -30,
        percentageUsed: 133,
      },
    ],
  };
  assert.equal(s.budgetSummaryRecord(summary, "2026-11").remaining, -30);
  await assert.rejects(s.getBudget("2026-11", "A"), /Rejected/);
});
test("website suggestions average only months containing data, round friendly and fit without multiplying missing months", () => {
  const s = load("utils/budgetSuggestions.ts", () => budget);
  const average = s.budgetHistoryAverage(
    [
      { date: "2026-10-01", amount: 120 },
      { date: "2026-08-01", amount: 80 },
      { date: "2026-11-01", amount: 900 },
    ],
    "2026-11",
  );
  assert.equal(average, 100);
  assert.equal(s.friendlyBudgetAmount(1001), 1500);
  const result = s.budgetSuggestions(
    [
      { id: "a", amount: 210 },
      { id: "b", amount: 40 },
    ],
    200,
  );
  assert.equal(Number(result.a) + Number(result.b), 200);
  assert.deepEqual(plain(s.budgetSuggestions([{ id: "a", amount: 30 }], 0)), {
    a: "0",
  });
});

test("a session change while resolving canonical categories prevents the financial plan write", async () => {
  let writes = 0;
  const s = service({
    post: async () => {
      writes++;
      return wrap(record);
    },
  });
  await assert.rejects(
    s.writeBudget(
      {
        kind: "create",
        draft: {
          month: "2026-11",
          income: 0,
          allocations: [],
          thresholds: [80, 100],
        },
      },
      "A",
      () => {
        throw Error("account changed");
      },
    ),
    /account changed/,
  );
  assert.equal(writes, 0);
});
