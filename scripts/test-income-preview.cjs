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
const productHelpers = loadSource("utils/product.ts");
const subscriptionConstants = loadSource("utils/constants/subscription.ts");
const { validateSubscriptionDraft } = loadSource(
  "utils/validators/subscriptionValidator.ts",
);

function validSubscription(overrides = {}) {
  return {
    ...subscriptionConstants.createInitialSubscriptionDraft(),
    serviceName: "Netflix",
    category: "Media & Entertainment",
    amount: "12.99",
    startDate: "2026-11-10",
    nextBillingDate: "2026-12-10",
    ...overrides,
  };
}

const subscriptionHelpers = loadSource("utils/subscription.ts");
const subscriptionNow = new Date(2026, 10, 10, 10, 0);
const subscriptionInput = (overrides = {}, alert = { kind: "email" }) => ({
  draft: validSubscription(overrides),
  alert,
});

test("Subscription snapshots trim values, preserve identity/artwork and clone custom rows", () => {
  const custom =
    loadSource("utils/alert.ts").createCustomAlertDraft(subscriptionNow);
  custom.rows[0].sms = true;
  const input = subscriptionInput(
    { serviceName: " Netflix ", cardLastDigits: "123" },
    { kind: "custom", custom },
  );
  const entry = subscriptionHelpers.createSubscriptionSnapshot("sub-1", input);
  assert.equal(entry.serviceName, "Netflix");
  assert.equal(entry.amount, 12.99);
  assert.equal(entry.cardLastDigits, "");
  assert.notEqual(entry.alert.custom.rows[0], custom.rows[0]);
  entry.alert.custom.rows[0].message = "Changed saved copy";
  assert.notEqual(custom.rows[0].message, entry.alert.custom.rows[0].message);
  entry.category.imageUrl = "https://example.test/category.png";
  const updated = subscriptionHelpers.createSubscriptionSnapshot(
    entry.id,
    subscriptionInput({ amount: "18.55" }),
    entry,
  );
  assert.equal(updated.id, entry.id);
  assert.equal(updated.createdAt, entry.createdAt);
  assert.equal(updated.category.imageUrl, entry.category.imageUrl);
  assert.notEqual(updated.category, entry.category);
  assert.equal(
    subscriptionHelpers.subscriptionEntryToDraft(updated).amount,
    "18.55",
  );
});

test("Subscription filters intersect inclusive Start dates, categories, methods and search without mutation", () => {
  const records = [
    subscriptionHelpers.createSubscriptionSnapshot(
      "a",
      subscriptionInput({ startDate: "2026-11-01" }),
    ),
    subscriptionHelpers.createSubscriptionSnapshot(
      "b",
      subscriptionInput({ startDate: "2026-11-05", paymentMethod: "Cash" }),
    ),
    subscriptionHelpers.createSubscriptionSnapshot(
      "c",
      subscriptionInput({
        startDate: "2026-11-10",
        category: "Digital Services",
      }),
    ),
  ];
  const filters = {
    startDate: "2026-11-01",
    endDate: "2026-11-05",
    categories: ["Media & Entertainment"],
    method: "Bank",
  };
  assert.deepEqual(
    subscriptionHelpers
      .filterSubscriptionEntries(records, filters, " NETFLIX ")
      .map((item) => item.id),
    ["a"],
  );
  assert.equal(
    subscriptionHelpers.filterSubscriptionEntries(records, filters, "missing")
      .length,
    0,
  );
  const reset = {
    startDate: "",
    endDate: "",
    categories: [],
    method: "Default",
  };
  assert.deepEqual(
    subscriptionHelpers
      .filterSubscriptionEntries(records, reset, "")
      .map((item) => item.id),
    ["c", "b", "a"],
  );
  assert.deepEqual(
    records.map((item) => item.id),
    ["a", "b", "c"],
  );
});

test("Subscription submit rejects invalid fields; Edit permits only unchanged historical billing dates", () => {
  assert.doesNotThrow(() =>
    subscriptionHelpers.assertValidSubscription(
      subscriptionInput(),
      undefined,
      subscriptionNow,
    ),
  );
  assert.throws(() =>
    subscriptionHelpers.assertValidSubscription(
      subscriptionInput({ amount: "0" }),
      undefined,
      subscriptionNow,
    ),
  );
  const historical = subscriptionInput({
    startDate: "2026-10-01",
    nextBillingDate: "2026-10-10",
  });
  const original = subscriptionHelpers.createSubscriptionSnapshot(
    "old",
    historical,
  );
  assert.throws(() =>
    subscriptionHelpers.assertValidSubscription(
      historical,
      undefined,
      subscriptionNow,
    ),
  );
  assert.doesNotThrow(() =>
    subscriptionHelpers.assertValidSubscription(
      historical,
      original,
      subscriptionNow,
    ),
  );
  assert.throws(() =>
    subscriptionHelpers.assertValidSubscription(
      subscriptionInput({ ...historical.draft, nextBillingDate: "2026-10-11" }),
      original,
      subscriptionNow,
    ),
  );
  assert.throws(() =>
    subscriptionHelpers.assertValidSubscription(
      subscriptionInput({ ...historical.draft, startDate: "2026-11-01" }),
      original,
      subscriptionNow,
    ),
  );
});

test("Subscription unchanged historical reminders survive Edit but changed expired reminders are rejected", () => {
  const custom = loadSource("utils/alert.ts").createCustomAlertDraft(
    new Date(2026, 9, 1, 10),
  );
  custom.rows[0].sms = true;
  const input = subscriptionInput({}, { kind: "custom", custom });
  const original = subscriptionHelpers.createSubscriptionSnapshot(
    "old-alert",
    input,
  );
  assert.doesNotThrow(() =>
    subscriptionHelpers.assertValidSubscription(
      input,
      original,
      subscriptionNow,
    ),
  );
  const changed = {
    ...custom,
    rows: custom.rows.map((row) => ({ ...row, message: "Changed message" })),
  };
  assert.throws(() =>
    subscriptionHelpers.assertValidSubscription(
      subscriptionInput({}, { kind: "custom", custom: changed }),
      original,
      subscriptionNow,
    ),
  );
});

test("Subscription counts use their own period and renewals remain explicitly date-only", () => {
  const entry = subscriptionHelpers.createSubscriptionSnapshot(
    "renew",
    subscriptionInput(),
  );
  const noAlert = subscriptionHelpers.createSubscriptionSnapshot(
    "none",
    subscriptionInput({}, { kind: null }),
  );
  const outside = subscriptionHelpers.createSubscriptionSnapshot(
    "outside",
    subscriptionInput({ startDate: "2026-10-01" }),
  );
  assert.deepEqual(
    subscriptionHelpers.buildSubscriptionOverview(
      [entry, noAlert, outside],
      "2026-11-01",
      "2026-11-30",
    ),
    { total: 2, alertsEnabled: 1 },
  );
  assert.deepEqual(subscriptionHelpers.getSubscriptionChannels(entry), [
    "Email",
  ]);
  const renewal = subscriptionHelpers.getSubscriptionRenewals([entry])[0];
  const date = new Date(renewal.scheduledAt);
  assert.equal(date.getHours(), 23);
  assert.equal(date.getMinutes(), 59);
  assert.equal(date.getMilliseconds(), 999);
  assert.match(renewal.subtitle, /date only/);
  assert.equal(
    subscriptionHelpers.getSubscriptionRenewals([
      { ...entry, endDate: "2026-12-01" },
    ]).length,
    0,
  );
});

test("Subscription alert Back targets and message templates are separate from warranty/payment defaults", () => {
  assert.deepEqual(subscriptionConstants.SUBSCRIPTION_PREVIOUS_STEP, {
    details: "details",
    "alert-selection": "details",
    "alert-config": "alert-selection",
  });
  const constants = loadSource("utils/constants/alert.ts");
  const templates = constants.SUBSCRIPTION_ALERT_MESSAGE_TEMPLATES;
  assert.equal(templates.length, 3);
  assert.equal(new Set(templates.map((item) => item.id)).size, 3);
  assert.equal(templates[0].name, constants.DEFAULT_SUBSCRIPTION_ALERT_MESSAGE);
  assert.match(templates[0].name, /subscription renewal/i);
  assert.ok(templates.every((item) => !/warranty|X Product/i.test(item.name)));
});

test("Subscription renewal reminders reuse future-time, per-row channel and message validation", () => {
  const alerts = loadSource("utils/alert.ts");
  const constants = loadSource("utils/constants/alert.ts");
  const now = new Date(2026, 10, 10, 10, 0);
  const draft = alerts.createCustomAlertDraft(now);
  draft.rows[0].message = constants.DEFAULT_SUBSCRIPTION_ALERT_MESSAGE;
  draft.rows[0].call = true;
  draft.rows[0].sms = true;
  assert.deepEqual(alerts.validateCustomAlertDraft(draft, now), { byId: {} });
  draft.rows[0].call = false;
  draft.rows[0].sms = false;
  draft.rows[0].message = " ";
  draft.rows[0].time = "09:00";
  const errors = alerts.validateCustomAlertDraft(draft, now).byId[
    draft.rows[0].id
  ];
  assert.ok(errors.channels);
  assert.ok(errors.message);
  assert.ok(errors.time);
});

test("Subscription standalone SVGs retain approved 20x20 geometry with no raster payload", () => {
  for (const name of ["digital", "gaming", "productivity", "finance"]) {
    const svg = fs.readFileSync(
      path.join(
        root,
        `assets/icons/transactions/subscription-category-${name}.svg`,
      ),
      "utf8",
    );
    assert.match(svg, /<svg[^>]*width="20"[^>]*height="20"/);
    assert.match(svg, /viewBox="0 0 20 20"/);
    assert.doesNotMatch(svg, /<image\b|<script\b|data:image\//i);
  }
});

test("Subscription defaults are fresh, keep End Date empty and expose eight unique categories", () => {
  const first = subscriptionConstants.createInitialSubscriptionDraft();
  const second = subscriptionConstants.createInitialSubscriptionDraft();
  assert.notEqual(first, second);
  assert.equal(first.endDate, "");
  assert.equal(first.billingFrequency, "monthly");
  assert.equal(first.paymentMethod, "Bank");
  assert.equal(first.isAutoRenewal, false);
  assert.equal(subscriptionConstants.SUBSCRIPTION_CATEGORY_OPTIONS.length, 8);
  assert.equal(
    new Set(
      subscriptionConstants.SUBSCRIPTION_CATEGORY_OPTIONS.map(
        (item) => item.id,
      ),
    ).size,
    8,
  );
  assert.deepEqual(validateSubscriptionDraft(first, first.startDate), {
    serviceName: "Enter a service name.",
    category: "Please select a subscription category.",
    amount: "Enter an amount.",
  });
});

test("Subscription accepts all four stable frequency IDs and positive decimals without changing its draft", () => {
  for (const { id } of subscriptionConstants.BILLING_FREQUENCY_OPTIONS) {
    const draft = validSubscription({ billingFrequency: id });
    const before = JSON.stringify(draft);
    assert.deepEqual(validateSubscriptionDraft(draft, "2026-11-10"), {});
    assert.equal(JSON.stringify(draft), before);
  }
  assert.ok(
    validateSubscriptionDraft(
      validSubscription({ billingFrequency: "invalid" }),
      "2026-11-10",
    ).billingFrequency,
  );
  for (const amount of ["", "0", "-1", "Infinity", "1e3", "12abc"]) {
    assert.ok(
      validateSubscriptionDraft(validSubscription({ amount }), "2026-11-10")
        .amount,
    );
  }
});

test("Subscription validates date order, future starts and optional expiry/card references", () => {
  const validate = (overrides) =>
    validateSubscriptionDraft(validSubscription(overrides), "2026-11-10");
  assert.ok(validate({ startDate: "2026-02-30" }).startDate);
  assert.ok(validate({ nextBillingDate: "" }).nextBillingDate);
  assert.ok(validate({ nextBillingDate: "2026-11-09" }).nextBillingDate);
  assert.ok(validate({ startDate: "2027-01-01" }).nextBillingDate);
  assert.deepEqual(
    validate({ startDate: "2027-01-01", nextBillingDate: "2027-02-01" }),
    {},
  );
  assert.ok(validate({ endDate: "2026-11-30" }).endDate);
  assert.ok(validate({ endDate: "2026-02-30" }).endDate);
  assert.deepEqual(validate({ endDate: "2026-12-10" }), {});
  assert.deepEqual(
    validate({ paymentMethod: "Credit Card", cardLastDigits: "" }),
    {},
  );
  assert.deepEqual(
    validate({ paymentMethod: "Credit Card", cardLastDigits: "007" }),
    {},
  );
  assert.ok(
    validate({ paymentMethod: "Credit Card", cardLastDigits: "1234" })
      .cardLastDigits,
  );
  assert.ok(
    validate({ paymentMethod: "Credit Card", cardLastDigits: "ab3" })
      .cardLastDigits,
  );
});
// Export checks mock the OS/file system; they never write personal files.
function loadExportWithMocks(
  platform,
  permissionGranted = true,
  failWrite = false,
) {
  const calls = [];
  const record =
    (name) =>
    async (...args) => {
      calls.push([name, ...args]);
    };
  const filesystem = {
    cacheDirectory: "file:///cache/",
    EncodingType: { Base64: "base64" },
    makeDirectoryAsync: record("mkdir"),
    copyAsync: record("copy"),
    deleteAsync: record("delete"),
    readAsStringAsync: async () => "original-bytes",
    writeAsStringAsync: async (...args) => {
      calls.push(["write", ...args]);
      if (failWrite) throw new Error("Storage full");
    },
    StorageAccessFramework: {
      requestDirectoryPermissionsAsync: async () => ({
        granted: permissionGranted,
        directoryUri: "content://chosen-folder",
      }),
      createFileAsync: async (...args) => {
        calls.push(["create", ...args]);
        return "content://new-document";
      },
    },
  };
  const mocks = {
    "expo-file-system/legacy": filesystem,
    "expo-sharing": {
      isAvailableAsync: async () => true,
      shareAsync: record("share"),
    },
    "react-native": { Platform: { OS: platform } },
  };
  const output = ts.transpileModule(
    fs.readFileSync(path.join(root, "utils/exportFile.ts"), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    },
  ).outputText;
  const module = { exports: {} };
  new vm.Script(
    "(function(require,module,exports){" + output + "\n})",
  ).runInThisContext()((name) => mocks[name], module, module.exports);
  return { calls, exportFile: module.exports.exportFile };
}

test("Android document cancellation never creates a destination or deletes the original", async () => {
  const { calls, exportFile } = loadExportWithMocks("android", false);
  assert.equal(
    await exportFile("file:///original.png", "invoice.png", "image/png"),
    "cancelled",
  );
  assert.equal(
    calls.some(([name]) => name === "create"),
    false,
  );
  assert.equal(
    calls.find(([name]) => name === "copy")[1].from,
    "file:///original.png",
  );
  assert.ok(
    calls
      .filter(([name]) => name === "delete")
      .every(([, uri]) => uri.startsWith("file:///cache/myspend-export-")),
  );
});

test("Android export cleans a newly-created incomplete file when writing fails", async () => {
  const { calls, exportFile } = loadExportWithMocks("android", true, true);
  await assert.rejects(
    exportFile("file:///original.png", "invoice.png", "image/png"),
    /Storage full/,
  );
  assert.ok(
    calls.some(
      ([name, uri]) => name === "delete" && uri === "content://new-document",
    ),
  );
  assert.ok(
    !calls.some(
      ([name, uri]) => name === "delete" && uri === "file:///original.png",
    ),
  );
});

test("iOS shares a temporary copy with the image filename and original MIME type", async () => {
  const { calls, exportFile } = loadExportWithMocks("ios");
  assert.equal(
    await exportFile("file:///original.heic", "product.heic", "image/heic"),
    "shared",
  );
  const share = calls.find(([name]) => name === "share");
  assert.ok(share[1].endsWith("/product.heic"));
  assert.equal(share[2].mimeType, "image/heic");
  assert.equal(
    calls.some(([name]) => name === "create"),
    false,
  );
});
const { validateProductDraft } = loadSource(
  "utils/validators/productValidator.ts",
);
const { validateIncomeDraft } = loadSource(
  "utils/validators/incomeValidator.ts",
);
const { validateExpenseDraft } = loadSource(
  "utils/validators/expenseValidator.ts",
);

test("Product Edit permits expired warranties without weakening Add validation", () => {
  const draft = {
    name: "Laptop",
    price: "1250.75",
    category: "Electronics",
    shopDetails: "Store",
    paymentMethod: "Cash",
    cardLastDigits: "",
    warrantyStartDate: "2020-01-01",
    warrantyEndDate: "2021-01-01",
    addToExpense: false,
  };
  assert.ok(validateProductDraft(draft).warrantyEndDate);
  assert.deepEqual(
    validateProductDraft(draft, { allowExpiredWarranty: true }),
    {},
  );
  assert.ok(
    validateProductDraft(
      { ...draft, warrantyEndDate: "2019-01-01" },
      { allowExpiredWarranty: true },
    ).warrantyEndDate,
  );
  assert.ok(
    validateProductDraft(
      { ...draft, price: "-5" },
      { allowExpiredWarranty: true },
    ).price,
  );
});

test("Product edit snapshots retain identity, artwork, links and independent documents", () => {
  const original = productHelpers.createProductSnapshot("product-1", {
    draft: {
      name: "Laptop",
      price: "1250.75",
      category: "Remote category",
      shopDetails: "Shop",
      paymentMethod: "Cash",
      cardLastDigits: "",
      warrantyStartDate: "2020-01-01",
      warrantyEndDate: "2021-01-01",
      addToExpense: true,
    },
    documents: {
      invoice: {
        uri: "file:///invoice.png",
        name: "invoice.png",
        width: 500,
        height: 900,
      },
      product: null,
    },
    alert: {
      kind: "custom",
      custom: {
        cardLastDigits: "",
        rows: [
          {
            id: "old",
            date: "2021-01-01",
            time: "09:00",
            message: "Warranty",
            call: false,
            sms: true,
          },
        ],
      },
    },
  });
  original.linkedExpenseId = "expense-1";
  original.category.imageUrl = "https://example.com/icon.png";
  const draft = productHelpers.productEntryToDraft(original);
  assert.equal(draft.price, "1250.75");
  const updated = productHelpers.applyProductEdit(original, {
    draft: { ...draft, name: "Updated laptop", addToExpense: false },
    documents: original.documents,
    alert: original.alert,
  });
  assert.equal(updated.id, original.id);
  assert.equal(updated.createdAt, original.createdAt);
  assert.equal(updated.linkedExpenseId, "expense-1");
  assert.equal(updated.addToExpense, true);
  assert.equal(updated.category.imageUrl, original.category.imageUrl);
  updated.documents.invoice.name = "changed.png";
  updated.alert.custom.rows[0].message = "changed";
  assert.equal(original.documents.invoice.name, "invoice.png");
  assert.equal(original.alert.custom.rows[0].message, "Warranty");
  assert.equal(original.name, "Laptop");
});

test("Document export names follow actual image format, not the cropped preview", () => {
  assert.deepEqual(
    productHelpers.getProductDocumentExportInfo({
      uri: "file:///photo.jpg",
      name: "Original photo.jpg",
      mimeType: "image/png",
    }),
    { name: "Original-photo.png", mimeType: "image/png" },
  );
  assert.deepEqual(
    productHelpers.getProductDocumentExportInfo({
      uri: "file:///photo.HEIC",
      name: "Product photo",
    }),
    { name: "Product-photo.heic", mimeType: "image/heic" },
  );
  assert.deepEqual(
    productHelpers.getProductDocumentExportInfo({
      uri: "https://example.com/photo.jpeg?token=private",
      name: "Invoice",
    }),
    { name: "Invoice.jpg", mimeType: "image/jpeg" },
  );
});
const { INITIAL_EXPENSE_DRAFT } = loadSource("utils/constants/transaction.ts");
const { getAlertSelectionTarget } = loadSource("utils/alert.ts");
const {
  createAlertRow,
  createCustomAlertDraft,
  formatAlertTime,
  validateCustomAlertDraft,
  hasCustomAlertErrors,
} = loadSource("utils/alert.ts");
const { isDateKeyInBounds } = loadSource("utils/date.ts");
const {
  applyExpenseDraft,
  expenseEntryToDraft,
  filterExpenseEntries,
  buildExpensePreviewOverview,
} = loadSource("utils/expense.ts");
const { EXPENSE_CATEGORY_OPTIONS: expenseCategories } = loadSource(
  "utils/constants/expense.ts",
);

function expenseFixture(overrides = {}) {
  return {
    id: "expense-test-1",
    name: "Coffee",
    amount: 12.75,
    date: "2025-04-10",
    category: expenseCategories[0],
    event: "Regular",
    paymentMethod: "Bank",
    transactionId: "REF-123",
    notes: "Morning drink",
    ...overrides,
  };
}

test("Expense edit round-trip retains decimals, IDs, artwork and alert metadata", () => {
  const entry = expenseFixture({ alert: { kind: "email" } });
  const draft = expenseEntryToDraft(entry);
  const changed = applyExpenseDraft(
    entry,
    { ...draft, name: " Tea ", amount: "5.25", notes: " Note " },
    expenseCategories,
  );
  assert.equal(changed.id, entry.id);
  assert.equal(changed.category, entry.category);
  assert.equal(changed.alert, entry.alert);
  assert.equal(changed.amount, 5.25);
  assert.equal(changed.name, "Tea");
  assert.equal(changed.notes, "Note");
  assert.equal(entry.name, "Coffee");
  assert.equal(entry.amount, 12.75);
});

test("Expense Cash edits remove digital references and category changes use matching artwork", () => {
  const entry = expenseFixture();
  const changed = applyExpenseDraft(
    entry,
    {
      ...expenseEntryToDraft(entry),
      category: "Transportation",
      paymentMethod: "Cash",
    },
    expenseCategories,
  );
  assert.equal(changed.transactionId, "");
  assert.equal(changed.category.iconKey, "transportation");
  const custom = applyExpenseDraft(
    entry,
    { ...expenseEntryToDraft(entry), category: "API category" },
    expenseCategories,
  );
  assert.equal(custom.category.name, "API category");
  assert.equal(custom.category.iconKey, undefined);
});

test("Expense search includes name/event/reference and intersects inclusive log filters", () => {
  const entries = [
    expenseFixture(),
    expenseFixture({
      id: "2",
      name: "Bus ticket",
      date: "2025-04-11",
      category: expenseCategories[1],
      paymentMethod: "Cash",
      event: "Travel",
      transactionId: "",
    }),
  ];
  const all = { startDate: "", endDate: "", categories: [], method: "Default" };
  assert.equal(
    filterExpenseEntries(entries, all, "coffee")[0].id,
    "expense-test-1",
  );
  assert.equal(filterExpenseEntries(entries, all, "travel")[0].id, "2");
  assert.equal(filterExpenseEntries(entries, all, "ref-123").length, 1);
  assert.equal(
    filterExpenseEntries(
      entries,
      {
        ...all,
        startDate: "2025-04-10",
        endDate: "2025-04-10",
        categories: ["Food & Dining"],
        method: "Bank",
      },
      "coffee",
    ).length,
    1,
  );
  assert.equal(
    filterExpenseEntries(entries, { ...all, method: "Cash" }, "coffee").length,
    0,
  );
  assert.equal(filterExpenseEntries(entries, all, "")[0].id, "2");
  assert.equal(entries[0].id, "expense-test-1");
});

test("Expense overview has independent period, real ranked sums and both balance signs", () => {
  const period = {
    startDate: "2025-04-01",
    endDate: "2025-04-30",
    label: "April",
  };
  const incomes = [{ id: "income", amount: 100, date: "2025-04-10" }];
  const entries = [
    expenseFixture({ amount: 30 }),
    expenseFixture({ id: "2", amount: 20 }),
    expenseFixture({ id: "outside", amount: 999, date: "2025-05-01" }),
  ];
  const stats = buildExpensePreviewOverview(entries, incomes, period);
  assert.equal(stats.expense, 50);
  assert.equal(stats.income, 100);
  assert.equal(stats.balance, 50);
  assert.equal(stats.topCategories.length, 1);
  assert.equal(stats.topCategories[0].amount, 50);
  assert.equal(stats.topCategories[0].changePercent, null);
  assert.equal(buildExpensePreviewOverview(entries, [], period).balance, -50);
  assert.equal(
    buildExpensePreviewOverview([], incomes, period).topCategories.length,
    0,
  );
});

test("Shared empty-state assets exist with their original design geometry", () => {
  const png = fs.readFileSync(
    path.join(root, "assets/illustrations/transaction-empty-summary.png"),
  );
  assert.ok(png.length > 500);
  assert.equal(png.readUInt32BE(16), 60);
  assert.equal(png.readUInt32BE(20), 60);
  const svg = fs.readFileSync(
    path.join(root, "assets/illustrations/transaction-empty-log.svg"),
    "utf8",
  );
  assert.match(svg.slice(0, 160), /width="48" height="48"/);
  for (const name of [
    "home-bottom-nav-add-expense-active.svg",
    "home-bottom-nav-home-outline-gray.svg",
  ]) {
    const icon = fs.readFileSync(
      path.join(root, "assets/icons/home", name),
      "utf8",
    );
    assert.match(icon.slice(0, 230), /width="32" height="32"/);
  }
});
const { getBelowPickerSpace } = loadSource("utils/pickerPosition.ts");
const { toTimeWheelValue, fromTimeWheelValue, getWheelIndex } =
  loadSource("utils/time.ts");

test("time wheels preserve every minute, including noon and midnight", () => {
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute++) {
      const value = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
      assert.equal(fromTimeWheelValue(toTimeWheelValue(value)), value);
    }
  }
  assert.equal(toTimeWheelValue("00:00").period, "AM");
  assert.equal(toTimeWheelValue("12:00").period, "PM");
  assert.equal(fromTimeWheelValue(toTimeWheelValue("invalid")), "09:00");
});

test("wheel selection rounds and clamps native scroll offsets", () => {
  assert.equal(getWheelIndex(-20, 44, 60), 0);
  assert.equal(getWheelIndex(70, 44, 60), 2);
  assert.equal(getWheelIndex(99999, 44, 60), 59);
  assert.equal(getWheelIndex(44, 44, 2), 1);
});

test("below-field popup fills short content before scrolling", () => {
  const result = getBelowPickerSpace({
    fieldBottom: 400,
    viewportHeight: 500,
    contentHeight: 450,
    offset: 0,
    panelHeight: 252,
  });
  assert.equal(result.targetOffset, 152);
  assert.equal(result.extraSpace, 202);
});

test("below-field popup uses existing scroll range and leaves fitting fields still", () => {
  const common = { viewportHeight: 500, contentHeight: 1000, panelHeight: 252 };
  const result = getBelowPickerSpace({
    ...common,
    fieldBottom: 400,
    offset: 100,
  });
  assert.equal(result.targetOffset, 252);
  assert.equal(result.extraSpace, 0);
  const fits = getBelowPickerSpace({ ...common, fieldBottom: 100, offset: 20 });
  assert.equal(fits.targetOffset, 20);
  assert.equal(fits.extraSpace, 0);
});
const { EXPENSE_ALERT_MESSAGE_TEMPLATES, DEFAULT_CARD_ALERT_MESSAGE } =
  loadSource("utils/constants/alert.ts");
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

test("alert selection with no choice skips configuration, like office Next", () => {
  assert.equal(getAlertSelectionTarget(null, false), "review");
  assert.equal(getAlertSelectionTarget(null, true), "review");
});
test("email alert configuration does not require the Custom plan flag", () => {
  assert.equal(getAlertSelectionTarget("email", false), "email-config");
  assert.equal(getAlertSelectionTarget("email", true), "email-config");
});
test("custom alert setup respects preview eligibility", () => {
  assert.equal(getAlertSelectionTarget("custom", false), "upgrade");
  assert.equal(getAlertSelectionTarget("custom", true), "custom-config");
});

test("Expense message templates retain the office payment examples, not warranty text", () => {
  assert.equal(EXPENSE_ALERT_MESSAGE_TEMPLATES.length, 3);
  assert.equal(
    new Set(EXPENSE_ALERT_MESSAGE_TEMPLATES.map((item) => item.id)).size,
    3,
  );
  assert.equal(
    EXPENSE_ALERT_MESSAGE_TEMPLATES[0].name,
    DEFAULT_CARD_ALERT_MESSAGE,
  );
  assert.ok(
    EXPENSE_ALERT_MESSAGE_TEMPLATES.every(
      (item) => item.name.trim() && !/warranty/i.test(item.name),
    ),
  );
});

test("custom multiline messages are valid, but empty text is rejected per alert ID", () => {
  const now = new Date(2026, 10, 5, 12);
  const draft = createCustomAlertDraft(now);
  const row = {
    ...draft.rows[0],
    message: "My payment reminder\nPlease check the bill.",
  };
  assert.equal(
    hasCustomAlertErrors(
      validateCustomAlertDraft({ ...draft, rows: [row] }, now),
    ),
    false,
  );
  const invalid = validateCustomAlertDraft(
    { ...draft, rows: [{ ...row, message: " \n " }] },
    now,
  );
  assert.ok(invalid.byId[row.id].message);
});

test("alert defaults stay in the future across local midnight", () => {
  const now = new Date(2026, 10, 5, 23, 30);
  const row = createAlertRow("first", now);
  assert.equal(row.date, "2026-11-06");
  assert.equal(row.time, "00:30");
  const draft = createCustomAlertDraft(now);
  assert.equal(draft.rows[0].call, true);
  assert.equal(draft.rows[0].sms, false);
  assert.equal(
    hasCustomAlertErrors(validateCustomAlertDraft(draft, now)),
    false,
  );
});

test("custom alerts validate channels per reminder and share one card reference", () => {
  const now = new Date(2026, 10, 5, 12);
  const draft = createCustomAlertDraft(now);
  const first = draft.rows[0];

  const invalid = {
    ...createAlertRow("second", now),
    call: false,
    sms: false,
  };

  const errors = validateCustomAlertDraft(
    { ...draft, rows: [first, invalid] },
    now,
  );

  assert.equal(errors.byId[first.id], undefined);
  assert.ok(errors.byId.second.channels);

  assert.equal(
    hasCustomAlertErrors(
      validateCustomAlertDraft(
        {
          ...draft,
          cardLastDigits: "2222",
          rows: [
            { ...first, call: true, sms: false },
            { ...invalid, call: false, sms: true },
          ],
        },
        now,
      ),
    ),
    false,
  );

  assert.ok(
    validateCustomAlertDraft({ ...draft, cardLastDigits: "12" }, now)
      .cardLastDigits,
  );

  assert.ok(
    validateCustomAlertDraft(
      { ...draft, cardLastDigits: "1234567890123456" },
      now,
    ).cardLastDigits,
  );

  assert.ok(validateCustomAlertDraft({ ...draft, rows: [] }, now).rows);
});

test("custom alert validation targets the correct row and rejects past schedules", () => {
  const now = new Date(2026, 10, 5, 12);
  const draft = createCustomAlertDraft(now);
  const row = {
    ...draft.rows[0],
    id: "invalid",
    date: "2026-11-04",
    message: " ",
  };
  const errors = validateCustomAlertDraft(
    { ...draft, rows: [draft.rows[0], row] },
    now,
  );
  assert.ok(errors.byId.invalid.date);
  assert.ok(errors.byId.invalid.message);
  assert.equal(errors.byId["alert-1"], undefined);
  assert.ok(
    validateCustomAlertDraft(
      { ...draft, rows: [{ ...row, date: "2026-11-05", time: "11:59" }] },
      now,
    ).byId.invalid.time,
  );
  assert.equal(formatAlertTime("00:30"), "12:30 AM");
  assert.equal(formatAlertTime("13:04"), "1:04 PM");
  assert.equal(formatAlertTime("25:00"), "");
});

test("calendar bounds distinguish transaction history from future reminders", () => {
  assert.equal(
    isDateKeyInBounds("2026-11-06", "0000-01-01", "2026-11-05"),
    false,
  );
  assert.equal(
    isDateKeyInBounds("2026-11-06", "2026-11-05", "9999-12-31"),
    true,
  );
  assert.equal(
    isDateKeyInBounds("2026-11-04", "2026-11-05", "9999-12-31"),
    false,
  );
  assert.equal(
    isDateKeyInBounds("2026-11-05", "2026-11-05", "9999-12-31"),
    true,
  );
  assert.equal(
    isDateKeyInBounds("2026-02-30", "0000-01-01", "9999-12-31"),
    false,
  );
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
