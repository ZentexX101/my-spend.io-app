// Preserve comparison values/labels while reusing expensive native date formatters.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
function loadComparison() {
  let formatters = 0;
  const intl = Object.create(Intl);
  intl.DateTimeFormat = function (...args) { formatters++; return new Intl.DateTimeFormat(...args); };
  const cache = {};
  function load(name) {
    if (cache[name]) return cache[name];
    if (name === "constants/expense") return { EXPENSE_CATEGORY_OPTIONS: [] };
    const exports = {};
    const source = fs.readFileSync(`${__dirname}/../utils/${name}.ts`, "utf8");
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, {
      exports, Intl: intl, require: path => load(path.replace("@/utils/", "")),
    });
    return cache[name] = exports;
  }
  return { api: load("expenseReports"), date: load("date"), ranges: load("reports"), formatterCount: () => formatters };
}
test("daily and year labels match the previous en-US presentation with at most two formatter instances", () => {
  const {api,date,ranges,formatterCount} = loadComparison();
  const today = "2026-11-18";
  for (const range of ["7","15","30","365"]) {
    const result = api.buildExpenseComparison([],range,today);
    const {start} = ranges.getReportWindow(range,today);
    assert.equal(result.hasData,false);
    assert.equal(result.points.length,range === "365" ? 13 : Number(range));
    assert.equal(result.points[0].current.dateLabel.startsWith(date.parseDateOnly(start).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})),true);
    for (const point of result.points) {
      assert.equal(point.current.value,0); assert.equal(point.previous.value,0);
      if (range !== "365") {
        const currentDate = new Date(point.current.dateLabel);
        assert.equal(point.label,String(currentDate.getDate()));
      }
    }
    assert.equal(formatterCount(),range === "365" ? 2 : 1);
  }
  api.buildExpenseComparison([],"30",today);
  assert.equal(formatterCount(),2);
});
test("consecutive periods keep amounts, breakdowns and date boundaries; changed data never uses a stale report cache", () => {
  const {api} = loadComparison();
  const category = {id:"food",name:"Food"};
  const entries = [{amount:10,date:"2026-11-18",category},{amount:3,date:"2026-11-11",category},{amount:999,date:"2026-11-19",category}];
  const result = api.buildExpenseComparison(entries,"7","2026-11-18");
  const last = result.points.at(-1);
  assert.equal(last.current.value,10); assert.equal(last.previous.value,3);
  assert.equal(last.current.dateLabel,"Nov 18, 2026"); assert.equal(last.previous.dateLabel,"Nov 11, 2026");
  assert.equal(last.current.breakdown[0].name,"Food");
  assert.equal(api.buildExpenseComparison([{...entries[0],amount:20}],"7","2026-11-18").points.at(-1).current.value,20);
  assert.equal(api.buildExpenseComparison([],"7","invalid").points.length,0);
});
