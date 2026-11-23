const { test } = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
const jsx = (type, props) => ({ type, props });
test("loading actions show a download placeholder while Done remains usable; failure keeps download disabled", () => {
  let backs = 0;
  const Shell = load(
    "components/Transactions/TransactionDetailsLoading.tsx",
    (name) => {
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "react-native")
        return { View: "view", Text: "text", ScrollView: "scroll" };
      if (name === "expo-router") return { useRouter: () => ({}) };
      if (name === "@react-navigation/native")
        return { useIsFocused: () => true };
      if (name === "react-native-safe-area-context")
        return { useSafeAreaInsets: () => ({}) };
      if (name.endsWith("DownloadSkeleton"))
        return { default: "download-placeholder" };
      return {
        default: name.endsWith("CommonButton") ? "button" : "component",
      };
    },
  );
  const flatten = (node) =>
    !node
      ? []
      : Array.isArray(node)
        ? node.flatMap(flatten)
        : typeof node === "object"
          ? [node, ...flatten(node.props.children)]
          : [];
  let tree = flatten(
    Shell({
      loading: true,
      onBack: () => {
        backs++;
      },
    }),
  );
  assert.ok(tree.some((node) => node.type === "download-placeholder"));
  assert.equal(
    tree.some(
      (node) => node.type === "button" && node.props.buttonText === "Download",
    ),
    false,
  );
  tree.find((node) => node.props.buttonText === "Done").props.onPressFunc();
  assert.equal(backs, 1);
  tree = flatten(Shell({ loading: false, error: Error("Unavailable") }));
  assert.equal(
    tree.find((node) => node.props.buttonText === "Download").props
      .disabledCondition1,
    true,
  );
});
function load(file, mock, globals = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    { exports, require: mock, ...globals },
  );
  return exports.default;
}
function entryHarness({ failOnce = false } = {}) {
  const slots = [],
    effects = [],
    frames = new Map(),
    routes = [];
  let cursor = 0,
    next = 0,
    focused = true,
    calls = 0;
  const react = {
    useState(value) {
      const i = cursor++;
      slots[i] ??= { value };
      return [
        slots[i].value,
        (v) => {
          slots[i].value = typeof v === "function" ? v(slots[i].value) : v;
        },
      ];
    },
    useEffect(callback, deps) {
      const i = cursor++,
        old = slots[i];
      if (!old || deps.some((value, j) => value !== old.deps[j]))
        effects.push(() => {
          old?.cleanup?.();
          slots[i] = { deps, cleanup: callback() };
        });
    },
  };
  const Content = () => {};
  const prepare = () => {
    calls++;
    if (failOnce && calls === 1) throw Error("Module failed");
    return Content;
  };
  const router = { canGoBack: () => true, back: () => routes.push("back") };
  const Entry = load(
    "components/Transactions/TransactionDetailsEntry.tsx",
    (name) => {
      if (name === "react") return react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "expo-router") return { useRouter: () => router };
      if (name === "@react-navigation/native")
        return { useIsFocused: () => focused };
      return { default: "shell" };
    },
    {
      requestAnimationFrame: (fn) => {
        frames.set(++next, fn);
        return next;
      },
      cancelAnimationFrame: (id) => frames.delete(id),
    },
  );
  return {
    render: () => {
      cursor = 0;
      const tree = Entry({
        title: "Warranty Details",
        fallback: "/product",
        load: prepare,
      });
      effects.splice(0).forEach((fn) => fn());
      return tree;
    },
    frame: () => {
      const [id, callback] = frames.entries().next().value;
      frames.delete(id);
      callback();
    },
    focus: (value) => {
      focused = value;
    },
    unmount: () => slots.forEach((slot) => slot?.cleanup?.()),
    count: () => calls,
    frames,
    routes,
    Content,
  };
}
test("details entry renders usable shell before preparing content, then mounts it without waiting on an API", () => {
  const h = entryHarness();
  const shell = h.render();
  assert.equal(shell.type, "shell");
  assert.equal(h.count(), 0);
  shell.props.onBack();
  assert.deepEqual(h.routes, ["back"]);
  h.frame();
  assert.equal(h.count(), 0);
  h.frame();
  assert.equal(h.count(), 1);
  assert.equal(h.render().type, h.Content);
  h.unmount();
});
test("blur/unmount cancels pending module preparation; focus retries and module errors remain recoverable", () => {
  const h = entryHarness({ failOnce: true });
  h.render();
  h.frame();
  h.focus(false);
  h.render();
  assert.equal(h.frames.size, 0);
  assert.equal(h.count(), 0);
  h.focus(true);
  h.render();
  h.frame();
  h.frame();
  const error = h.render();
  assert.equal(error.props.loading, false);
  assert.ok(error.props.error);
  error.props.retry();
  h.render();
  h.frame();
  h.frame();
  assert.equal(h.render().type, h.Content);
  h.unmount();
  assert.equal(h.frames.size, 0);
  const left = entryHarness();
  left.render();
  left.unmount();
  assert.equal(left.frames.size, 0);
  assert.equal(left.count(), 0);
});
test("five public route modules defer their saved-details imports until the entry shell requests them", () => {
  for (const kind of ["income", "expense", "product", "loan", "subscription"]) {
    let prepared = 0;
    const Route = load(`app/${kind}-details.tsx`, (name) => {
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name.endsWith("TransactionDetailsEntry")) return { default: "entry" };
      prepared++;
      return { default: "content" };
    });
    const entry = Route();
    assert.equal(entry.type, "entry");
    assert.equal(prepared, 0);
    assert.equal(entry.props.load(), "content");
    assert.equal(prepared, 1);
  }
});
