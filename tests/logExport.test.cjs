// Contract/state tests for Overview selection and complete, literal, account-safe CSV exports.
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
function load(file, imports = () => ({})) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText,
    { exports, require: imports, AbortController, Date, Intl },
  );
  return exports;
}
const plain = (value) => JSON.parse(JSON.stringify(value));
const select = load("utils/overviewRange.ts").selectOverviewDate;
const day1 = "2026-11-01",
  day2 = "2026-11-10",
  day3 = "2026-11-20";
test("Overview boundary toggle, reverse selection, restart and existing same-day range never mutate applied values", () => {
  const applied = { startDate: day1, endDate: day2 };
  assert.deepEqual(plain(select(applied, day1)), {
    startDate: "",
    endDate: "",
  });
  assert.deepEqual(plain(select(applied, day2)), {
    startDate: day1,
    endDate: "",
  });
  assert.deepEqual(plain(select(applied, day3)), {
    startDate: day3,
    endDate: "",
  });
  assert.deepEqual(plain(select({ startDate: day2, endDate: "" }, day1)), {
    startDate: day1,
    endDate: day2,
  });
  assert.deepEqual(plain(select({ startDate: day1, endDate: "" }, day1)), {
    startDate: "",
    endDate: "",
  });
  assert.deepEqual(plain(select({ startDate: day1, endDate: day1 }, day1)), {
    startDate: "",
    endDate: "",
  });
  assert.deepEqual(plain(select({ startDate: "", endDate: "" }, day1)), {
    startDate: day1,
    endDate: "",
  });
  assert.deepEqual(applied, { startDate: day1, endDate: day2 });
});
const date = load("utils/date.ts");
const csv = load("utils/logCsv.ts", () => date).logRecordsToCsv;
test("CSV retains Unicode/quotes/newlines/zero/date-only and escapes user formulas with selected currency", () => {
  const result = csv(
    "Income",
    [
      {
        incomeId: "I1",
        category: "=SUM(A1)",
        transactionMethod: "Cash",
        description: 'দুধ, "Fresh"\nsecond line',
        amount: 0,
        incomeDate: day1 + "T00:00:00.000Z",
      },
    ],
    "A",
    "BDT",
  );
  assert.ok(result.startsWith('\uFEFF"User ID","Income ID"'));
  assert.ok(result.includes('"\'=SUM(A1)"'));
  assert.ok(result.includes('"দুধ, ""Fresh""\nsecond line"'));
  assert.ok(result.includes('"BDT 0.00","2026-11-01"'));
  assert.throws(
    () => csv("Income", [{ amount: NaN }], "A", "BDT"),
    /Invalid amount/,
  );
});
test("five website column mappings preserve optional blanks and correct native Loan fields", () => {
  const expense = csv(
    "Expense",
    [
      {
        expenseId: "E",
        expenseName: "x",
        category: "Food",
        eventType: "Regular",
        amount: 1.25,
        expenseDate: day1,
      },
    ],
    "A",
    "EUR",
  );
  assert.ok(expense.includes('"Expense Source","Event Type"'));
  assert.ok(expense.includes('"EUR 1.25"'));
  const product = csv(
    "Product",
    [
      {
        productId: "P",
        name: "Laptop",
        price: 2,
        category: "Tech",
        purchaseDate: day1,
        warrantyEndDate: day2,
      },
    ],
    "A",
    "BDT",
  );
  assert.ok(product.includes('"Purchase Date","Warranty End Date"'));
  assert.ok(product.includes('"2026-11-01","2026-11-10"'));
  const sub = csv(
    "Subscription",
    [
      {
        subscriptionId: "S",
        platformName: "Service",
        subscriptionFee: 0,
        paymentCycle: "monthly",
        startDate: day1,
      },
    ],
    "A",
    "USD",
  );
  assert.ok(sub.includes('"Start Date"'));
  assert.ok(!sub.includes('"Start Data"'));
  assert.ok(sub.endsWith('"USD 0.00","2026-11-01",""'));
  const loan = csv(
    "Loan",
    [
      {
        loanId: "L",
        loanName: "x",
        loanType: "instalment",
        totalLoanAmount: 10,
        paidAmount: 0,
        instalmentAmount: 0,
        nextPaymentDate: day1,
        paymentCycle: 1,
        interestPercentage: 0,
      },
    ],
    "A",
    "BDT",
  );
  assert.ok(
    loan.includes('"instalment","10","0","0","2026-11-01","1","0 %",""'),
  );
});
const service = (imports) => load("api/apis/logExportService.ts", imports);
const signal = () => new AbortController().signal;
test("pagination counts raw documents, deduplicates IDs and rejects incomplete/changing/foreign/aborted data", async () => {
  const { collectExportPages: collect } = service();
  let reads = 0;
  const result = await collect(
    async (page) => {
      reads++;
      return {
        rows: page === 1 ? [{ id: "a" }, { id: "a" }] : [{ id: "b" }],
        total: 3,
      };
    },
    (r) => r.id,
    "A",
    signal(),
  );
  assert.equal(reads, 2);
  assert.deepEqual(plain(result), [{ id: "a" }, { id: "b" }]);
  await assert.rejects(
    collect(
      async () => ({ rows: [], total: 3 }),
      (r) => r.id,
      "A",
      signal(),
    ),
    /complete Log/,
  );
  await assert.rejects(
    collect(
      async (page) => ({ rows: [{ id: "a" }], total: page === 1 ? 3 : 4 }),
      (r) => r.id,
      "A",
      signal(),
    ),
    /changed/,
  );
  await assert.rejects(
    collect(
      async () => ({ rows: [{ id: "a", userId: "B" }], total: 1 }),
      (r) => r.id,
      "A",
      signal(),
    ),
    /owner/,
  );
  const c = new AbortController();
  c.abort();
  await assert.rejects(
    collect(
      async () => {
        throw Error("must not read");
      },
      (r) => r.id,
      "A",
      c.signal,
    ),
    /cancelled/,
  );
  await assert.rejects(
    collect(
      async () => ({ rows: [{ id: "a" }], total: 1001 }),
      (r) => r.id,
      "A",
      signal(),
    ),
    /too large/,
  );
});
const filters = {
  startDate: day1,
  endDate: day3,
  categories: ["Food"],
  method: "Cash",
};
test("Income/Expense use verified complete arrays and matching params; Product/Subscription read all primary pages", async () => {
  const calls = [];
  const s = service((name) => ({
    getIncomes: async (account, params) => {
      calls.push({ account, params });
      return { incomesWithoutLimit: [{ incomeId: "I" }], totalIncome: 1 };
    },
    getExpenses: async (account, params) => {
      calls.push({ account, params });
      return { expensesWithoutLimit: [{ expenseId: "E" }], totalExpenses: 1 };
    },
    getProducts: async (account, params) => {
      calls.push({ account, params });
      return { products: [{ productId: "P" + params.page }], totalProducts: 2 };
    },
    getSubscriptions: async (account, params) => {
      calls.push({ account, params });
      return {
        subscription: [{ subscriptionId: "S" + params.page }],
        totalSubscriptions: 2,
      };
    },
  }));
  for (const entity of ["Income", "Expense", "Product", "Subscription"])
    await s.getLogExportRecords(entity, "A", filters, "test", signal());
  assert.equal(calls.length, 6);
  for (const call of calls) {
    assert.equal(call.account, "A");
    assert.equal(call.params.searchText, "test");
    assert.equal(call.params.categories, "Food");
    assert.equal(call.params.transactionMethods, "Cash");
    assert.equal(call.params.startDate, day1);
    assert.equal(call.params.endDate, day3);
  }
  assert.equal(calls[1].params.noLimit, true);
  assert.equal(calls[3].params.page, 2);
  assert.equal(calls[5].params.page, 2);
  const bad = service(() => ({
    getIncomes: async () => ({ incomesWithoutLimit: [], totalIncome: 2 }),
  }));
  await assert.rejects(
    bad.getLogExportRecords("Income", "A", filters, "", signal()),
    /complete Income/,
  );
});
test("Loan reads the authoritative collection and delegates to the unchanged Log predicate", async () => {
  let seen;
  const s = service((name) =>
    name.endsWith("loanService")
      ? {
          getLoanCollection: async (...args) => {
            assert.equal(args.length, 2);
            return [{ loanId: "L1" }, { loanId: "L2" }];
          },
          loanRecord: (row) => ({ id: row.loanId }),
        }
      : {
          filterLoanEntries: (rows, f, q) => {
            seen = { f, q };
            return rows.slice(1);
          },
        },
  );
  assert.deepEqual(
    plain(await s.getLogExportRecords("Loan", "A", filters, "loan", signal())),
    [{ loanId: "L2" }],
  );
  assert.equal(seen.f, filters);
  assert.equal(seen.q, "loan");
});
test("temporary CSV is deleted on saved/cancelled/failed/stale native handoff", async () => {
  for (const result of ["saved", "cancelled", "failed", "stale"]) {
    const deletes = [],
      handoffs = [];
    let current = true;
    const file = {
      cacheDirectory: "file:///cache/",
      EncodingType: { UTF8: "utf8" },
      writeAsStringAsync: async () => {
        if (result === "stale") current = false;
      },
      deleteAsync: async (uri) => deletes.push(uri),
    };
    const e = load("utils/exportLog.ts", (name) =>
      name.includes("expo-file-system")
        ? file
        : name === "./logCsv"
          ? { logRecordsToCsv: () => "csv" }
          : {
              exportFile: async (...args) => {
                handoffs.push(args);
                if (result === "failed") throw Error("Write failed");
                return result;
              },
            },
    ).exportLog;
    const task = e("Income", [], "A", "BDT", () => {
      if (!current) throw Error("Stale");
    });
    if (result === "failed" || result === "stale") await assert.rejects(task);
    else assert.equal(await task, result);
    assert.equal(deletes.length, 1);
    assert.equal(handoffs.length, result === "stale" ? 0 : 1);
    if (handoffs.length) {
      assert.equal(handoffs[0][1], "income_data.csv");
      assert.equal(handoffs[0][2], "text/csv");
    }
  }
});

function hookHarness() {
  const slots = [],
    effects = [],
    info = [],
    errors = [],
    reads = [],
    saves = [];
  let index = 0,
    account = "A",
    active = true,
    focused = true,
    search = "",
    resolveRead,
    resolveSave;
  const react = {
    useRef(value) {
      const i = index++;
      return (slots[i] ??= { current: value });
    },
    useState(value) {
      const i = index++;
      slots[i] ??= { value };
      return [
        slots[i].value,
        (next) => {
          slots[i].value = next;
        },
      ];
    },
    useEffect(effect, deps) {
      const i = index++,
        old = slots[i];
      if (!old || deps.some((d, j) => d !== old.deps[j]))
        effects.push(() => {
          old?.cleanup?.();
          slots[i] = { deps, cleanup: effect() };
        });
    },
  };
  const hook = load("hooks/useLogExport.ts", (name) => {
    if (name === "react") return react;
    if (name === "@react-navigation/native")
      return { useIsFocused: () => focused };
    if (name.endsWith("useAppActive")) return { useAppActive: () => active };
    if (name.endsWith("AuthContexProvider"))
      return {
        useAuth: () => ({
          user: { userId: account, currency: "BDT" },
          isLoading: false,
        }),
      };
    if (name.endsWith("useAlertDialog"))
      return {
        useAlertDialog: () => ({
          showInfo: (message) => info.push(message),
          showError: (message) => errors.push(message),
        }),
      };
    if (name.endsWith("errrorHandler"))
      return { getErrorMessage: (e) => e.message };
    if (name === "@tanstack/react-query")
      return {
        useQueryClient: () => ({
          fetchQuery: (options) =>
            options.queryFn({ signal: new AbortController().signal }),
        }),
      };
    if (name.endsWith("logExportService"))
      return {
        getLogExportRecords: (...args) => {
          reads.push(args);
          return new Promise((resolve) => {
            resolveRead = resolve;
          });
        },
      };
    if (name.endsWith("exportLog"))
      return {
        exportLog: (...args) => {
          saves.push(args);
          args[4]();
          return new Promise((resolve) => {
            resolveSave = () => {
              args[4]();
              resolve("saved");
            };
          });
        },
      };
    return {};
  }).default;
  return {
    render() {
      index = 0;
      const result = hook("Income", filters, search);
      effects.splice(0).forEach((fn) => fn());
      return result;
    },
    reads,
    saves,
    info,
    errors,
    read: (rows) => resolveRead(rows),
    save: () => resolveSave(),
    account: (value) => {
      account = value;
    },
    active: (value) => {
      active = value;
    },
    search: (value) => {
      search = value;
    },
    focused: (value) => {
      focused = value;
    },
    unmount: () => slots.forEach((slot) => slot?.cleanup?.()),
  };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));
test("export hook locks same-frame duplicates, snapshots filters and retains native-picker background handoff", async () => {
  const h = hookHarness();
  h.render();
  assert.equal(h.reads.length, 0);
  const first = h.render().run();
  await h.render().run();
  assert.equal(h.reads.length, 1);
  assert.deepEqual(plain(h.reads[0][2]), filters);
  h.read([{ incomeId: "I" }]);
  await tick();
  assert.equal(h.saves.length, 1);
  h.active(false);
  h.render(); // Opening Android SAF/iOS share can background the app.
  assert.equal(h.reads[0][4].aborted, false);
  h.active(true);
  h.render();
  h.save();
  await first;
  assert.equal(h.render().busy, false);
  assert.match(h.info[0], /CSV saved/);
  h.unmount();
});
test("account/filter/route/unmount and network-background invalidate export before any file handoff", async () => {
  for (const change of ["account", "search", "focused", "active", "unmount"]) {
    const h = hookHarness(),
      first = h.render().run();
    if (change === "unmount") h.unmount();
    else {
      h[change](
        change === "account" ? "B" : change === "search" ? "new" : false,
      );
      h.render();
    }
    assert.equal(h.reads[0][4].aborted, true);
    h.read([{ incomeId: "I" }]);
    await first;
    assert.equal(h.saves.length, 0);
    assert.equal(h.info.length, 0);
    assert.equal(h.errors.length, 0);
    h.unmount();
  }
});
test("native save guard blocks stale account after folder picker; existing unguarded callers remain compatible", async () => {
  for (const stale of [false, true]) {
    let current = true,
      writes = 0,
      creates = 0;
    const deleted = [];
    const file = {
      cacheDirectory: "file:///cache/",
      EncodingType: { Base64: "base64" },
      makeDirectoryAsync: async () => {},
      copyAsync: async () => {},
      deleteAsync: async (uri) => deleted.push(uri),
      readAsStringAsync: async () => "bytes",
      writeAsStringAsync: async () => {
        writes++;
      },
      StorageAccessFramework: {
        requestDirectoryPermissionsAsync: async () => {
          if (stale) current = false;
          return { granted: true, directoryUri: "content://folder" };
        },
        createFileAsync: async () => {
          creates++;
          return "content://target";
        },
      },
    };
    const e = load("utils/exportFile.ts", (name) =>
      name.includes("expo-file-system")
        ? file
        : name === "react-native"
          ? { Platform: { OS: "android" } }
          : {},
    ).exportFile;
    const task = stale
      ? e("file:///a.csv", "a.csv", "text/csv", () => {
          if (!current) throw Error("Stale");
        })
      : e("file:///a.csv", "a.csv", "text/csv");
    if (stale) await assert.rejects(task, /Stale/);
    else assert.equal(await task, "saved");
    assert.equal(writes, stale ? 0 : 1);
    assert.equal(creates, stale ? 0 : 1);
    assert.equal(deleted.length, 1);
  }
});
