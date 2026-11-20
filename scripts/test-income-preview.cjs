// Runs pure preview-flow checks without a device or another package.
/* global __dirname */
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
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
const loanConstants = loadSource("utils/constants/loan.ts");
const { validateLoanDraft } = loadSource("utils/validators/loanValidator.ts");

function validLoan(overrides = {}) {
  return {
    ...loanConstants.createInitialLoanDraft(),
    loanName: "Home Loan",
    totalLoanAmount: "10000.50",
    instalmentAmount: "500.25",
    nextPaymentDate: "2026-12-10",
    ...overrides,
  };
}

const loanHelpers = loadSource("utils/loan.ts");
const notificationHelpers = loadSource("utils/notification.ts");
const reminderHelpers = loadSource("utils/reminder.ts");

test("Managed Email and Call/SMS rows survive normalization, filters, CSV and nearest reminder lookup", () => {
  const sources = notificationFixtures();
  const owner = sources.expenses[0];
  const row = owner.alert.custom.rows[0];
  owner.alert = reminderHelpers.applyReminderChange(
    owner.alert,
    {
      type: "row",
      expected: row,
      row: { ...row, email: true, call: false, sms: false },
    },
    new Date(2026, 10, 14),
  );
  const entries = notificationHelpers
    .collectNotificationEntries(sources)
    .filter((entry) => entry.source === "expense");
  assert.equal(entries.length, 2);
  const email = entries.find((entry) => entry.channels.includes("Email"));
  assert.equal(email.rowId, row.id);
  assert.equal(email.defaultSchedule, false);
  assert.ok(email.scheduledAt);
  assert.equal(
    notificationHelpers.getNextNotification(entries, new Date(2026, 10, 14).getTime()).id,
    email.id,
  );
  assert.deepEqual(reminderHelpers.getReminderChannels(owner.alert), [
    "SMS",
    "Email",
  ]);
  const filtered = notificationHelpers.filterNotificationEntries(entries, {
    startDate: "2026-12-10",
    endDate: "2026-12-10",
    categories: ["expense"],
    method: "Email",
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, email.id);
  assert.match(notificationHelpers.notificationEntriesToCsv(filtered), /Email/);
  assert.equal(notificationHelpers.getNotificationStats(entries).total, 2);
});

test("Managed Email rows reject mixed channels, missing methods and past changed schedules", () => {
  const { validateCustomAlertDraft, hasCustomAlertErrors } =
    loadSource("utils/alert.ts");
  const row = notificationFixtures().expenses[0].alert.custom.rows[0];
  const validate = (overrides) =>
    validateCustomAlertDraft(
      {
        cardLastDigits: "",
        rows: [{ ...row, call: false, sms: false, email: true, ...overrides }],
      },
      new Date(2026, 10, 14),
    );
  assert.equal(hasCustomAlertErrors(validate({})), false);
  assert.ok(validate({ call: true }).byId[row.id].channels);
  assert.ok(validate({ sms: true }).byId[row.id].channels);
  assert.ok(validate({ email: false }).byId[row.id].channels);
  assert.ok(validate({ date: "2026-11-01" }).byId[row.id].date);
});

test("Changing one Email reminder preserves sibling IDs and deleting the last retains its owner", () => {
  const original = notificationFixtures().expenses[0].alert;
  original.custom.rows[0] = {
    ...original.custom.rows[0],
    email: true,
    call: false,
    sms: false,
  };
  const before = JSON.stringify(original);
  const expected = original.custom.rows[0];
  const updated = reminderHelpers.applyReminderChange(
    original,
    {
      type: "row",
      expected,
      row: { ...expected, message: "Email changed" },
    },
    new Date(2026, 10, 14),
  );
  assert.deepEqual(updated.custom.rows[1], original.custom.rows[1]);
  assert.equal(JSON.stringify(original), before);
  assert.throws(
    () =>
      reminderHelpers.applyReminderChange(updated, {
        type: "row",
        expected,
        row: { ...expected, message: "Stale edit" },
      }),
    /changed/,
  );
  const remaining = reminderHelpers.applyReminderChange(updated, {
    type: "delete",
    rowId: expected.id,
  });
  assert.equal(remaining.custom.rows.length, 1);
  assert.deepEqual(
    reminderHelpers.applyReminderChange(remaining, {
      type: "delete",
      rowId: remaining.custom.rows[0].id,
    }),
    { kind: null },
  );
});

test("Log channel badges ignore skipped drafts and deduplicate active channels", () => {
  const custom = notificationFixtures().expenses[0].alert;
  assert.deepEqual(reminderHelpers.getReminderChannels(), []);
  assert.deepEqual(
    reminderHelpers.getReminderChannels({ kind: null, custom: custom.custom }),
    [],
  );
  assert.deepEqual(
    reminderHelpers.getReminderChannels({
      kind: "email",
      custom: custom.custom,
    }),
    ["Email"],
  );
  assert.deepEqual(reminderHelpers.getReminderChannels(custom), [
    "Call",
    "SMS",
  ]);
  assert.deepEqual(
    reminderHelpers.getReminderChannels({
      kind: "custom",
      custom: {
        cardLastDigits: "",
        rows: custom.custom.rows.map((row) => ({ ...row, date: "invalid" })),
      },
    }),
    [],
  );
});

test("Alert eligibility excludes Income and limits Expense to Credit Card", () => {
  const { canManageTransactionAlerts } = loadSource("utils/alert.ts");
  for (const method of [
    undefined,
    "",
    "Cash",
    "Bank",
    "Debit Card",
    "Credit Card",
  ]) {
    assert.equal(canManageTransactionAlerts("income", method), false);
    assert.equal(
      canManageTransactionAlerts("expense", method),
      method === "Credit Card",
    );
    for (const source of ["product", "subscription", "loan"])
      assert.equal(canManageTransactionAlerts(source, method), true);
  }
});

test("Notifications ignore legacy Income and non-Credit-Card Expense reminders", () => {
  const sources = notificationFixtures();
  sources.incomes = [{ id: "legacy-income", alert: { kind: "email" } }];
  const credit = sources.expenses[0];
  for (const method of ["Cash", "Bank", "Debit Card", ""]) {
    sources.expenses = [
      credit,
      { ...credit, id: method, paymentMethod: method },
    ];
    const entries = notificationHelpers.collectNotificationEntries(sources);
    assert.equal(entries.length, 5);
    assert.ok(!entries.some((entry) => entry.source === "income"));
    assert.deepEqual(
      entries
        .filter((entry) => entry.source === "expense")
        .map((entry) => entry.parentId),
      [credit.id, credit.id],
    );
  }
});

test("Expense payment-method edits require explicit reminder removal and preserve the original on rejection", () => {
  const expense = loadSource("utils/expense.ts");
  const original = {
    id: "expense-1",
    name: "Bill",
    amount: 25.5,
    date: "2026-11-10",
    category: { id: "utilities", name: "Utilities" },
    event: "",
    paymentMethod: "Credit Card",
    transactionId: "ref-1",
    notes: "Original",
    alert: { kind: "email" },
  };
  const before = JSON.stringify(original);
  const draft = { ...expense.expenseEntryToDraft(original), amount: "26.75" };
  const kept = expense.applyExpenseEdit(original, draft, []);
  assert.deepEqual(kept.alert, original.alert);
  assert.equal(kept.amount, 26.75);
  const cash = { ...draft, paymentMethod: "Cash" };
  assert.throws(
    () => expense.applyExpenseEdit(original, cash, []),
    /Remove Credit Card reminders/,
  );
  assert.equal(JSON.stringify(original), before);
  const changed = expense.applyExpenseEdit(original, cash, [], {
    type: "setup",
    setup: { kind: null },
    expected: original.alert,
  });
  assert.equal(changed.paymentMethod, "Cash");
  assert.deepEqual(changed.alert, { kind: null });
  assert.equal(changed.amount, 26.75);
  assert.equal(changed.id, original.id);
  assert.equal(changed.notes, original.notes);
  assert.equal(changed.transactionId, "");
  assert.equal(JSON.stringify(original), before);
  assert.throws(
    () =>
      expense.applyExpenseEdit(original, cash, [], {
        type: "setup",
        setup: { kind: null },
        expected: { kind: null },
      }),
    /changed/,
  );
  assert.equal(JSON.stringify(original), before);
});

test("New Subscription snapshots reach Notifications for Email and Custom; Skip creates no reminder", () => {
  const base = notificationFixtures();
  const custom = base.expenses[0].alert;
  for (const alert of [{ kind: null }, { kind: "email" }, custom]) {
    const entry = subscriptionHelpers.createSubscriptionSnapshot("new-sub", {
      draft: validSubscription(),
      alert,
    });
    const notifications = notificationHelpers.collectNotificationEntries({
      expenses: [],
      products: [],
      loans: [],
      subscriptions: [entry],
    });
    assert.equal(
      notifications.length,
      alert.kind === null ? 0 : alert.kind === "email" ? 1 : 2,
    );
    assert.ok(
      notifications.every(
        (row) =>
          row.source === "subscription" &&
          row.parentId === entry.id &&
          row.title === entry.serviceName,
      ),
    );
    const groups = notificationHelpers.groupNotificationEntries(
      notifications,
      "",
      [],
      [],
    );
    assert.equal(groups.length, alert.kind === null ? 0 : 1);
  }
});

test("Set Alert activates a skipped Subscription and Home reacts to its edits and deletion", () => {
  const now = new Date(2026, 10, 11, 8);
  const entry = subscriptionHelpers.createSubscriptionSnapshot("skipped-sub", {
    draft: validSubscription(),
    alert: { kind: null },
  });
  const sources = {
    expenses: [],
    products: [],
    loans: [],
    subscriptions: [entry],
  };
  assert.equal(
    notificationHelpers.collectNotificationEntries(sources).length,
    0,
  );
  entry.alert = reminderHelpers.applyReminderChange(
    entry.alert,
    {
      type: "setup",
      expected: { kind: null },
      setup: notificationFixtures().expenses[0].alert,
    },
    now,
  );
  let rows = notificationHelpers.collectNotificationEntries(sources);
  assert.equal(rows.length, 2);
  assert.equal(
    notificationHelpers.getNextNotification(rows, now.getTime()).rowId,
    "alert-1",
  );
  const original = entry.alert.custom.rows[0];
  entry.alert = reminderHelpers.applyReminderChange(
    entry.alert,
    {
      type: "row",
      expected: original,
      row: { ...original, date: "2026-12-15" },
    },
    now,
  );
  rows = notificationHelpers.collectNotificationEntries(sources);
  assert.equal(
    notificationHelpers.getNextNotification(rows, now.getTime()).rowId,
    "alert-2",
  );
  entry.alert = reminderHelpers.applyReminderChange(
    entry.alert,
    { type: "delete", rowId: "alert-1" },
    now,
  );
  entry.alert = reminderHelpers.applyReminderChange(
    entry.alert,
    { type: "delete", rowId: "alert-2" },
    now,
  );
  assert.equal(sources.subscriptions.length, 1);
  assert.equal(entry.serviceName, "Netflix");
  assert.equal(
    notificationHelpers.collectNotificationEntries(sources).length,
    0,
  );
});

test("Notification date, item type and channel filters intersect; reset restores undated Email", () => {
  const entries = notificationHelpers.collectNotificationEntries(
    notificationFixtures(),
  );
  const reset = notificationHelpers.createNotificationFilters();
  assert.equal(
    notificationHelpers.filterNotificationEntries(entries, reset).length,
    5,
  );
  assert.equal(
    notificationHelpers.filterNotificationEntries(entries, {
      ...reset,
      startDate: "2026-12-10",
      endDate: "2026-12-10",
      categories: ["Expense"],
      method: "SMS",
    }).length,
    1,
  );
  assert.equal(
    notificationHelpers.filterNotificationEntries(entries, {
      ...reset,
      method: "Email",
    }).length,
    1,
  );
  assert.equal(
    notificationHelpers.filterNotificationEntries(entries, {
      ...reset,
      method: "Email",
      startDate: "2026-01-01",
    }).length,
    0,
  );
  assert.equal(
    notificationHelpers.filterNotificationEntries(entries, {
      ...reset,
      categories: ["loan"],
    }).length,
    1,
  );
  assert.equal(
    notificationHelpers.filterNotificationEntries(entries, {
      ...reset,
      startDate: "2027-01-01",
    }).length,
    0,
  );
  assert.equal(notificationHelpers.getNotificationStats(entries).total, 5);
  assert.deepEqual(notificationHelpers.createNotificationFilters(), reset);
});

test("Home nearest reminder excludes past, undated and invalid times and advances on edits/deletion", () => {
  const entries = notificationHelpers.collectNotificationEntries(
    notificationFixtures(),
  );
  const timestamp = new Date(2026, 11, 10, 10, 0).getTime();
  const next = notificationHelpers.getNextNotification(entries, timestamp);
  assert.equal(next.scheduledAt, new Date(2026, 11, 10, 10, 30).getTime());
  const remaining = entries.filter(
    (entry) => entry.scheduledAt !== next.scheduledAt,
  );
  assert.equal(
    notificationHelpers.getNextNotification(remaining, timestamp).time,
    "11:00",
  );
  assert.equal(
    notificationHelpers.getNextNotification(
      entries,
      new Date(2028, 0, 1).getTime(),
    ),
    null,
  );
  assert.equal(
    notificationHelpers.getNextNotification(
      [{ ...next, scheduledAt: Infinity }],
      timestamp,
    ),
    null,
  );
  assert.deepEqual(
    notificationHelpers
      .getNotificationCountdown(timestamp + (1440 + 125) * 60_000, timestamp)
      .map((item) => item.value),
    ["01", "02", "05"],
  );
  assert.deepEqual(
    notificationHelpers
      .getNotificationCountdown(timestamp - 1, timestamp)
      .map((item) => item.value),
    ["00", "00", "00"],
  );
});

test("Reminder row editing snapshots data and preserves all sibling reminders and card reference", () => {
  const original = notificationFixtures().expenses[0].alert;
  const before = JSON.stringify(original);
  const row = {
    ...original.custom.rows[0],
    message: "Updated reminder",
    call: false,
  };
  const updated = reminderHelpers.applyReminderChange(
    original,
    { type: "row", row, expected: original.custom.rows[0] },
    new Date(2026, 10, 11),
  );
  assert.equal(JSON.stringify(original), before);
  assert.equal(updated.custom.rows.length, 2);
  assert.equal(updated.custom.rows[0].message, "Updated reminder");
  assert.deepEqual(updated.custom.rows[1], original.custom.rows[1]);
  assert.notEqual(updated.custom.rows[1], original.custom.rows[1]);
  row.message = "Later draft mutation";
  assert.equal(updated.custom.rows[0].message, "Updated reminder");
  assert.equal(updated.custom.cardLastDigits, original.custom.cardLastDigits);
});

test("Reminder mutation rejects stale/missing rows and invalid changed date/time/channel/message", () => {
  const original = notificationFixtures().expenses[0].alert;
  const expected = original.custom.rows[0];
  const now = new Date(2026, 10, 11);
  for (const fields of [
    { date: "2020-01-01" },
    { time: "99:00" },
    { message: " " },
    { call: false, sms: false },
  ]) {
    assert.throws(() =>
      reminderHelpers.applyReminderChange(
        original,
        { type: "row", row: { ...expected, ...fields }, expected },
        now,
      ),
    );
  }
  assert.throws(() =>
    reminderHelpers.applyReminderChange(
      original,
      { type: "row", row: { ...expected, id: "missing" }, expected },
      now,
    ),
  );
  assert.throws(() =>
    reminderHelpers.applyReminderChange(
      original,
      {
        type: "row",
        row: expected,
        expected: { ...expected, message: "stale" },
      },
      now,
    ),
  );
});

test("Reminder deletion removes one row, clears the last/Email and never mutates the parent", () => {
  const original = notificationFixtures().expenses[0].alert;
  const parent = {
    id: "test",
    amount: 500,
    paidAmount: 100,
    documents: { invoice: "original" },
    alert: original,
  };
  const updated = {
    ...parent,
    alert: reminderHelpers.applyReminderChange(parent.alert, {
      type: "delete",
      rowId: "alert-1",
    }),
  };
  assert.equal(updated.alert.custom.rows.length, 1);
  assert.equal(updated.alert.custom.rows[0].id, "alert-2");
  assert.equal(parent.alert.custom.rows.length, 2);
  assert.equal(updated.documents, parent.documents);
  assert.equal(updated.amount, parent.amount);
  assert.equal(updated.paidAmount, parent.paidAmount);
  assert.deepEqual(
    reminderHelpers.applyReminderChange(updated.alert, {
      type: "delete",
      rowId: "alert-2",
    }),
    { kind: null },
  );
  assert.deepEqual(
    reminderHelpers.applyReminderChange(
      { kind: "email" },
      { type: "delete", rowId: null },
    ),
    { kind: null },
  );
  assert.throws(() =>
    reminderHelpers.applyReminderChange(original, {
      type: "delete",
      rowId: "missing",
    }),
  );
  assert.throws(() =>
    reminderHelpers.applyReminderChange(original, {
      type: "delete",
      rowId: null,
    }),
  );
});

test("Full Alert Manager preserves unchanged historical rows and validates newly edited rows", () => {
  const original = notificationFixtures().expenses[0].alert;
  original.custom.rows[0].date = "2020-01-01";
  const now = new Date(2026, 10, 11);
  const setup = {
    ...original,
    custom: {
      ...original.custom,
      rows: original.custom.rows.map((row) => ({ ...row })),
    },
  };
  setup.custom.rows[1].message = "New message";
  const updated = reminderHelpers.applyReminderChange(
    original,
    { type: "setup", setup, expected: original },
    now,
  );
  assert.equal(updated.custom.rows[0].date, "2020-01-01");
  setup.custom.rows[0].message = "Changing a past reminder requires a new time";
  assert.throws(() =>
    reminderHelpers.applyReminderChange(
      original,
      { type: "setup", setup, expected: original },
      now,
    ),
  );
  assert.throws(() =>
    reminderHelpers.applyReminderChange(
      original,
      { type: "setup", setup: { kind: "email" }, expected: { kind: null } },
      now,
    ),
  );
});

test("Alert Manager can add first/remultiple reminders, switch Email/None and reject duplicate IDs", () => {
  const setup = notificationFixtures().expenses[0].alert;
  const now = new Date(2026, 10, 11);
  const saved = reminderHelpers.applyReminderChange(
    undefined,
    { type: "setup", setup, expected: { kind: null } },
    now,
  );
  assert.equal(saved.custom.rows.length, 2);
  assert.deepEqual(
    reminderHelpers.applyReminderChange(saved, {
      type: "setup",
      setup: { kind: "email" },
      expected: saved,
    }),
    { kind: "email" },
  );
  assert.deepEqual(
    reminderHelpers.applyReminderChange(saved, {
      type: "setup",
      setup: { kind: null },
      expected: saved,
    }),
    { kind: null },
  );
  setup.custom.rows.push({ ...setup.custom.rows[0] });
  assert.throws(() =>
    reminderHelpers.applyReminderChange(
      undefined,
      { type: "setup", setup, expected: { kind: null } },
      now,
    ),
  );
  assert.throws(() =>
    reminderHelpers.applyReminderChange(
      undefined,
      {
        type: "setup",
        setup: { kind: "custom", custom: { cardLastDigits: "", rows: [] } },
        expected: { kind: null },
      },
      now,
    ),
  );
});

test("Reminder CSV handles commas, quotes, newlines, Bangla, default schedules and spreadsheet formulas", () => {
  const entries = notificationHelpers.collectNotificationEntries(
    notificationFixtures(),
  );
  const csv = notificationHelpers.notificationEntriesToCsv([
    {
      ...entries[0],
      title: "=SUM(1,2)",
      message: 'বাংলা, "message"\nsecond line',
    },
    entries.find((entry) => entry.defaultSchedule),
  ]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes("'=SUM(1,2)"));
  assert.ok(csv.includes('বাংলা, ""message""\nsecond line'));
  assert.ok(csv.includes('"Default schedule"'));
  assert.equal(
    notificationHelpers.notificationEntriesToCsv([]).split("\r\n").length,
    1,
  );
});

function notificationFixtures() {
  const custom = {
    kind: "custom",
    custom: {
      cardLastDigits: "",
      rows: [
        {
          id: "alert-1",
          date: "2026-12-10",
          time: "10:30",
          message: "Payment reminder",
          call: true,
          sms: true,
        },
        {
          id: "alert-2",
          date: "2026-12-11",
          time: "11:00",
          message: "Warranty reminder",
          call: false,
          sms: true,
        },
      ],
    },
  };
  return {
    expenses: [
      {
        id: "same-id",
        name: "Laptop payment",
        paymentMethod: "Credit Card",
        category: { id: "loan", name: "Loan" },
        alert: custom,
      },
    ],
    products: [
      {
        id: "same-id",
        name: "Laptop warranty",
        category: { id: "computers", name: "Computers" },
        alert: custom,
      },
    ],
    loans: [
      {
        id: "same-id",
        loanName: "Home Loan",
        loanType: "instalment",
        alert: { kind: "email", custom: custom.custom },
      },
    ],
    subscriptions: [
      {
        id: "same-id",
        serviceName: "Figma",
        category: { id: "digital", name: "Digital" },
        alert: { kind: null, custom: custom.custom },
      },
    ],
  };
}

test("Notification adapter collects active reminders with source-scoped stable IDs and no mutations", () => {
  const sources = notificationFixtures();
  const before = JSON.stringify(sources);
  const entries = notificationHelpers.collectNotificationEntries(sources);
  assert.equal(entries.length, 5);
  assert.equal(new Set(entries.map((row) => row.id)).size, 5);
  assert.equal(JSON.stringify(sources), before);
  assert.deepEqual(
    notificationHelpers.collectNotificationEntries(sources),
    entries,
  );
  assert.equal(
    entries.filter((row) => row.source === "subscription").length,
    0,
  );
  assert.ok(
    entries
      .filter((row) => row.source === "expense")
      .every((row) => row.parentId === "same-id" && row.rowId),
  );
});

test("Notification totals count reminders once and each selected channel independently", () => {
  const entries = notificationHelpers.collectNotificationEntries(
    notificationFixtures(),
  );
  assert.deepEqual(notificationHelpers.getNotificationStats(entries), {
    total: 5,
    call: 2,
    sms: 4,
    email: 1,
  });
  const email = entries.find((row) => row.defaultSchedule);
  assert.equal(email.scheduledAt, null);
  assert.equal(email.date, null);
  assert.equal(email.time, null);
  assert.equal(email.rowId, null);
  assert.deepEqual(email.channels, ["Email"]);
});

test("Notification normalization ignores invalid/inactive drafts but preserves configured history", () => {
  const sources = notificationFixtures();
  const rows = sources.expenses[0].alert.custom.rows;
  rows.push({ ...rows[0] });
  rows.push({ ...rows[0], id: "bad-date", date: "2026-02-30" });
  rows.push({ ...rows[0], id: "bad-time", time: "25:00" });
  rows.push({ ...rows[0], id: "empty", message: " " });
  rows.push({ ...rows[0], id: "no-channel", call: false, sms: false });
  rows.push({ ...rows[0], id: "historical", date: "2020-01-01" });
  const entries = notificationHelpers.collectNotificationEntries(sources);
  assert.equal(entries.length, 7); // Both source fixtures share the supplied custom draft.
  assert.equal(entries.filter((row) => row.rowId === "historical").length, 2);
  assert.ok(!entries.some((row) => row.rowId?.startsWith("bad-")));
  assert.equal(entries.at(-1).defaultSchedule, true);
});

test("Notification groups preview four, expand, collapse and search without changing totals", () => {
  const sources = notificationFixtures();
  sources.products = [];
  const rows = sources.expenses[0].alert.custom.rows;
  for (let index = 3; index <= 7; index++)
    rows.push({ ...rows[0], id: `alert-${index}` });
  const entries = notificationHelpers.collectNotificationEntries(sources);
  const sections = notificationHelpers.groupNotificationEntries(
    entries,
    "",
    [],
    [],
  );
  assert.deepEqual(
    sections.map((section) => section.key),
    ["expense", "loan"],
  );
  assert.equal(sections[0].data.length, 4);
  assert.equal(sections[0].total, 7);
  assert.equal(
    notificationHelpers.groupNotificationEntries(
      entries,
      "",
      ["expense"],
      [],
    )[0].data.length,
    7,
  );
  assert.equal(
    notificationHelpers.groupNotificationEntries(
      entries,
      "",
      ["expense"],
      ["expense"],
    )[0].data.length,
    0,
  );
  assert.equal(
    notificationHelpers.groupNotificationEntries(entries, "  LAPTOP  ", [], [])
      .length,
    1,
  );
  assert.deepEqual(
    notificationHelpers.groupNotificationEntries(entries, "missing", [], []),
    [],
  );
  assert.equal(notificationHelpers.getNotificationStats(entries).total, 8);
});

test("Notification derivation follows parent edits/deletion and supports all four groups", () => {
  const sources = notificationFixtures();
  sources.subscriptions[0].alert = { kind: "email" };
  let entries = notificationHelpers.collectNotificationEntries(sources);
  assert.equal(
    notificationHelpers.groupNotificationEntries(entries, "", [], []).length,
    4,
  );
  sources.expenses[0] = {
    ...sources.expenses[0],
    name: "Updated name",
    alert: { kind: null },
  };
  sources.products = [];
  sources.loans = [];
  entries = notificationHelpers.collectNotificationEntries(sources);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].source, "subscription");
  sources.subscriptions = [];
  assert.deepEqual(notificationHelpers.collectNotificationEntries(sources), []);
  assert.deepEqual(notificationHelpers.getNotificationStats([]), {
    total: 0,
    call: 0,
    sms: 0,
    email: 0,
  });
});
const scheduleHelpers = loadSource("utils/loanSchedulePreview.ts");

test("Loan demo schedules are independent fixtures, never calculated from financial drafts", () => {
  const a = scheduleHelpers.createLoanSchedulePreview();
  const b = scheduleHelpers.createLoanSchedulePreview();
  assert.equal(a.length, 6);
  assert.equal(new Set(a.map((row) => row.installmentId)).size, 6);
  assert.ok(
    a.every(
      (row) => row.amount === 500 && !row.isPaid && !row.isAvailableAtExpense,
    ),
  );
  a[0].isPaid = true;
  assert.equal(b[0].isPaid, false);
  assert.equal(scheduleHelpers.hasLoanScheduleChanges(b, a), true);
  assert.equal(scheduleHelpers.hasLoanScheduleChanges(b, b), false);
});

test("Loan demo flags allow draft cancellation, commit independently and are idempotent", () => {
  const original = scheduleHelpers.createLoanSchedulePreview();
  const draft = original.map((row, index) => ({
    ...row,
    isPaid: index === 0,
    isAvailableAtExpense: index === 1,
  }));
  const cancelled = original.map((row) => ({ ...row }));
  assert.equal(
    scheduleHelpers.hasLoanScheduleChanges(original, cancelled),
    false,
  );
  const saved = scheduleHelpers.mergeLoanSchedulePreview(original, draft);
  assert.equal(original[0].isPaid, false);
  assert.equal(saved[0].isPaid, true);
  assert.equal(saved[0].isAvailableAtExpense, false);
  assert.equal(saved[1].isPaid, false);
  assert.equal(saved[1].isAvailableAtExpense, true);
  assert.deepEqual(
    scheduleHelpers.mergeLoanSchedulePreview(saved, draft),
    saved,
  );
  assert.deepEqual(
    scheduleHelpers.mergeLoanSchedulePreview(saved, original),
    saved,
  );
  assert.equal(scheduleHelpers.hasLoanScheduleChanges(saved, draft), false);
});

test("Loan demo updates cannot overwrite dates/amounts or inject unknown rows", () => {
  const original = scheduleHelpers.createLoanSchedulePreview();
  const saved = scheduleHelpers.mergeLoanSchedulePreview(original, [
    { ...original[0], dueDate: "1900-01-01", amount: -1, isPaid: true },
    { ...original[0], installmentId: "unknown", isPaid: true },
  ]);
  assert.equal(saved.length, original.length);
  assert.equal(saved[0].dueDate, original[0].dueDate);
  assert.equal(saved[0].amount, original[0].amount);
  assert.equal(saved[0].isPaid, true);
  assert.equal(saved[1].isPaid, false);
});
const loanNow = new Date(2026, 10, 11, 10);
const loanInput = (overrides = {}, alert = { kind: "email" }) => ({
  draft: validLoan(overrides),
  alert,
});

test("Loan log filters intersect next-payment dates/type/search and never invent payment methods", () => {
  const a = loanHelpers.createLoanSnapshot(
    "a",
    loanInput({ loanName: "Home Loan", nextPaymentDate: "2026-12-01" }),
    1,
  );
  const b = loanHelpers.createLoanSnapshot(
    "b",
    loanInput({ loanName: "Car Loan", nextPaymentDate: "2026-12-10" }),
    2,
  );
  const c = loanHelpers.createLoanSnapshot(
    "c",
    loanInput({
      loanName: "Home Interest",
      loanType: "interest",
      interestPercentage: "5.5",
      nextPaymentDate: "2026-12-10",
    }),
    3,
  );
  const records = [a, b, c];
  const reset = {
    startDate: "",
    endDate: "",
    categories: [],
    method: "Default",
  };
  assert.deepEqual(
    loanHelpers.filterLoanEntries(records, reset, "").map((entry) => entry.id),
    ["c", "b", "a"],
  );
  const filter = {
    ...reset,
    startDate: "2026-12-01",
    endDate: "2026-12-10",
    categories: ["Installment"],
  };
  assert.deepEqual(
    loanHelpers
      .filterLoanEntries(records, filter, " HOME ")
      .map((entry) => entry.id),
    ["a"],
  );
  assert.deepEqual(
    loanHelpers
      .filterLoanEntries(records, { ...filter, startDate: "2026-12-10" }, "")
      .map((entry) => entry.id),
    ["b"],
  );
  assert.equal(
    loanHelpers.filterLoanEntries(records, { ...reset, method: "Cash" }, "")
      .length,
    3,
  );
  assert.deepEqual(
    records.map((entry) => entry.id),
    ["a", "b", "c"],
  );
});

test("Loan paid progress is bounded and completed installments have no next payment", () => {
  const entry = loanHelpers.createLoanSnapshot(
    "progress",
    loanInput({
      totalLoanAmount: "1000",
      paidAmount: "250",
      instalmentAmount: "100",
    }),
  );
  assert.equal(loanHelpers.getLoanPaidPercent(entry), 25);
  assert.equal(loanHelpers.isLoanCompleted(entry), false);
  assert.equal(loanHelpers.getLoanNextPaymentAmount(entry), 100);
  const done = { ...entry, paidAmount: 1000 };
  assert.equal(loanHelpers.isLoanCompleted(done), true);
  assert.equal(loanHelpers.getLoanNextPaymentAmount(done), 0);
  assert.equal(
    loanHelpers.getLoanPaidPercent({ ...entry, paidAmount: 2000 }),
    100,
  );
  assert.equal(loanHelpers.getLoanPaidPercent({ ...entry, paidAmount: -1 }), 0);
  assert.equal(
    loanHelpers.getLoanPaidPercent({ ...entry, totalLoanAmount: 0 }),
    0,
  );
  const interest = loanHelpers.createLoanSnapshot(
    "interest",
    loanInput({
      loanType: "interest",
      totalLoanAmount: "10000",
      interestPercentage: "5.5",
    }),
  );
  assert.equal(loanHelpers.getLoanNextPaymentAmount(interest), 550);
  assert.equal(
    loanHelpers.getLoanNextPaymentAmount({
      ...interest,
      interestPercentage: Infinity,
    }),
    null,
  );
});

test("Loan overview totals are independent of log filters; upcoming excludes completed/expired/past dates", () => {
  const record = (id, date, paid = "0") =>
    loanHelpers.createLoanSnapshot(
      id,
      loanInput({
        totalLoanAmount: "1000",
        paidAmount: paid,
        nextPaymentDate: date,
      }),
    );
  const records = [
    record("past", "2026-11-10"),
    record("future", "2026-12-10"),
    record("done", "2026-11-11", "1000"),
    { ...record("expired", "2026-11-11"), endDate: "2026-11-10" },
    record("today", "2026-11-11"),
  ];
  const before = JSON.stringify(records);
  const stats = loanHelpers.buildLoanOverview(records, "2026-11-11");
  assert.equal(stats.totalLoan, 5000);
  assert.equal(stats.highestLoan, 1000);
  assert.equal(stats.upcoming.id, "today");
  assert.equal(JSON.stringify(records), before);
  assert.deepEqual(loanHelpers.buildLoanOverview([], "2026-11-11"), {
    totalLoan: 0,
    highestLoan: 0,
    upcoming: null,
  });
});

test("Loan groups preserve type order and counts when collapsed without mutating records", () => {
  const a = loanHelpers.createLoanSnapshot("a", loanInput());
  const b = loanHelpers.createLoanSnapshot(
    "b",
    loanInput({ loanType: "interest", interestPercentage: "5" }),
  );
  const groups = loanHelpers.groupLoanEntries([b, a], ["instalment"]);
  assert.deepEqual(
    groups.map((group) => group.key),
    ["instalment", "interest"],
  );
  assert.equal(groups[0].count, 1);
  assert.deepEqual(groups[0].data, []);
  assert.equal(groups[1].data[0], b);
  assert.equal(loanHelpers.groupLoanEntries([a])[0].data[0], a);
  assert.deepEqual(loanHelpers.groupLoanEntries([]), []);
});

test("Loan row channel badges derive from configured alerts rather than fixture counts", () => {
  assert.deepEqual(loanHelpers.getLoanChannels({ kind: null }), []);
  assert.deepEqual(loanHelpers.getLoanChannels({ kind: "email" }), ["Email"]);
  const custom = loadSource("utils/alert.ts").createCustomAlertDraft(loanNow);
  custom.rows.push({
    ...custom.rows[0],
    id: "sms-row",
    call: false,
    sms: true,
  });
  assert.deepEqual(loanHelpers.getLoanChannels({ kind: "custom", custom }), [
    "Call",
    "SMS",
  ]);
});

test("Loan Edit round-trips decimals, preserves identity and changes only its saved snapshot", () => {
  const original = loanHelpers.createLoanSnapshot(
    "edit",
    loanInput({ paidAmount: "100.25" }),
    1234,
  );
  const draft = loanHelpers.loanEntryToDraft(original);
  assert.equal(draft.paidAmount, "100.25");
  const before = JSON.stringify(original);
  const edited = loanHelpers.applyLoanDraft(
    original,
    {
      draft: {
        ...draft,
        loanName: " Updated Home Loan ",
        totalLoanAmount: "11000.75",
        instalmentAmount: "550.25",
      },
      alert: original.alert,
    },
    loanNow,
  );
  assert.equal(edited.id, original.id);
  assert.equal(edited.createdAt, 1234);
  assert.equal(edited.loanName, "Updated Home Loan");
  assert.equal(edited.totalLoanAmount, 11000.75);
  assert.equal(edited.instalmentAmount, 550.25);
  assert.equal(JSON.stringify(original), before);
  const interest = loanHelpers.applyLoanDraft(
    original,
    {
      draft: { ...draft, loanType: "interest", interestPercentage: "7.25" },
      alert: { kind: null },
    },
    loanNow,
  );
  assert.equal(interest.instalmentAmount, undefined);
  assert.equal(interest.paidAmount, 0);
  assert.equal(interest.interestPercentage, 7.25);
});

test("Loan Edit retains unchanged historical dates without weakening Add or date ordering", () => {
  const original = loanHelpers.createLoanSnapshot(
    "historical",
    loanInput({ nextPaymentDate: "2026-10-01", endDate: "2026-10-31" }),
  );
  const input = {
    draft: loanHelpers.loanEntryToDraft(original),
    alert: original.alert,
  };
  assert.throws(() => loanHelpers.assertValidLoanSubmission(input, loanNow));
  assert.doesNotThrow(() =>
    loanHelpers.applyLoanDraft(original, input, loanNow),
  );
  assert.throws(() =>
    loanHelpers.applyLoanDraft(
      original,
      { ...input, draft: { ...input.draft, nextPaymentDate: "2026-10-02" } },
      loanNow,
    ),
  );
  assert.throws(() =>
    loanHelpers.applyLoanDraft(
      original,
      { ...input, draft: { ...input.draft, endDate: "2026-09-30" } },
      loanNow,
    ),
  );
  assert.throws(() =>
    loanHelpers.applyLoanDraft(
      original,
      { ...input, draft: { ...input.draft, paidAmount: "9999999" } },
      loanNow,
    ),
  );
});

test("Loan Edit allows unchanged expired reminders but validates changes and copies saved rows", () => {
  const custom = loadSource("utils/alert.ts").createCustomAlertDraft(
    new Date(2026, 9, 1, 10),
  );
  const original = loanHelpers.createLoanSnapshot(
    "old-alert",
    loanInput({}, { kind: "custom", custom }),
  );
  const input = {
    draft: loanHelpers.loanEntryToDraft(original),
    alert: original.alert,
  };
  const edited = loanHelpers.applyLoanDraft(original, input, loanNow);
  assert.notEqual(edited.alert.custom.rows[0], original.alert.custom.rows[0]);
  const changed = {
    ...custom,
    rows: custom.rows.map((row) => ({
      ...row,
      message: "Changed expired reminder",
    })),
  };
  assert.throws(() =>
    loanHelpers.applyLoanDraft(
      original,
      { ...input, alert: { kind: "custom", custom: changed } },
      loanNow,
    ),
  );
  assert.deepEqual(
    loanHelpers.applyLoanDraft(
      original,
      { ...input, alert: { kind: "email" } },
      loanNow,
    ).alert,
    { kind: "email" },
  );
});

test("Loan overview and unrestricted Reset results reflect edits/deletion instead of restoring fixtures", () => {
  const a = loanHelpers.createLoanSnapshot(
    "a",
    loanInput({ totalLoanAmount: "1000", paidAmount: "0" }),
  );
  const b = loanHelpers.createLoanSnapshot(
    "b",
    loanInput({ totalLoanAmount: "2000", paidAmount: "0" }),
  );
  const changed = loanHelpers.applyLoanDraft(
    a,
    {
      draft: {
        ...loanHelpers.loanEntryToDraft(a),
        totalLoanAmount: "3000",
        paidAmount: "3000",
      },
      alert: a.alert,
    },
    loanNow,
  );
  assert.equal(
    loanHelpers.buildLoanOverview([changed, b], "2026-11-11").highestLoan,
    3000,
  );
  assert.equal(loanHelpers.isLoanCompleted(changed), true);
  const remaining = [changed, b].filter((entry) => entry.id !== "b");
  assert.deepEqual(
    loanHelpers
      .filterLoanEntries(
        remaining,
        { startDate: "", endDate: "", categories: [], method: "Default" },
        "",
      )
      .map((entry) => entry.id),
    ["a"],
  );
  assert.equal(
    loanHelpers.buildLoanOverview(remaining, "2026-11-11").totalLoan,
    3000,
  );
  assert.equal(
    loanHelpers.buildLoanOverview(remaining, "2026-11-11").upcoming,
    null,
  );
});

test("Loan Submit revalidates fields and selected custom reminders before saving", () => {
  assert.doesNotThrow(() =>
    loanHelpers.assertValidLoanSubmission(loanInput(), loanNow),
  );
  assert.throws(() =>
    loanHelpers.assertValidLoanSubmission(
      loanInput({ totalLoanAmount: "0" }),
      loanNow,
    ),
  );
  assert.throws(() =>
    loanHelpers.assertValidLoanSubmission(
      loanInput({ nextPaymentDate: "2026-11-10" }),
      loanNow,
    ),
  );
  assert.throws(() =>
    loanHelpers.assertValidLoanSubmission(
      loanInput({}, { kind: "custom" }),
      loanNow,
    ),
  );
  const custom = loadSource("utils/alert.ts").createCustomAlertDraft(loanNow);
  custom.rows[0].message = "Loan installment due soon";
  assert.doesNotThrow(() =>
    loanHelpers.assertValidLoanSubmission(
      loanInput({}, { kind: "custom", custom }),
      loanNow,
    ),
  );
  custom.rows[0].time = "09:00";
  assert.throws(() =>
    loanHelpers.assertValidLoanSubmission(
      loanInput({}, { kind: "custom", custom }),
      loanNow,
    ),
  );
});

test("Loan Skip ignores unfinished alerts without mutating their editable draft", () => {
  const custom = { cardLastDigits: "12", rows: [] };
  const before = JSON.stringify(custom);
  const skipped = loanInput({}, { kind: null, custom });
  assert.doesNotThrow(() =>
    loanHelpers.assertValidLoanSubmission(skipped, loanNow),
  );
  const snapshot = loanHelpers.createLoanSnapshot("skipped", skipped);
  assert.deepEqual(snapshot.alert, { kind: null });
  assert.equal(JSON.stringify(custom), before);
});

test("Loan snapshots preserve decimals and only the active type-specific amounts", () => {
  const installment = loanHelpers.createLoanSnapshot(
    "loan-1",
    loanInput({
      loanName: " Home Loan ",
      paidAmount: "100.10",
      interestPercentage: "unfilled hidden field",
    }),
    1234,
  );
  assert.equal(installment.id, "loan-1");
  assert.equal(installment.createdAt, 1234);
  assert.equal(installment.loanName, "Home Loan");
  assert.equal(installment.totalLoanAmount, 10000.5);
  assert.equal(installment.paidAmount, 100.1);
  assert.equal(installment.instalmentAmount, 500.25);
  assert.equal(installment.interestPercentage, undefined);
  const interest = loanHelpers.createLoanSnapshot(
    "loan-2",
    loanInput({
      loanType: "interest",
      interestPercentage: "5.75",
      paidAmount: "bad",
      instalmentAmount: "bad",
    }),
  );
  assert.equal(interest.paidAmount, 0);
  assert.equal(interest.instalmentAmount, undefined);
  assert.equal(interest.interestPercentage, 5.75);
});

test("Loan saved alert rows are independent of subsequent draft edits", () => {
  const custom = loadSource("utils/alert.ts").createCustomAlertDraft(loanNow);
  const input = loanInput({}, { kind: "custom", custom });
  const saved = loanHelpers.createLoanSnapshot("copied", input);
  assert.notEqual(saved.alert.custom, custom);
  assert.notEqual(saved.alert.custom.rows, custom.rows);
  assert.notEqual(saved.alert.custom.rows[0], custom.rows[0]);
  custom.rows[0].message = "Changed draft";
  custom.rows.push({ ...custom.rows[0], id: "later" });
  assert.notEqual(saved.alert.custom.rows[0].message, "Changed draft");
  assert.equal(saved.alert.custom.rows.length, 1);
});

test("Loan Review labels show Default, None, and actual channels across reminder rows", () => {
  assert.equal(
    loanHelpers.getLoanAlertLabel({ kind: "email" }),
    "Default Alert",
  );
  assert.equal(
    loanHelpers.getLoanAlertLabel({ kind: null }),
    "No alert selected",
  );
  const custom = loadSource("utils/alert.ts").createCustomAlertDraft(loanNow);
  const alert = { kind: "custom", custom };
  assert.equal(
    loanHelpers.getLoanAlertLabel(alert),
    "Custom Alert (Call Only)",
  );
  custom.rows[0].call = false;
  custom.rows[0].sms = true;
  assert.equal(loanHelpers.getLoanAlertLabel(alert), "Custom Alert (SMS Only)");
  custom.rows.push({
    ...custom.rows[0],
    id: "call-row",
    call: true,
    sms: false,
  });
  assert.equal(
    loanHelpers.getLoanAlertLabel(alert),
    "Custom Alert (Call & SMS)",
  );
});

test("Loan alert navigation returns to the prior step and templates stay Loan-specific", () => {
  assert.deepEqual(loanConstants.LOAN_PREVIOUS_STEP, {
    details: "details",
    "alert-selection": "details",
    "alert-config": "alert-selection",
  });
  const constants = loadSource("utils/constants/alert.ts");
  assert.equal(constants.LOAN_ALERT_MESSAGE_TEMPLATES.length, 3);
  assert.equal(
    new Set(constants.LOAN_ALERT_MESSAGE_TEMPLATES.map((item) => item.id)).size,
    3,
  );
  assert.equal(
    constants.LOAN_ALERT_MESSAGE_TEMPLATES[0].name,
    constants.DEFAULT_LOAN_ALERT_MESSAGE,
  );
  assert.match(constants.DEFAULT_LOAN_ALERT_MESSAGE, /loan payment/i);
  assert.ok(
    constants.LOAN_ALERT_MESSAGE_TEMPLATES.every(
      (item) => !/X Product|warranty|subscription/i.test(item.name),
    ),
  );
});

test("Loan custom reminders reuse optional shared 3-4 card digits and per-row channel validation", () => {
  const alerts = loadSource("utils/alert.ts");
  const { DEFAULT_LOAN_ALERT_MESSAGE } = loadSource("utils/constants/alert.ts");
  const now = new Date(2026, 10, 11, 10);
  const draft = alerts.createCustomAlertDraft(now);
  draft.rows[0].message = DEFAULT_LOAN_ALERT_MESSAGE;
  for (const value of ["", "123", "1234"]) {
    draft.cardLastDigits = value;
    assert.deepEqual(alerts.validateCustomAlertDraft(draft, now), { byId: {} });
  }
  draft.cardLastDigits = "12";
  assert.ok(alerts.validateCustomAlertDraft(draft, now).cardLastDigits);
  draft.cardLastDigits = "";
  draft.rows.push({
    ...alerts.createAlertRow("loan-second", now),
    message: DEFAULT_LOAN_ALERT_MESSAGE,
    call: false,
    sms: false,
  });
  const errors = alerts.validateCustomAlertDraft(draft, now);
  assert.equal(errors.byId[draft.rows[0].id], undefined);
  assert.ok(errors.byId["loan-second"].channels);
  draft.rows[1].sms = true;
  draft.rows[1].call = true;
  assert.deepEqual(alerts.validateCustomAlertDraft(draft, now), { byId: {} });
  draft.rows[1].message = " ";
  draft.rows[1].time = "09:00";
  const invalid = alerts.validateCustomAlertDraft(draft, now).byId[
    "loan-second"
  ];
  assert.ok(invalid.message);
  assert.ok(invalid.time);
});

test("Loan defaults are fresh, optional expiry is empty, and cycles match the office Add form", () => {
  const first = loanConstants.createInitialLoanDraft();
  const second = loanConstants.createInitialLoanDraft();
  assert.notEqual(first, second);
  assert.equal(first.loanType, "instalment");
  assert.equal(first.installmentCycle, "monthly");
  assert.equal(first.endDate, "");
  assert.equal(first.paidAmount, "");
  assert.deepEqual(
    loanConstants.LOAN_TYPE_OPTIONS.map((item) => item.id),
    ["instalment", "interest"],
  );
  assert.deepEqual(
    loanConstants.LOAN_CYCLE_OPTIONS.map((item) => item.months),
    [1, 3, 6, 12],
  );
  assert.deepEqual(
    Object.keys(validateLoanDraft(first, first.nextPaymentDate)),
    ["loanName", "totalLoanAmount", "instalmentAmount"],
  );
});

test("Loan decimals and optional paid amount are valid without mutating the draft", () => {
  const draft = validLoan({ paidAmount: "0" });
  const before = JSON.stringify(draft);
  assert.deepEqual(validateLoanDraft(draft, "2026-11-11"), {});
  assert.equal(JSON.stringify(draft), before);
  assert.deepEqual(validateLoanDraft(validLoan(), "2026-11-11"), {});
  for (const cycle of loanConstants.LOAN_CYCLE_OPTIONS)
    assert.deepEqual(
      validateLoanDraft(
        validLoan({ installmentCycle: cycle.id }),
        "2026-11-11",
      ),
      {},
    );
});

test("Loan rejects malformed money, overpayment, invalid types and unknown cycles", () => {
  for (const value of ["", "0", "-1", "Infinity", "1e3", "1,000", "2.3.4"])
    assert.ok(
      validateLoanDraft(validLoan({ totalLoanAmount: value }), "2026-11-11")
        .totalLoanAmount,
    );
  assert.ok(
    validateLoanDraft(validLoan({ paidAmount: "10000.51" }), "2026-11-11")
      .paidAmount,
  );
  assert.ok(
    validateLoanDraft(validLoan({ paidAmount: "-1" }), "2026-11-11").paidAmount,
  );
  assert.ok(
    validateLoanDraft(validLoan({ instalmentAmount: "0" }), "2026-11-11")
      .instalmentAmount,
  );
  assert.ok(
    validateLoanDraft(validLoan({ loanType: "unknown" }), "2026-11-11")
      .loanType,
  );
  assert.ok(
    validateLoanDraft(validLoan({ installmentCycle: "weekly" }), "2026-11-11")
      .installmentCycle,
  );
  assert.ok(
    validateLoanDraft(validLoan({ loanName: "  " }), "2026-11-11").loanName,
  );
});

test("Loan Type validates only active fields while retaining both type-specific drafts", () => {
  const interest = validLoan({
    loanType: "interest",
    interestPercentage: "5.75",
    instalmentAmount: "bad",
    paidAmount: "bad",
  });
  assert.deepEqual(validateLoanDraft(interest, "2026-11-11"), {});
  assert.equal(interest.instalmentAmount, "bad");
  for (const value of ["", "0", "-5", "5%", "Infinity"])
    assert.ok(
      validateLoanDraft(
        { ...interest, interestPercentage: value },
        "2026-11-11",
      ).interestPercentage,
    );
  assert.deepEqual(
    validateLoanDraft(validLoan({ interestPercentage: "bad" }), "2026-11-11"),
    {},
  );
});

test("Loan calendars permit future payments and inclusive expiry, never past or reversed dates", () => {
  assert.deepEqual(
    validateLoanDraft(
      validLoan({ nextPaymentDate: "2026-11-11", endDate: "2026-11-11" }),
      "2026-11-11",
    ),
    {},
  );
  assert.ok(
    validateLoanDraft(
      validLoan({ nextPaymentDate: "2026-11-10" }),
      "2026-11-11",
    ).nextPaymentDate,
  );
  assert.ok(
    validateLoanDraft(
      validLoan({ nextPaymentDate: "2026-02-30" }),
      "2026-11-11",
    ).nextPaymentDate,
  );
  assert.ok(
    validateLoanDraft(validLoan({ endDate: "2026-12-09" }), "2026-11-11")
      .endDate,
  );
  assert.ok(
    validateLoanDraft(validLoan({ endDate: "2026-02-30" }), "2026-11-11")
      .endDate,
  );
});

test("Loan picker symbols reuse the exact office SVGs with intrinsic geometry", () => {
  // Approved office-file digests keep this test independent of the reference repo.
  for (const [name, size, digest] of [
    [
      "installment",
      20,
      "6d277e9e44c3518377fe79838f963ffc162dd17dc753f535ba2adc1c9d10b6a9",
    ],
    [
      "interest",
      16,
      "e18bd0a6ef1330201f9a7fcf956b9e8a0a51fe3a5f8577d72ba29def010a7c62",
    ],
  ]) {
    const copied = fs.readFileSync(
      path.join(root, `assets/icons/transactions/loan-type-${name}.svg`),
      "utf8",
    );
    // Normalize Git's optional Windows line endings before checking original artwork.
    assert.equal(
      createHash("sha256").update(copied.replace(/\r\n/g, "\n")).digest("hex"),
      digest,
    );
    assert.ok(copied.includes(`viewBox="0 0 ${size} ${size}"`));
    assert.doesNotMatch(copied, /<image\b|<script\b|data:image\//i);
  }
});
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
      "2026-11-10",
    ),
    { total: 2, alertsEnabled: 2 },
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
  // Backend End Date may precede nextPaymentDate; explicit values still cannot precede startDate.
  assert.equal(validate({ endDate: "2026-11-30" }).endDate, undefined);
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
