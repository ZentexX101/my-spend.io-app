// Exercises real providers/hooks with an in-memory React state harness, without native dependencies.
/* global __dirname */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { test } = require("node:test");
const root = path.resolve(__dirname, "..");

function harness(relative, exported, args = {}) {
  const slots = [];
  const modules = new Map();
  let cursor = 0;
  let removalGuard;
  const react = {
    createContext: () => ({ Provider: "Provider" }),
    useState(initial) {
      const index = cursor++;
      if (!(index in slots))
        slots[index] = typeof initial === "function" ? initial() : initial;
      return [
        slots[index],
        (value) => {
          slots[index] =
            typeof value === "function" ? value(slots[index]) : value;
        },
      ];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
  };
  function load(relativePath) {
    const filename = path.join(root, relativePath);
    if (modules.has(filename)) return modules.get(filename).exports;
    const module = { exports: {} };
    modules.set(filename, module);
    const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText;
    const localRequire = (name) => {
      if (name === "@/components/Notification/EditNotificationScreen")
        return { default: "SharedAlertManager" };
      if (name === "react-native") return { Keyboard: { dismiss() {} } };
      if (name === "@react-navigation/native")
        return {
          usePreventRemove: (enabled, callback) => {
            removalGuard = { enabled, callback };
          },
        };
      if (name === "react") return react;
      if (name === "react/jsx-runtime")
        return { jsx: (type, props) => ({ type, props }) };
      if (name === "@/hooks/useExpensePreview")
        return {
          useExpensePreview: () => ({
            addExpense: () => {
              throw new Error("Alert management must never add an Expense");
            },
          }),
        };
      if (name.startsWith("@/")) {
        const base = name.slice(2);
        return load(
          base +
            (fs.existsSync(path.join(root, base + ".ts")) ? ".ts" : ".tsx"),
        );
      }
      return require(name);
    };
    new vm.Script("(function(require,module,exports){" + source + "\n})", {
      filename,
    }).runInThisContext()(localRequire, module, module.exports);
    return module.exports;
  }
  const entry = load(relative)[exported];
  return {
    load,
    back() {
      if (removalGuard?.enabled) removalGuard.callback();
    },
    render() {
      cursor = 0;
      const value = Array.isArray(args) ? entry(...args) : entry(args);
      return value?.props?.value ?? value;
    },
  };
}

const today = () => {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
};
const future = () => new Date().getFullYear() + 1 + "-12-10";
const mixed = () => ({
  kind: "custom",
  custom: {
    cardLastDigits: "",
    rows: [
      {
        id: "email-1",
        date: future(),
        time: "10:30",
        message: "Email reminder",
        email: true,
        call: false,
        sms: false,
      },
      {
        id: "phone-2",
        date: future(),
        time: "11:30",
        message: "Phone reminder",
        call: true,
        sms: true,
      },
    ],
  },
});

const cases = [
  {
    name: "Product",
    input: () => ({
      draft: {
        name: "Laptop",
        price: "150",
        category: "Electronics",
        shopDetails: "",
        paymentMethod: "Bank",
        cardLastDigits: "",
        warrantyStartDate: today(),
        warrantyEndDate: future(),
        addToExpense: false,
      },
      documents: { invoice: null, product: null },
      alert: { kind: "email" },
    }),
    field: "name",
    value: "Renamed laptop",
  },
  {
    name: "Subscription",
    input: () => ({
      draft: {
        serviceName: "Cloud",
        amount: "15",
        category: "Digital Services",
        billingFrequency: "monthly",
        startDate: today(),
        nextBillingDate: future(),
        endDate: "",
        paymentMethod: "Bank",
        cardLastDigits: "",
        isAutoRenewal: false,
      },
      alert: { kind: "email" },
    }),
    field: "serviceName",
    value: "Renamed cloud",
  },
  {
    name: "Loan",
    input: () => ({
      draft: {
        loanName: "Loan",
        loanType: "instalment",
        totalLoanAmount: "60000",
        paidAmount: "3666",
        instalmentAmount: "3000",
        interestPercentage: "",
        nextPaymentDate: future(),
        installmentCycle: "monthly",
        endDate: "",
      },
      alert: { kind: "email" },
    }),
    field: "loanName",
    value: "Renamed loan",
  },
];

for (const scenario of cases) {
  test(
    scenario.name +
      ": Add saves multiple timed Default Email reminders and rejects an invalid second row",
    () => {
      const state = harness(
        "providers/" + scenario.name + "PreviewProvider.tsx",
        scenario.name + "PreviewProvider",
        { children: null },
      );
      const { buildAddReminderSetup } = state.load("utils/reminder.ts");
      const emailDraft = {
        cardLastDigits: "",
        rows: mixed().custom.rows.map((row) => ({
          ...row,
          email: true,
          call: false,
          sms: false,
        })),
      };
      const customDraft = mixed().custom;
      const input = {
        ...scenario.input(),
        alert: buildAddReminderSetup("email", customDraft, emailDraft),
      };
      let provider = state.render();
      const invalid = JSON.parse(JSON.stringify(input));
      invalid.alert.custom.rows[1].date = "2000-01-01";
      assert.throws(() => provider["add" + scenario.name](invalid), /review/i);
      provider = state.render();
      assert.equal(provider.entries.length, 0);
      const id = provider["add" + scenario.name](input);
      provider = state.render();
      const saved = provider.entries.find((entry) => entry.id === id);
      assert.equal(saved.alert.custom.rows.length, 2);
      assert.ok(
        saved.alert.custom.rows.every(
          (row) => row.email && !row.call && !row.sms,
        ),
      );
      const source = {
        expenses: [],
        products: [],
        loans: [],
        subscriptions: [],
      };
      source[
        { Product: "products", Loan: "loans", Subscription: "subscriptions" }[
          scenario.name
        ]
      ] = [saved];
      const notifications = state
        .load("utils/notification.ts")
        .collectNotificationEntries(source);
      assert.equal(notifications.length, 2);
      assert.ok(
        notifications.every(
          (row) =>
            row.scheduledAt &&
            row.channels.join() === "Email" &&
            !row.defaultSchedule,
        ),
      );
      emailDraft.rows[0].message = "Unsaved later change";
      assert.notEqual(
        saved.alert.custom.rows[0].message,
        emailDraft.rows[0].message,
      );
    },
  );

  test(
    scenario.name +
      ": independent alarm Update survives stale financial draft Save and last reminder removal",
    () => {
      const name = scenario.name;
      const state = harness(
        "providers/" + name + "PreviewProvider.tsx",
        name + "PreviewProvider",
        { children: null },
      );
      const input = scenario.input();
      let provider = state.render();
      const id = provider["add" + name](input);
      provider = state.render();
      const original = JSON.parse(JSON.stringify(provider.entries[0]));
      provider.changeReminder(id, {
        type: "setup",
        expected: original.alert,
        setup: mixed(),
      });
      provider = state.render();
      // No parent Save is needed: leaving/cancelling the parent keeps updated reminders.
      assert.equal(provider.entries[0].alert.custom.rows.length, 2);
      assert.equal(
        provider.entries[0][scenario.field],
        original[scenario.field],
      );
      const row = provider.entries[0].alert.custom.rows[0];
      provider.changeReminder(id, {
        type: "row",
        expected: row,
        row: { ...row, message: "Changed email" },
      });
      provider = state.render();
      const reminders = JSON.parse(JSON.stringify(provider.entries[0].alert));
      provider["update" + name](
        id,
        {
          ...input,
          draft: { ...input.draft, [scenario.field]: scenario.value },
        },
        true,
      ); // Deliberately passes the stale Email-only Add snapshot.
      provider = state.render();
      assert.equal(provider.entries[0][scenario.field], scenario.value);
      assert.deepEqual(provider.entries[0].alert, reminders);
      assert.throws(
        () =>
          provider.changeReminder(id, {
            type: "row",
            expected: row,
            row: { ...row, message: "Stale" },
          }),
        /changed/,
      );
      for (const rowId of ["email-1", "phone-2"]) {
        provider.changeReminder(id, { type: "delete", rowId });
        provider = state.render();
      }
      assert.equal(provider.entries.length, 1);
      assert.equal(provider.entries[0].alert.kind, null);
      provider["delete" + name](id);
      provider = state.render();
      assert.throws(
        () =>
          provider.changeReminder(id, {
            type: "setup",
            expected: { kind: null },
            setup: mixed(),
          }),
        /no longer available/,
      );
    },
  );
}

test("Expense: alarm Update preserves amount, survives financial Save, and non-card save confirms explicit removal", () => {
  const state = harness(
    "providers/ExpensePreviewProvider.tsx",
    "ExpensePreviewProvider",
    { children: null },
  );
  const draft = {
    name: "Card payment",
    amount: "100",
    date: today(),
    category: "Others",
    event: "",
    paymentMethod: "Credit Card",
    transactionId: "",
    notes: "",
  };
  let provider = state.render();
  const id = provider.addExpense(draft, { kind: null });
  provider = state.render();
  provider.changeReminder(id, {
    type: "setup",
    expected: { kind: null },
    setup: mixed(),
  });
  provider = state.render();
  assert.equal(provider.entries[0].amount, 100);
  provider.updateExpense(id, { ...draft, name: "Changed expense" });
  provider = state.render();
  assert.equal(provider.entries[0].alert.custom.rows.length, 2);
  assert.throws(
    () => provider.updateExpense(id, { ...draft, paymentMethod: "Cash" }),
    /Remove Credit Card/,
  );
  const expected = provider.entries[0].alert;
  provider.updateExpense(
    id,
    { ...draft, paymentMethod: "Cash" },
    { type: "setup", expected, setup: { kind: null } },
  );
  provider = state.render();
  assert.equal(provider.entries[0].alert.kind, null);
  assert.equal(provider.entries[0].amount, 100);
  assert.throws(
    () =>
      provider.changeReminder(id, {
        type: "setup",
        expected: { kind: null },
        setup: mixed(),
      }),
    /only for Credit Card/,
  );
});

test("Manager draft: Email versus Call/SMS, original isolation, last deletion and IDs not recycled", () => {
  const initial = mixed().custom;
  initial.rows[1].id = "alert-2";
  const before = JSON.stringify(initial);
  const state = harness("hooks/useCustomAlertDraft.ts", "useCustomAlertDraft", [
    "Reminder",
    initial,
    true,
  ]);
  let controller = state.render();
  controller.updateChannels("email-1", "call", true);
  controller = state.render();
  assert.equal(controller.draft.rows[0].email, false);
  assert.equal(controller.draft.rows[0].call, true);
  controller.updateChannels("email-1", "sms", true);
  controller = state.render();
  assert.equal(controller.draft.rows[0].sms, true);
  controller.updateChannels("email-1", "email", true);
  controller = state.render();
  assert.equal(controller.draft.rows[0].call, false);
  assert.equal(controller.draft.rows[0].sms, false);
  controller.removeAlert("alert-2");
  controller = state.render();
  controller.addAlert();
  controller = state.render();
  assert.notEqual(controller.draft.rows[1].id, "alert-2");
  assert.equal(controller.validate(), true);
  for (const row of controller.draft.rows) {
    controller.removeAlert(row.id);
    controller = state.render();
  }
  assert.equal(controller.draft.rows.length, 0);
  assert.equal(JSON.stringify(initial), before);
});

test("Expense Add: multiple timed Email rows validate on Submit without creating invalid expenses", () => {
  const state = harness(
    "providers/ExpensePreviewProvider.tsx",
    "ExpensePreviewProvider",
    { children: null },
  );
  const { buildAddReminderSetup } = state.load("utils/reminder.ts");
  const alert = buildAddReminderSetup("email", mixed().custom, mixed().custom);
  const draft = {
    name: "Card",
    amount: "20",
    date: today(),
    category: "Others",
    paymentMethod: "Credit Card",
    transactionId: "",
    event: "",
    notes: "",
  };
  let provider = state.render();
  const invalid = JSON.parse(JSON.stringify(alert));
  invalid.custom.rows[1].date = "2000-01-01";
  assert.throws(() => provider.addExpense(draft, invalid), /Review/);
  provider = state.render();
  assert.equal(provider.entries.length, 0);
  provider.addExpense(draft, alert);
  provider = state.render();
  assert.equal(provider.entries[0].alert.custom.rows.length, 2);
  assert.ok(provider.entries[0].alert.custom.rows.every((row) => row.email));
  assert.equal(provider.entries[0].amount, 20);
});

test("Default Email draft seeds Email for every added row and validates each date/time/message", () => {
  const state = harness("hooks/useCustomAlertDraft.ts", "useCustomAlertDraft", [
    "Email reminder",
    undefined,
    false,
    "email",
  ]);
  let controller = state.render();
  assert.equal(controller.draft.rows[0].email, true);
  controller.addAlert();
  controller = state.render();
  assert.equal(controller.draft.rows.length, 2);
  assert.ok(
    controller.draft.rows.every((row) => row.email && !row.call && !row.sms),
  );
  const second = controller.draft.rows[1].id;
  controller.updateRow(second, "message", "");
  controller = state.render();
  assert.equal(controller.validate(), false);
  controller = state.render();
  assert.ok(controller.errors.byId[second].message);
  controller.updateRow(second, "message", "Second email");
  controller = state.render();
  assert.equal(controller.validate(), true);
  controller.removeAlert(second);
  controller = state.render();
  controller.removeAlert(controller.draft.rows[0].id);
  controller = state.render();
  assert.equal(controller.draft.rows.length, 1);
});

for (const name of ["Loan", "Subscription"]) {
  test(
    name +
      " Add preserves separate Email and Custom drafts across selection and Back",
    () => {
      const state = harness(
        "hooks/use" + name + "Flow.ts",
        "use" + name + "Flow",
        [],
      );
      let flow = state.render();
      flow.setAlertKind("email");
      flow.emailAlerts.addAlert();
      flow = state.render();
      flow.emailAlerts.updateRow(
        flow.emailAlerts.draft.rows[1].id,
        "message",
        "Email two",
      );
      flow = state.render();
      const savedEmail = JSON.stringify(flow.emailAlerts.draft);
      flow.setStep("alert-config");
      flow = state.render();
      flow.goBack();
      flow = state.render();
      assert.equal(flow.step, "alert-selection");
      flow.setAlertKind("custom");
      flow = state.render();
      assert.equal(flow.customAlerts.draft.rows.length, 1);
      assert.equal(flow.customAlerts.draft.rows[0].email, undefined);
      flow.setAlertKind("email");
      flow = state.render();
      assert.equal(JSON.stringify(flow.emailAlerts.draft), savedEmail);
    },
  );
}

test("Add snapshot selection: Skip omits drafts, Default forces only Email, Custom keeps mixed rows", () => {
  const state = harness("utils/reminder.ts", "buildAddReminderSetup", []);
  const { buildAddReminderSetup } = state.load("utils/reminder.ts");
  const custom = mixed().custom;
  const email = JSON.parse(JSON.stringify(custom));
  const before = JSON.stringify({ custom, email });
  assert.deepEqual(buildAddReminderSetup(null, custom, email), { kind: null });
  const defaultSetup = buildAddReminderSetup("email", custom, email);
  assert.equal(defaultSetup.custom.rows.length, 2);
  assert.ok(
    defaultSetup.custom.rows.every((row) => row.email && !row.call && !row.sms),
  );
  const customSetup = buildAddReminderSetup("custom", custom, email);
  assert.equal(customSetup.custom.rows[0].email, true);
  assert.equal(customSetup.custom.rows[1].call, true);
  assert.equal(customSetup.custom.rows[1].sms, true);
  assert.equal(JSON.stringify({ custom, email }), before);
});

test("Embedded manager opens without a route handoff, cancels privately and handles Back before removing Edit", () => {
  const saved = [];
  const state = harness(
    "hooks/useEmbeddedAlertManager.tsx",
    "useEmbeddedAlertManager",
    {
      source: "product",
      title: "Laptop",
      alert: mixed(),
      onSave: (change) => saved.push(change),
    },
  );
  let manager = state.render();
  assert.equal(manager.screen, null);
  manager.open();
  manager = state.render();
  assert.equal(manager.screen.type, "SharedAlertManager");
  assert.equal(manager.screen.props.title, "Laptop");
  manager.screen.props.onClose();
  manager = state.render();
  assert.equal(manager.screen, null);
  assert.equal(saved.length, 0);
  manager.open();
  manager = state.render();
  const update = { type: "delete", rowId: "email-1" };
  manager.screen.props.onSave(update);
  assert.deepEqual(saved, [update]);
  state.back();
  manager = state.render();
  assert.equal(manager.screen, null);
  assert.deepEqual(saved, [update]);
});
