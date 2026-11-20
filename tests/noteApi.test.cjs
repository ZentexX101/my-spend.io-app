// Notes contracts, line-total arithmetic and financial conversion boundaries without live server mutations.
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
function load(file, req, extra = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    { exports, require: req, Date, Intl, ...extra },
  );
  return exports;
}
const clone = (v) => JSON.parse(JSON.stringify(v)),
  budget = load("utils/budget.ts", () => ({})),
  notes = load("utils/shoppingNotes.ts", () => budget);
const item = {
  itemId: "ITEM1",
  name: "Rice",
  quantity: 3,
  unit: "kg",
  detail: "brown",
  estimatedUnitPrice: 100,
  actualUnitPrice: null,
  isPurchased: true,
};
const record = {
  noteId: "NOT1",
  userId: "A",
  title: "Groceries",
  category: "Shopping",
  status: "completed",
  items: [item],
  estimatedTotal: 300,
  actualTotal: 300,
  totalItems: 1,
  purchasedItems: 1,
  progress: 100,
  expenseConverted: false,
  convertedExpenseId: null,
  convertedAt: null,
  completedAt: "2026-11-20T10:00:00Z",
  createdAt: "2026-11-20T10:00:00Z",
  updatedAt: "2026-11-20T10:00:00Z",
};
const wrap = (data) => ({ data: { success: true, data } });
function service(api = {}) {
  return load("api/apis/noteService.ts", (name) =>
    name.endsWith("/api")
      ? { default: api }
      : name.endsWith("shoppingNotes")
        ? notes
        : {
            unpack: (b) => {
              if (!b.success) throw Error("Rejected");
              return b.data;
            },
          },
  );
}
test("Note DTO preserves real item IDs, blank actual/null, explicit zero and server totals; rejects foreign/malformed", () => {
  const s = service(),
    n = s.noteRecord(record, "A");
  assert.equal(n.id, "NOT1");
  assert.equal(n.items[0].id, "ITEM1");
  assert.equal(n.items[0].actual, "");
  assert.equal(n.actualTotal, 300);
  assert.equal(
    s.noteRecord(
      { ...record, items: [{ ...item, actualUnitPrice: 0 }], actualTotal: 0 },
      "A",
    ).items[0].actual,
    "0",
  );
  assert.throws(() => s.noteRecord(record, "B"), /account/);
  assert.throws(
    () => s.noteRecord({ ...record, items: [item, item] }, "A"),
    /Invalid Note item/,
  );
  assert.throws(
    () => s.noteRecord({ ...record, progress: "100" }, "A"),
    /count/,
  );
});
test("purchased toggle does not prefill unit estimate; blank quantity3×100=300, entered250 stays250 and zero stays0", () => {
  const s = service(),
    n = s.noteRecord(record, "A");
  assert.equal(notes.noteTotals(n.items).actual, 300);
  assert.equal(
    notes.noteTotals([{ ...n.items[0], actual: "250" }]).actual,
    250,
  );
  assert.equal(notes.noteTotals([{ ...n.items[0], actual: "0" }]).actual, 0);
  assert.equal(s.noteItems(n.items)[0].actualUnitPrice, null);
  const unchecked = notes.normalizeItems([
    { ...n.items[0], actual: "250", purchased: false },
  ]);
  assert.equal(unchecked[0].purchased, false);
  assert.equal(s.noteItems(unchecked)[0].isPurchased, false);
});
test("CRUD methods, page1/limit8 filters, status-only PUT and delete never call Expense create", async () => {
  const calls = [],
    api = {
      get: async (p, c) => {
        calls.push(["GET", p, c]);
        return wrap(
          p.includes("single-user")
            ? { notes: [record], totalNotes: 12 }
            : record,
        );
      },
      post: async (p, b) => {
        calls.push(["POST", p, b]);
        return wrap(record);
      },
      put: async (p, b) => {
        calls.push(["PUT", p, b]);
        return wrap(record);
      },
      delete: async (p) => {
        calls.push(["DELETE", p]);
        return wrap(record);
      },
    };
  const s = service(api),
    n = s.noteRecord(record, "A");
  await s.getNotes("A", {
    page: 2,
    limit: 8,
    searchText: "brown",
    status: "shopping",
    category: "Grocery",
  });
  await s.getNote("NOT1", "A");
  await s.writeNote({ kind: "create", note: n }, "A");
  await s.writeNote(
    { kind: "update", id: "NOT1", patch: { status: "archived" } },
    "A",
  );
  await s.writeNote({ kind: "delete", id: "NOT1" }, "A");
  assert.deepEqual(clone(calls.map((c) => c.slice(0, 2))), [
    ["GET", "/note/single-user-notes/A"],
    ["GET", "/note/get-note/NOT1"],
    ["POST", "/note/create-note"],
    ["PUT", "/note/update-note/NOT1"],
    ["DELETE", "/note/delete-note/NOT1"],
  ]);
  assert.equal(calls[0][2].params.page, 2);
  assert.deepEqual(clone(calls[3][2]), { status: "archived" });
  await assert.rejects(s.getNotes("A", { page: 0 }), /page/);
});
test("conversion accepts only server-confirmed matching Note and linked Expense; no extra body or financial write", async () => {
  const calls = [],
    converted = {
      ...record,
      expenseConverted: true,
      convertedExpenseId: "EXP1",
    },
    s = service({
      post: async (...args) => {
        calls.push(args);
        return wrap({
          note: converted,
          expense: {
            expenseId: "EXP1",
            expenseOf: "NOT1",
            userId: "A",
            amount: 300,
          },
        });
      },
    });
  assert.equal((await s.convertNote("NOT1", "A")).convertedExpenseId, "EXP1");
  assert.deepEqual(clone(calls), [["/note/convert-note-to-expense/NOT1"]]);
  const bad = service({
    post: async () =>
      wrap({
        note: converted,
        expense: {
          expenseId: "EXP1",
          expenseOf: "OTHER",
          userId: "A",
          amount: 300,
        },
      }),
  });
  await assert.rejects(bad.convertNote("NOT1", "A"), /Unconfirmed/);
});
test("manual/text parsing is draft-only and server serialization preserves clearable detail and blank/zero values", () => {
  const s = service();
  const parsed = notes.parseNoteText(
    "Rice | 3 | kg | brown | 100\nMilk, 2, bottle, , 0",
  );
  assert.equal(parsed.errors.length, 0);
  const n = {
    id: "local1",
    title: "",
    category: "Shopping",
    items: parsed.items,
    status: "active",
    updatedAt: 0,
  };
  const payload = s.notePayload(n);
  assert.equal(payload.title, "");
  assert.equal(payload.items[0].quantity, 3);
  assert.equal(payload.items[1].estimatedUnitPrice, 0);
  assert.equal(payload.items[1].actualUnitPrice, null);
  assert.equal(payload.items[1].detail, "");
  assert.equal(
    s.nextNoteStatus(
      payload.items.map((r, i) => ({ ...parsed.items[i], purchased: i === 0 })),
    ),
    "shopping",
  );
  assert.ok(notes.parseNoteText("Invalid").errors.length);
});
function providerHarness(options = {}) {
  let account = "A",
    server = service().noteRecord(record, "A"),
    cursor = 0,
    finish,
    waiting = !!options.wait;
  const slots = [],
    calls = [],
    seeds = [],
    invalidations = [];
  const react = {
    useEffect: () => {},
    createContext: () => ({ Provider: "Provider" }),
    useRef: (value) => {
      const i = cursor++;
      return slots[i] || (slots[i] = { current: value });
    },
    useState: (value) => {
      const i = cursor++;
      if (!slots[i])
        slots[i] = { value: typeof value === "function" ? value() : value };
      return [
        slots[i].value,
        (next) => {
          slots[i].value =
            typeof next === "function" ? next(slots[i].value) : next;
        },
      ];
    },
  };
  const wire = {
    notePayload: (n) => ({ title: n.title, items: n.items }),
    noteItems: (items) => items,
    nextNoteStatus: (items) =>
      items.every((i) => i.purchased)
        ? "completed"
        : items.some((i) => i.purchased)
          ? "shopping"
          : "active",
    getNote: async () => {
      calls.push("GET Note");
      if (options.readFail) throw Error("Offline read");
      return clone(server);
    },
    writeNote: async (input) => {
      calls.push(input);
      if (waiting) await new Promise((resolve) => (finish = resolve));
      if (options.saveFail)
        throw Object.assign(Error("Save rejected"), {
          response: { status: 400 },
        });
      if (input.kind === "update")
        server = { ...server, ...input.patch, items: server.items };
      return clone(server);
    },
    convertNote: async () => {
      calls.push("POST conversion");
      if (options.confirmAfterError)
        server = {
          ...server,
          expenseConverted: true,
          convertedExpenseId: "EXP1",
        };
      if (options.convertFail)
        throw Object.assign(
          Error("Conversion rejected"),
          options.knownFailure ? { response: { status: 400 } } : {},
        );
      server = {
        ...server,
        expenseConverted: true,
        convertedExpenseId: "EXP1",
      };
      return clone(server);
    },
  };
  const client = {
    cancelQueries: async () => {},
    setQueryData: (key, value) => seeds.push([key, value]),
    invalidateQueries: async (config) => invalidations.push(config.queryKey),
    removeQueries: () => {},
  };
  const p = load("providers/ShoppingNotesProvider.tsx", (name) =>
    name === "react"
      ? react
      : name === "react/jsx-runtime"
        ? { jsx: (_, props) => ({ props }) }
        : name === "@tanstack/react-query"
          ? {
              useQueryClient: () => client,
              useMutation: (opts) => {
                assert.equal(opts.retry, false);
                assert.equal(opts.meta.persist, false);
                return { mutateAsync: opts.mutationFn, reset: () => {} };
              },
            }
          : name.endsWith("AuthContexProvider")
            ? { useAuth: () => ({ user: { userId: account } }) }
            : name.endsWith("noteService")
              ? wire
              : name.endsWith("expenseService")
                ? {
                    getExpenses: async () => {
                      calls.push("GET Expenses");
                      return {
                        expensesWithoutLimit: options.linkExists
                          ? [{ expenseOf: "NOT1" }]
                          : [],
                      };
                    },
                  }
                : name.endsWith("errrorHandler")
                  ? { getErrorMessage: (e) => e.message }
                  : {},
  );
  return {
    render: () => {
      cursor = 0;
      return p.ShoppingNotesProvider({ children: null }).props.value;
    },
    calls,
    seeds,
    invalidations,
    server: () => server,
    switch: () => {
      account = "B";
    },
    finish: () => finish(),
    waitStarted: async () => {
      for (let i = 0; i < 10 && !finish; i++) await Promise.resolve();
      assert.ok(finish);
    },
  };
}
test("Details saves progress before one conversion, list uses saved state, converted Note short-circuits; dependent caches refresh", async () => {
  const h = providerHarness(),
    p = h.render();
  const result = await p.convert("NOT1", h.server());
  assert.equal(result.expenseConverted, true);
  assert.equal(h.calls[0], "GET Note");
  assert.equal(h.calls[1].kind, "update");
  assert.equal(h.calls[1].patch.title, undefined);
  assert.equal(h.calls[2], "POST conversion");
  await p.convert("NOT1");
  assert.equal(h.calls.filter((c) => c === "POST conversion").length, 1);
  assert.ok(h.invalidations.some((key) => key[0] === "budgets"));
  assert.ok(h.invalidations.some((key) => key[0] === "reports"));
  const list = providerHarness();
  await list.render().convert("NOT1");
  assert.equal(
    list.calls.some((c) => c?.kind === "update"),
    false,
  );
});
test("failed progress save prevents conversion; partial progress success/conversion rejection is reported truthfully", async () => {
  let h = providerHarness({ saveFail: true });
  await assert.rejects(h.render().convert("NOT1", h.server()), /Save rejected/);
  assert.equal(h.calls.includes("POST conversion"), false);
  h = providerHarness({ convertFail: true, knownFailure: true });
  await assert.rejects(
    h.render().convert("NOT1", h.server()),
    /progress was saved, but the Expense was not added/,
  );
  assert.equal(h.calls.filter((c) => c === "POST conversion").length, 1);
  assert.ok(h.seeds.length > 0);
});
test("unknown conversion reconciles existing flags; unresolved or orphan-linked Expense blocks blind POST replay", async () => {
  let h = providerHarness({ convertFail: true, confirmAfterError: true });
  assert.equal((await h.render().convert("NOT1")).expenseConverted, true);
  assert.equal(h.calls.filter((c) => c === "POST conversion").length, 1);
  h = providerHarness({ convertFail: true, linkExists: true });
  const p = h.render();
  await assert.rejects(p.convert("NOT1"), /unconfirmed/);
  await assert.rejects(p.convert("NOT1"), /linked Expense/);
  assert.equal(h.calls.filter((c) => c === "POST conversion").length, 1);
  assert.ok(h.calls.includes("GET Expenses"));
});
test("same-frame duplicate save is locked and an old account completion cannot seed the new account cache", async () => {
  const h = providerHarness({ wait: true }),
    p = h.render();
  const first = p.save(h.server());
  await assert.rejects(p.save(h.server()), /already in progress/);
  await h.waitStarted();
  h.switch();
  h.render();
  h.finish();
  await assert.rejects(first, /account has changed/);
  assert.equal(h.seeds.length, 0);
});
test("Archive/Restore sends status-only without converted items; Note delete never deletes an Expense", async () => {
  const h = providerHarness(),
    p = h.render();
  await p.setStatus("NOT1", "archived");
  assert.deepEqual(clone(h.calls[0]), {
    kind: "update",
    id: "NOT1",
    patch: { status: "archived" },
  });
  await p.remove("NOT1");
  assert.equal(h.calls.filter((c) => c?.kind === "delete").length, 1);
  assert.equal(
    h.calls.some((c) => c === "POST conversion"),
    false,
  );
});
