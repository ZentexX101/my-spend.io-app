// Entry diagnostics must not leak sessions or emit logs outside the requested path.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const ts = require("typescript");

function load(development = true) {
  let time = 0;
  const logs = [];
  const exports = {};
  const source = fs.readFileSync(path.join(__dirname, "../utils/expenseReportEntryTiming.ts"), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, {
    exports, __DEV__: development, performance: { now: () => time },
    console: { log: (...args) => logs.push(args) },
  });
  return { api: exports, logs, advance: (ms) => { time += ms; } };
}

test("idle module evaluation is silent and appears in the next tap baseline", () => {
  const { api, logs } = load();
  api.noteExpenseReportModuleEvaluated("ExpenseReportPage");
  assert.equal(logs.length, 0);
  api.beginExpenseReportEntry();
  assert.equal(logs[0][1].expensePageEvaluated, true);
  assert.equal(logs[0][1].reportsScreenEvaluated, false);
});

test("milestones use tap origin, deduplicate, and ignore an older entry's callbacks", () => {
  const { api, logs, advance } = load();
  api.beginExpenseReportEntry();
  const first = api.getExpenseReportEntryId();
  advance(25);
  api.markExpenseReportEntry(first, "shell");
  api.markExpenseReportEntry(first, "shell");
  assert.match(logs[1][0], /25 ms \(\+25 ms\)/);
  assert.equal(logs.length, 2);
  api.beginExpenseReportEntry();
  const second = api.getExpenseReportEntryId();
  api.markExpenseReportEntry(first, "late layout");
  api.endExpenseReportEntry(first);
  assert.equal(api.getExpenseReportEntryId(), second);
  assert.equal(logs.length, 3);
  api.endExpenseReportEntry(second);
  assert.equal(api.getExpenseReportEntryId(), null);
});

test("abandoned taps expire without timers and production diagnostics are inert", () => {
  const { api, advance } = load();
  api.beginExpenseReportEntry();
  advance(15001);
  assert.equal(api.getExpenseReportEntryId(), null);
  const production = load(false);
  production.api.beginExpenseReportEntry();
  production.api.noteExpenseReportModuleEvaluated("ExpenseReportPage");
  production.api.markExpenseReportEntry(null, "shell");
  assert.equal(production.api.getExpenseReportEntryId(), null);
  assert.equal(production.logs.length, 0);
});

test("work measurements execute once per call but log once per entry; production returns the calculation unchanged", () => {
  const {api,logs,advance} = load();
  api.beginExpenseReportEntry();
  const id = api.getExpenseReportEntryId();
  let calls = 0;
  const result = {};
  const build = () => { calls++; advance(12); return result; };
  assert.equal(api.measureExpenseReportWork(id,"calculated",build),result);
  assert.equal(logs[1][1].workMs,12);
  api.measureExpenseReportWork(id,"calculated",build);
  assert.equal(calls,2); assert.equal(logs.length,2);
  assert.equal(load(false).api.measureExpenseReportWork(null,"calculated",()=>result),result);
});

test("section profiler is scoped to the active entry and emits only mount/first-update measurements", () => {
  const {api,logs} = load();
  assert.equal(api.canProfileExpenseReport(null),false);
  api.beginExpenseReportEntry(); const id=api.getExpenseReportEntryId();
  assert.equal(api.canProfileExpenseReport(id),true);
  api.markExpenseSectionRender(id,"Expense categories","mount",100.4,120.7);
  api.markExpenseSectionRender(id,"Expense categories","mount",999,999);
  api.markExpenseSectionRender(id,"Expense categories","nested-update",30,70);
  api.markExpenseSectionRender(id,"Expense categories","update",999,999);
  assert.equal(logs.length,3);
  assert.equal(logs[1][1].actualRenderMs,100); assert.equal(logs[1][1].baseRenderMs,121);
  assert.equal(logs[2][1].actualRenderMs,30);
  api.endExpenseReportEntry(id); assert.equal(api.canProfileExpenseReport(id),false);
  const production=load(false); assert.equal(production.api.canProfileExpenseReport(1),false);
  production.api.markExpenseSectionRender(null,"Expense categories","mount",100,100);
  assert.equal(production.logs.length,0);
});
