const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
function load(file, requireMock = () => ({}), extra = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    { exports, require: requireMock, ...extra },
  );
  return exports;
}
const scheduling = load("utils/reportMountQueue.ts");
function clock() {
  const work = [];
  return {
    schedule: (fn) => {
      const row = { fn, cancelled: false };
      work.push(row);
      return () => (row.cancelled = true);
    },
    tick() {
      const row = work.shift();
      if (row && !row.cancelled) row.fn();
    },
    pending: () => work.filter((r) => !r.cancelled).length,
  };
}
test("cached section mounts are deferred and independent of sibling chart readiness", () => {
  const c = clock(),
    enqueue = scheduling.createReportMountQueue(c.schedule),
    seen = [];
  enqueue(() => seen.push("category"));
  enqueue(() => seen.push("events"));
  enqueue(() => seen.push("comparison"));
  assert.deepEqual(seen, []);
  assert.equal(c.pending(), 1);
  c.tick();
  assert.deepEqual(seen, ["category"]);
  // No category layout/API/onReady callback is needed to release the next region.
  c.tick();
  assert.deepEqual(seen, ["category", "events"]);
  c.tick();
  assert.deepEqual(seen, ["category", "events", "comparison"]);
});
test("unmount/filter cancellation removes stale tasks without starving other report regions", () => {
  const c = clock(),
    enqueue = scheduling.createReportMountQueue(c.schedule),
    seen = [];
  const cancel = enqueue(() => seen.push("old-account"));
  enqueue(() => seen.push("current-account"));
  cancel();
  c.tick();
  assert.deepEqual(seen, ["current-account"]);
  const last = enqueue(() => seen.push("unmounted"));
  last();
  c.tick();
  assert.deepEqual(seen, ["current-account"]);
});
function regionHarness(initial = {}) {
  let cursor = 0,
    effects = [],
    props = {
      path: "/meta-for-expense/category-chart",
      active: true,
      parse: (x) => x,
      children: (data) => {
        calls.push(data);
        return { content: data };
      },
      ...initial,
    },
    account = "A",
    query = { data: { amount: 10 }, isError: false },
    calls = [];
  const slots = [],
    deferred = [];
  const react = {
    useState: (initial) => {
      const i = cursor++;
      if (!(i in slots)) slots[i] = initial;
      return [slots[i], (value) => (slots[i] = value)];
    },
    useEffect: (fn, deps) => {
      const i = cursor++;
      const previous = slots[i];
      if (!previous || deps.some((d, j) => previous.deps[j] !== d)) {
        previous?.cleanup?.();
        slots[i] = { deps };
        effects.push(() => (slots[i].cleanup = fn()));
      }
    },
  };
  const runtime = {
    jsx: (type, props) => ({ type, props }),
    jsxs: (type, props) => ({ type, props }),
  };
  const component = load("components/Reports/RemoteReport.tsx", (name) =>
    name === "react"
      ? react
      : name === "react/jsx-runtime"
        ? runtime
        : name.includes("AuthContex")
          ? { useAuth: () => ({ user: { userId: account }, isLoading: false }) }
          : name.includes("useAppActive")
            ? { useAppActive: () => true }
            : name.includes("react-query")
              ? { useQuery: () => query }
              : name.includes("reportMountQueue")
                ? {
                    enqueueReportMount: (fn) => {
                      const row = { fn, cancelled: false };
                      deferred.push(row);
                      return () => (row.cancelled = true);
                    },
                  }
                : name.includes("ReportSummarySkeleton")
                  ? {
                      default: "SummarySkeleton",
                      isReportSummary: (path) => path.endsWith("/summary"),
                    }
                  : name.includes("errrorHandler")
                    ? { getErrorMessage: () => "Request failed" }
                    : { default: "Component" },
  );
  return {
    render() {
      cursor = 0;
      const tree = component.default(props);
      const pending = effects;
      effects = [];
      pending.forEach((fn) => fn());
      return tree;
    },
    tick() {
      const task = deferred.shift();
      if (task && !task.cancelled) task.fn();
    },
    setProps: (next) => (props = { ...props, ...next }),
    setQuery: (next) => (query = next),
    setAccount: (value) => (account = value),
    calls,
    pending: () => deferred.filter((r) => !r.cancelled).length,
  };
}
test("summary cache is rendered immediately while heavy cached children wait outside first commit", () => {
  const summary = regionHarness({ path: "/meta-for-income/summary" });
  summary.render();
  assert.equal(summary.calls.length, 1);
  assert.equal(summary.pending(), 0);
  const chart = regionHarness();
  chart.render();
  assert.equal(chart.calls.length, 0);
  assert.equal(chart.pending(), 1);
  chart.tick();
  chart.render();
  assert.equal(chart.calls.length, 1);
});
test("independent query failure does not block a sibling and does not keep scheduling an error skeleton", () => {
  const failed = regionHarness(),
    ready = regionHarness();
  failed.setQuery({ data: undefined, isError: true });
  failed.render();
  assert.equal(failed.pending(), 0);
  ready.render();
  ready.tick();
  ready.render();
  assert.equal(ready.calls.length, 1);
  assert.equal(failed.calls.length, 0);
});
test("new filter/account never reveals a queued old response; cached data remains available after an error", () => {
  const h = regionHarness();
  h.render();
  h.setProps({ params: { days: "30" } });
  h.setAccount("B");
  h.setQuery({ data: { amount: 25 }, isError: false });
  h.render();
  h.tick();
  h.render();
  assert.equal(h.calls.length, 0);
  h.tick();
  h.render();
  assert.equal(h.calls[0].amount, 25);
  h.setProps({ active: false });
  h.render();
  assert.equal(h.calls.at(-1).amount, 25);
  assert.equal(h.pending(), 0);
  h.setQuery({ data: { amount: 30 }, isError: true });
  h.render();
  assert.equal(h.calls.at(-1).amount, 30);
  assert.equal(h.pending(), 0);
});

test("cached summary and chart replay loaders independently until their own fetch settles", () => {
  const summary = regionHarness({ path: "/meta-for-income/summary" });
  const chart = regionHarness();
  summary.render();
  chart.render();
  chart.tick();
  chart.render();
  summary.setQuery({ data: { amount: 10 }, isFetching: true, isError: false });
  chart.setQuery({ data: { amount: 10 }, isFetching: true, isError: false });
  const summaryCalls = summary.calls.length;
  const chartCalls = chart.calls.length;
  summary.render();
  chart.render();
  assert.equal(summary.calls.length, summaryCalls);
  assert.equal(chart.calls.length, chartCalls);
  summary.setQuery({ data: { amount: 12 }, isFetching: false, isError: false });
  summary.render();
  chart.render();
  assert.equal(summary.calls.at(-1).amount, 12);
  assert.equal(chart.calls.length, chartCalls);
  chart.setQuery({ data: { amount: 10 }, isFetching: false, isError: true });
  chart.render();
  assert.equal(chart.calls.at(-1).amount, 10);
  assert.equal(chart.pending(), 0);
});
test("a loading section mounts its empty result normally rather than remaining in a loader", () => {
  const h = regionHarness();
  h.setQuery({ data: undefined, isError: false });
  h.render();
  assert.equal(h.pending(), 0);
  h.setQuery({ data: [], isError: false });
  h.render();
  h.tick();
  h.render();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].length, 0);
});
