// Exercise the real session provider's mutation boundary, including stale callback guards.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const vm = require("node:vm");
function evaluate(file, requireMock) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports, require: requireMock });
  return exports;
}
const rules = evaluate("utils/catalog.ts", () => ({}));
function provider() {
  const slots = [];
  let index = 0;
  const state = (initial) => {
    const i = index++;
    if (!(i in slots)) slots[i] = initial;
    return [slots[i], value => { slots[i] = typeof value === "function" ? value(slots[i]) : value; }];
  };
  const react = { createContext: () => ({ Provider: "Provider" }), useState: state, useRef(value) { return state({ current: value })[0]; }, useMemo: build => build() };
  const names = ["INCOME_SOURCE_OPTIONS", "PAYMENT_METHOD_OPTIONS", "EXPENSE_CATEGORY_OPTIONS", "EXPENSE_EVENT_OPTIONS", "PRODUCT_CATEGORY_OPTIONS", "SUBSCRIPTION_CATEGORY_OPTIONS"];
  const constants = Object.fromEntries(names.map(name => [name, [{ id: name, name: "Default" }]]));
  let cache = [], sequence = 0;
  const service = { writeCatalog: async input => {
    let rows = cache.filter(item => item.type === input.type);
    if (input.remove) rows = rows.filter(item => item.id !== input.id);
    else if (input.id) rows = rows.map(item => item.id === input.id ? { ...item, name: input.name } : item);
    else rows = [...rows, { id: 'server-' + (++sequence), type: input.type, name: input.name, locked: false }];
    return rows;
  }};
  const query = { useQuery: () => ({ data: cache }), useMutation: () => ({ mutateAsync: service.writeCatalog }), useQueryClient: () => ({ setQueryData: (_, fn) => { cache = fn(cache); }, invalidateQueries: async () => {} }) };
  const mod = evaluate("providers/CatalogProvider.tsx", name => name === "react" ? react : name === "react/jsx-runtime" ? { jsx: (type, props) => ({ type, props }) } : name === '@tanstack/react-query' ? query : name.endsWith('catalogService') ? service : name.endsWith('AuthContexProvider') ? { useAuth: () => ({user:{userId:'u1'},isLoading:false}) } : name.endsWith("/catalog") ? rules : constants);
  return () => { index = 0; return mod.CatalogProvider({ children: null }).props.value; };
}
test("six groups isolate names, trim input, reject blanks/duplicates and preserve IDs on rename", async () => {
  const render = provider();
  let catalog = render();
  const id = await catalog.save("Expense", "  Market  ");
  catalog = render();
  await catalog.save("Income", "Market");
  catalog = render();
  await assert.rejects(catalog.save("Expense", "market"));
  await assert.rejects(catalog.save("Expense", " "));
  await assert.rejects(catalog.save("Expense", "Default"));
  await catalog.save("Expense", "Groceries", id);
  assert.equal(render().custom.find(item => item.id === id).name, "Groceries");
  assert.equal(rules.CATALOG_TYPES.length, 6);
});
test("locked/default choices cannot mutate, including through callbacks captured before locking", async () => {
  const render = provider();
  let catalog = render();
  const id = await catalog.save("Expense", "Used choice");
  catalog = render();
  catalog.lock("Expense", "Used choice");
  await assert.rejects(catalog.save("Expense", "Changed", id));
  await assert.rejects(catalog.remove(id));
  await assert.rejects(catalog.remove("EXPENSE_CATEGORY_OPTIONS"));
  assert.equal(render().custom.find(item => item.id === id).name, "Used choice");
});
test("same-frame additions have unique IDs and unreferenced deletion never removes another group", async () => {
  const render = provider();
  let catalog = render();
  const first = await catalog.save("Event", "Party");
  catalog = render();
  const second = await catalog.save("Transaction", "Voucher");
  catalog = render();
  assert.notEqual(first, second);
  await catalog.remove(first);
  assert.deepEqual(Array.from(render().custom, item => item.id), [second]);
});
