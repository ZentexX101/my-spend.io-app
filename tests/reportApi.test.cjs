// Report/Home/export contracts and race/cancellation boundaries, without live writes or native dialogs.
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
function load(file, requires, extra = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    { exports, require: requires, Date, Intl, AbortController, ...extra },
  );
  return exports;
}
const plain = (v) => JSON.parse(JSON.stringify(v));
const wrap = (data) => ({ data: { success: true, data } }),
  unpack = (body) => {
    if (!body.success) throw Error("Rejected");
    return body.data;
  };
function report(api = {}) {
  return load("api/apis/reportService.ts", (name) =>
    name.endsWith("/api")
      ? { default: api }
      : name.endsWith("/date")
        ? load("utils/date.ts", () => ({}))
        : name.includes("/constants/")
          ? load(name.replace("@/", "") + ".ts", (lib) =>
              lib.endsWith("/date") ? load("utils/date.ts", () => ({})) : {},
            )
          : { unpack },
  );
}
test("dedicated report reads preserve exact path, range/days and cancellation signal; malformed is not zero", async () => {
  const calls = [],
    abort = new AbortController(),
    s = report({
      get: async (path, config) => {
        calls.push([path, config]);
        return wrap({ chartData: [] });
      },
    });
  await s.reportRead(
    "/meta-for-expense/expense-trend",
    { range: "thisMonth" },
    abort.signal,
  );
  await s.reportRead(
    "/meta-for-income/top-categories",
    { days: "lastYear" },
    abort.signal,
  );
  assert.deepEqual(plain(calls.map(([p, c]) => [p, c.params])), [
    ["/meta-for-expense/expense-trend", { range: "thisMonth" }],
    ["/meta-for-income/top-categories", { days: "lastYear" }],
  ]);
  assert.equal(calls[0][1].signal, abort.signal);
  assert.throws(() => s.summary({}, ["totalIncome"]), /Invalid report amount/);
  assert.equal(s.summary({ totalIncome: 0 }, ["totalIncome"]).totalIncome, 0);
});
test("rankings keep server order/New/null; pie preserves monetary values and explicit paired periods", () => {
  const s = report();
  const rows = s.groups([
    { category: "B", currentAmount: 8, change: null },
    { category: "A", currentAmount: 2, change: "New" },
  ]);
  assert.equal(rows[0].name, "B");
  assert.equal(rows[0].change, null);
  assert.equal(rows[1].change, "New");
  const slice = { name: "Monthly", value: 240, count: 2, percent: 100 };
  const pairs = s.periods({
    currentPeriod: { pieData: [slice] },
    previousPeriod: { pieData: [] },
  });
  assert.equal(pairs[0].rows[0].amount, 240);
  assert.equal(pairs[1].rows.length, 0);
  assert.equal(pairs[0].label, "This Month");
  assert.throws(
    () => s.groups({ pieData: [{ ...slice, value: "240" }] }, true),
    /Invalid report amount/,
  );
  assert.throws(() => s.periods({}), /Invalid report list/);
});
test("trend uses server daily/monthly labels and breakdown without guessing years or a previous amount", () => {
  const s = report();
  const p = s.trend({
    chartData: [
      {
        label: "Dec 2025",
        amount: 7,
        categories: [{ category: "Salary", amount: 7 }],
      },
      { label: "01 Jan", amount: 0, categories: [] },
    ],
  });
  assert.equal(p[0].dateLabel, "Dec 2025");
  assert.equal(p[1].dateLabel, "01 Jan");
  assert.equal(p[0].breakdown[0].amount, 7);
  assert.equal(p[0].previous, undefined);
  assert.throws(
    () =>
      s.trend({ chartData: [{ label: "Jan", amount: 4, categories: null }] }),
    /Invalid report list/,
  );
});
test("report projections accept backend _id without inventing editable product/subscription IDs or missing fees", () => {
  const s = report();
  const p = s.products([
    {
      _id: "mongo1",
      name: "Laptop",
      price: 120,
      category: "Electronics",
      purchaseDate: "2026-01-01",
      warrantyEndDate: "2027-01-01",
    },
  ]);
  assert.equal(p[0].id, "mongo1");
  assert.equal(p[0].productId, undefined);
  const sub = s.subscriptions([
    {
      _id: "mongo2",
      platformName: "Music",
      subscriptionFee: 14,
      paymentCycle: "monthly",
      category: "Music",
      nextPaymentDate: "2026-12-01",
    },
  ]);
  assert.equal(sub[0].id, "mongo2");
  assert.equal(sub[0].paymentMethod, "");
  assert.throws(() => s.subscriptions([{ _id: "m" }]), /Invalid report label/);
});
test("latest alarm handles empty unions, Loan casing, remote-only parent and foreign owner rejection", async () => {
  const s = report();
  let data = [];
  const home = load("api/apis/homeContentService.ts", () => ({
    ...s,
    reportRead: async () => data,
  }));
  assert.equal(await home.getLatestAlarm("A"), null);
  for (const empty of [{}, { alarm: null }, { alarm: undefined }]) {
    data = empty;
    assert.equal(await home.getLatestAlarm("A"), null);
  }
  data = { alarm: "malformed" };
  await assert.rejects(home.getLatestAlarm("A"), /Invalid report list/);
  data = { alarm: [] };
  assert.equal(await home.getLatestAlarm("A"), null);
  data = {
    alarm: [
      {
        alarmId: "a",
        userId: "A",
        category: "Loan",
        notificationOf: "remote-parent",
        alarmTime: "2027-01-01T00:00:00Z",
        title: "Loan due",
      },
    ],
  };
  assert.equal((await home.getLatestAlarm("A")).source, "loan");
  assert.equal((await home.getLatestAlarm("A")).parentId, "remote-parent");
  await assert.rejects(home.getLatestAlarm("B"), /owner/);
});
test("promo only exposes mobile images, keeps server keys and never invents action URLs", async () => {
  const s = report();
  let data = [
    { _id: "d", promoFor: "desktop", url: "https://cdn/desktop" },
    { _id: "m", promoFor: "mobile", url: "https://cdn/mobile" },
  ];
  const home = load("api/apis/homeContentService.ts", () => ({
    ...s,
    reportRead: async () => data,
  }));
  const slides = await home.getPromos();
  assert.deepEqual(plain(slides), [{ id: "m", url: "https://cdn/mobile" }]);
  data = [{ _id: "x", promoFor: "mobile", url: "javascript:evil" }];
  await assert.rejects(home.getPromos(), /Invalid promotion/);
});
function pdfHarness({
  output = "cancelled",
  current = () => true,
  writeError = false,
  beforeSave = () => {},
} = {}) {
  const calls = [];
  const svc = report();
  const date = load("utils/date.ts", () => ({}));
  const native = {
    deleteAsync: async (uri) => calls.push(["delete", uri]),
    readAsStringAsync: async () => "base64",
    EncodingType: { Base64: "base64" },
  };
  const s = load("utils/reportPdf.ts", (name) => {
    if (name === "./money") return load("utils/money.ts", require);
    if (name.includes("reportService"))
      return {
        ...svc,
        reportRead: async (path, params) => {
          calls.push(["get", path, params]);
          return {
            totalIncome: 0,
            expensesByCategory: [{ category: "<script>&", totalExpense: 6 }],
          };
        },
      };
    if (name === "./date") return date;
    if (name === "./exportFile")
      return {
        exportFile: async (_uri, _name, _mime, assertCurrent) => {
          beforeSave();
          assertCurrent();
          calls.push(["export"]);
          return output;
        },
      };
    if (name === "expo-asset")
      return {
        Asset: { loadAsync: async () => [{ localUri: "file:///logo" }] },
      };
    if (name === "expo-print")
      return {
        printToFileAsync: async ({ html }) => {
          calls.push(["print", html]);
          if (writeError) throw Error("native print failed");
          return { uri: "file:///generated.pdf" };
        },
      };
    if (name.includes("expo-file-system")) return native;
    if (name.endsWith(".png")) return 1;
    throw Error(name);
  });
  return { s, calls, current };
}
test("PDF optional date-only bounds, leap dates, empty data and escaping remain truthful", () => {
  const { s } = pdfHarness();
  assert.deepEqual(plain(s.reportDates("", "2028-02-29")), {
    startDate: "",
    endDate: "2028-02-29",
  });
  assert.throws(() => s.reportDates("2026-02-29", ""), /valid date range/);
  assert.throws(
    () => s.reportDates("2026-02-02", "2026-02-01"),
    /valid date range/,
  );
  const html = s.reportHtml(
    {
      totalIncome: 0,
      expensesByCategory: [{ category: "<script>&", totalExpense: 4 }],
    },
    "",
    "",
    "USD",
    "data:image/png;base64,x",
  );
  assert.ok(html.includes("&lt;script&gt;&amp;"));
  assert.ok(html.includes("$0.00"));
  assert.ok(html.includes("table-header-group"));
});
test("native export cancel cleans generated PDF and does not claim saving", async () => {
  const { s, calls } = pdfHarness();
  const result = await s.exportReport(
    "",
    "2026-12-31",
    "USD",
    new AbortController().signal,
    () => true,
  );
  assert.equal(result, "cancelled");
  assert.equal(calls[0][1], "/user/income-expense-report-download");
  assert.deepEqual(plain(calls[0][2]), {
    startDate: "",
    endDate: "2026-12-31",
  });
  assert.ok(
    calls.some((c) => c[0] === "delete" && c[1] === "file:///generated.pdf"),
  );
});
test("account/cancellation gates prevent PDF sharing; native print failure is not a zero report", async () => {
  let h = pdfHarness();
  await assert.rejects(
    h.s.exportReport("", "", "USD", new AbortController().signal, () => false),
    /cancelled/,
  );
  assert.equal(
    h.calls.some((c) => c[0] === "print"),
    false,
  );
  h = pdfHarness({ writeError: true });
  await assert.rejects(
    h.s.exportReport("", "", "USD", new AbortController().signal, () => true),
    /native print failed/,
  );
  assert.equal(
    h.calls.some((c) => c[0] === "export"),
    false,
  );
});
test("PDF save rechecks account after native handoff and retains safe stage diagnostics", async () => {
  let current = true;
  const { s, calls } = pdfHarness({ beforeSave: () => { current = false; } });
  const stages = [];
  await assert.rejects(
    s.exportReport("", "", "BDT", new AbortController().signal, () => current, (stage) => stages.push(stage)),
    /cancelled/,
  );
  assert.deepEqual(stages, ["report_request", "logo_load", "native_module_load", "pdf_generation", "file_save"]);
  assert.equal(calls.some((call) => call[0] === "export"), false);
  assert.ok(calls.some((call) => call[0] === "delete" && call[1] === "file:///generated.pdf"));
});
test("report queries separate accounts and rapid reversed periods; pending is not fabricated empty content", async () => {
  const { QueryClient } = require("@tanstack/react-query");
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  let first;
  const slow = new Promise((resolve) => (first = resolve));
  const a = client.fetchQuery({
    queryKey: ["reports", "A", "trend", { range: "thisMonth" }],
    queryFn: () => slow,
  });
  await client.fetchQuery({
    queryKey: ["reports", "A", "trend", { range: "lastMonth" }],
    queryFn: async () => ({ amount: 2 }),
  });
  first({ amount: 1 });
  await a;
  assert.equal(
    client.getQueryData(["reports", "A", "trend", { range: "lastMonth" }])
      .amount,
    2,
  );
  assert.equal(
    client.getQueryData(["reports", "B", "trend", { range: "lastMonth" }]),
    undefined,
  );
  client.clear();
});
