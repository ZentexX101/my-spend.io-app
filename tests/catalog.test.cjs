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
  const mod = evaluate("providers/CatalogProvider.tsx", name => name === "react" ? react : name === "react/jsx-runtime" ? { jsx: (type, props) => ({ type, props }) } : name.endsWith("/catalog") ? rules : constants);
  return () => { index = 0; return mod.CatalogProvider({ children: null }).props.value; };
}
test("six groups isolate names, trim input, reject blanks/duplicates and preserve IDs on rename", () => {
  const render = provider();
  const catalog = render();
  const id = catalog.save("Expense", "  Market  ");
  catalog.save("Income", "Market");
  assert.throws(() => catalog.save("Expense", "market"));
  assert.throws(() => catalog.save("Expense", " "));
  assert.throws(() => catalog.save("Expense", "Default"));
  catalog.save("Expense", "Groceries", id);
  assert.equal(render().custom.find(item => item.id === id).name, "Groceries");
  assert.equal(rules.CATALOG_TYPES.length, 6);
});
test("locked/default choices cannot mutate, including through callbacks captured before locking", () => {
  const render = provider();
  const catalog = render();
  const id = catalog.save("Expense", "Used choice");
  catalog.lock("Expense", "Used choice");
  assert.throws(() => catalog.save("Expense", "Changed", id));
  assert.throws(() => catalog.remove(id));
  assert.throws(() => catalog.remove("EXPENSE_CATEGORY_OPTIONS"));
  assert.equal(render().custom.find(item => item.id === id).name, "Used choice");
});
test("same-frame additions have unique IDs and unreferenced deletion never removes another group", () => {
  const render = provider();
  const catalog = render();
  const first = catalog.save("Event", "Party");
  const second = catalog.save("Transaction", "Voucher");
  assert.notEqual(first, second);
  catalog.remove(first);
  assert.deepEqual(Array.from(render().custom, item => item.id), [second]);
});
