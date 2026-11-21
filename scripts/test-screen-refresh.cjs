// Real TanStack cache fixtures plus a small controller harness; no network/native financial writes.
/* global __dirname */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const ts = require("typescript");
const {
  QueryClient,
  QueryObserver,
  InfiniteQueryObserver,
  onlineManager,
} = require("@tanstack/react-query");

function load(file, overrides = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(
    fs.readFileSync(path.join(__dirname, "..", file), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    },
  ).outputText;
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, {
    Promise,
    ...overrides.globals,
  })((name) => overrides[name] || require(name), module, module.exports);
  return module.exports;
}
const { refreshScreenQueries } = load("utils/queryRefresh.ts");
const tick = () => new Promise((resolve) => setImmediate(resolve));

function fixture() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
    },
  });
  const cleanups = [];
  const calls = [];
  function read(key, options = {}) {
    client.setQueryData(key, options.data ?? "cached");
    const observer = new QueryObserver(client, {
      queryKey: key,
      enabled: options.enabled ?? true,
      queryFn:
        options.queryFn ||
        (async () => {
          calls.push(key);
          return "fresh";
        }),
      staleTime: Infinity,
    });
    cleanups.push(observer.subscribe(() => {}));
  }
  return {
    client,
    calls,
    read,
    close() {
      cleanups.forEach((cleanup) => cleanup());
      client.clear();
    },
  };
}

test("only current account, selected params and active scopes refresh; overlapping scopes deduplicate", async () => {
  const f = fixture();
  const selected = ["expenses", "A", "log", { category: "Food", page: 2 }];
  const otherFilter = ["expenses", "A", "log", { category: "Travel", page: 1 }];
  const collection = ["expenses", "A", "collection"];
  [
    selected,
    otherFilter,
    collection,
    ["expenses", "B", "collection"],
    ["expenseAlarms", "A"],
    ["homeStats", "A"],
  ].forEach((key) => f.read(key));
  f.read(["expenses", "A", "detail", "inactive"], { enabled: false });
  try {
    await refreshScreenQueries(f.client, [
      selected,
      collection,
      collection,
      ["expenses", "A", "detail"],
    ]);
    assert.deepEqual(f.calls, [selected, collection]);
    assert.equal(f.client.getQueryData(otherFilter), "cached");
    assert.equal(f.client.getQueryData(selected), "fresh");
  } finally {
    f.close();
  }
});

test("retained disabled report regions are excluded and matching current range is retained", async () => {
  const f = fixture();
  const visible = [
    "reports",
    "A",
    "/meta-for-expense/expense-trend",
    { range: "30" },
  ];
  f.read(visible);
  f.read(["reports", "A", "/meta-for-income/summary", {}], { enabled: false });
  f.read(["reports", "A", "/meta-for-expense/expense-trend", { range: "7" }], {
    enabled: false,
  });
  try {
    await refreshScreenQueries(f.client, [
      { queryKey: ["reports", "A"], exact: false },
    ]);
    assert.deepEqual(f.calls, [visible]);
  } finally {
    f.close();
  }
});

test("join an existing request instead of cancelling/restarting it", async () => {
  const f = fixture();
  let finish;
  let started = 0;
  const key = ["notes", "A", "list", { page: 2, limit: 8 }];
  f.read(key, {
    queryFn: () => {
      started++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
  });
  try {
    const first = f.client.refetchQueries({ queryKey: key, exact: true });
    const joined = refreshScreenQueries(f.client, [key]);
    assert.equal(started, 1);
    assert.equal(f.client.getQueryData(key), "cached");
    finish("new rows");
    await Promise.all([first, joined]);
    assert.equal(started, 1);
    assert.equal(f.client.getQueryData(key), "new rows");
  } finally {
    f.close();
  }
});

test("one failed region retains cache while successful siblings update", async () => {
  const f = fixture();
  const failed = ["budgets", "A", "2026-11", "insight"];
  const success = ["budgets", "A", "2026-11", "summary"];
  f.read(failed, {
    queryFn: async () => {
      throw Error("fixture failure");
    },
  });
  f.read(success);
  try {
    await refreshScreenQueries(f.client, [
      { queryKey: ["budgets", "A", "2026-11"], exact: false },
    ]);
    assert.equal(f.client.getQueryData(failed), "cached");
    assert.equal(f.client.getQueryState(failed).status, "error");
    assert.equal(f.client.getQueryData(success), "fresh");
  } finally {
    f.close();
  }
});

test("offline-paused reads do not hold the refresh promise indefinitely", async () => {
  const f = fixture();
  const key = ["notes", "A", "list", { page: 1 }];
  f.read(key);
  onlineManager.setOnline(false);
  try {
    await refreshScreenQueries(f.client, [key]);
    assert.equal(f.client.getQueryState(key).fetchStatus, "paused");
    assert.equal(f.calls.length, 0);
  } finally {
    f.close();
    onlineManager.setOnline(true);
  }
});

test("trigger ends next frame but locks duplicates until settlement; cleanup cancels frame", async () => {
  const states = [];
  const cleanups = [];
  const frames = new Map();
  let id = 0;
  const react = {
    useState: (value) => [value, (next) => states.push(next)],
    useRef: (value) => ({ current: value }),
    useCallback: (fn) => fn,
    useEffect: (fn) => cleanups.push(fn()),
  };
  const hook = load("hooks/usePullToRefresh.ts", {
    react,
    globals: {
      requestAnimationFrame: (fn) => {
        frames.set(++id, fn);
        return id;
      },
      cancelAnimationFrame: (key) => frames.delete(key),
    },
  }).default;
  let requests = 0;
  let finish;
  const pull = hook(() => {
    requests++;
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  pull.onRefresh();
  pull.onRefresh();
  await tick();
  assert.equal(requests, 1);
  frames.get(1)();
  frames.delete(1);
  assert.deepEqual(states, [true, false]);
  pull.onRefresh();
  await tick();
  assert.equal(requests, 1);
  finish();
  await tick();
  pull.onRefresh();
  await tick();
  assert.equal(requests, 2);
  cleanups.forEach((cleanup) => cleanup?.());
  assert.equal(frames.size, 0);
  finish();
  await tick();
  assert.deepEqual(states, [true, false, true]);
});

// Refetch must preserve TanStack's complete infinite-query semantics, not append stale batches.
test("current infinite Log pages refetch consistently after deletion", async () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity, staleTime: Infinity },
    },
  });
  let rows = Array.from({ length: 45 }, (_, id) => ({ id }));
  const key = ["expenses", "A", "log", { searchText: "match" }];
  const observer = new InfiniteQueryObserver(client, {
    queryKey: key,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => ({
      rows: rows.slice((pageParam - 1) * 20, pageParam * 20),
      total: rows.length,
    }),
    getNextPageParam: (last, pages) =>
      pages.length * 20 < last.total ? pages.length + 1 : undefined,
  });
  const unsubscribe = observer.subscribe(() => {});
  try {
    await observer.refetch();
    await observer.fetchNextPage();
    await observer.fetchNextPage();
    assert.equal(client.getQueryData(key).pages.length, 3);
    rows = rows.slice(0, 12);
    await refreshScreenQueries(client, [key]);
    const data = client.getQueryData(key);
    assert.equal(data.pages.length, 1);
    assert.deepEqual(
      data.pages.flatMap((page) => page.rows),
      rows,
    );
  } finally {
    unsubscribe();
    client.clear();
  }
});
