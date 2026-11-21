// Exercise actual cache fetching and the trigger-only gesture without a native build.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { QueryClient, QueryObserver, matchQuery } = require("@tanstack/react-query");

function load(file, mock, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, { exports, require: mock, ...globals });
  return exports.default;
}

test("cached loaders track exact account/region reads independently and stop on failure", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  let account = "A", finishA, finishB;
  const keyA = ["incomes", "A", "collection"];
  const keyB = ["expenses", "A", "collection"];
  client.setQueryData(keyA, [1]);
  client.setQueryData(keyB, [2]);
  const a = new QueryObserver(client, { queryKey: keyA, staleTime: Infinity, queryFn: () => new Promise(resolve => { finishA = resolve; }) });
  const b = new QueryObserver(client, { queryKey: keyB, staleTime: Infinity, queryFn: () => new Promise((_resolve, reject) => { finishB = reject; }) });
  const offA = a.subscribe(() => {}), offB = b.subscribe(() => {});
  const hook = load("hooks/useReadFetching.ts", name => {
    if (name.includes("AuthContex")) return { useAuth: () => ({ user: { userId: account }, isLoading: false }) };
    if (name.includes("react-query")) return { useIsFetching: filters => client.isFetching(filters) };
    if (name.includes("queryRefresh")) return { matchesRefreshScope: (scope, query) => matchQuery("queryKey" in scope ? scope : { queryKey: scope, exact: true }, query) };
    throw Error(name);
  });
  try {
    const reqA = a.refetch(), reqB = b.refetch();
    assert.equal(hook([["incomes", "collection"]]), true);
    assert.equal(hook([["expenses", "collection"]]), true);
    assert.equal(hook([["incomes", "log", { page: 2 }]]), false);
    assert.equal(hook([["incomes", "collection"]], false), false);
    account = "B";
    assert.equal(hook([["incomes", "collection"]]), false);
    account = "A";
    finishA([3]);
    await reqA;
    assert.equal(hook([["incomes", "collection"]]), false);
    assert.equal(hook([["expenses", "collection"]]), true);
    finishB(Error("offline"));
    await reqB;
    assert.equal(hook([["expenses", "collection"]]), false);
    assert.deepEqual(client.getQueryData(keyB), [2]);
  } finally {
    offA(); offB(); client.clear();
  }
});

test("pull spinner ends next frame while duplicate pulls wait for the real request", async () => {
  const refs = [], frames = [];
  let cursor = 0, spinner = false, calls = 0, finish;
  const request = new Promise(resolve => { finish = resolve; });
  const hook = load("hooks/usePullToRefresh.ts", () => ({
    useState: () => [spinner, value => { spinner = value; }],
    useRef: value => refs[cursor++] ?? (refs[cursor - 1] = { current: value }),
    useCallback: fn => fn,
    useEffect: fn => fn(),
  }), {
    requestAnimationFrame: fn => { frames.push(fn); return frames.length; },
    cancelAnimationFrame() {},
  });
  const pull = hook(() => { calls++; return request; });
  pull.onRefresh();
  await Promise.resolve();
  assert.equal(spinner, true);
  frames.shift()();
  assert.equal(spinner, false);
  pull.onRefresh();
  assert.equal(calls, 1);
  finish();
  for (let i = 0; i < 8; i++) await Promise.resolve();
  pull.onRefresh();
  await Promise.resolve();
  assert.equal(calls, 2);
});
