// Actual TSX/hook execution with native boundaries mocked; no device/live claim.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
const jsx = (type, props) => ({ type, props });
const flat = (n) =>
  !n
    ? []
    : Array.isArray(n)
      ? n.flatMap(flat)
      : typeof n === "object"
        ? [n, ...flat(n.props?.children)]
        : [];
function load(file, req, globals = {}, append = "") {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8") + append, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    { exports, require: req, ...globals },
  );
  return exports;
}
function hooks() {
  const slots = [],
    effects = [];
  let cursor = 0;
  const react = {
    useState(initial) {
      const i = cursor++;
      if (!slots[i])
        slots[i] = {
          value: typeof initial === "function" ? initial() : initial,
        };
      return [
        slots[i].value,
        (v) => {
          slots[i].value = typeof v === "function" ? v(slots[i].value) : v;
        },
      ];
    },
    useRef(value) {
      const i = cursor++;
      return (slots[i] ??= { current: value });
    },
    useCallback(fn) {
      return fn;
    },
    useMemo(fn) {
      return fn();
    },
    useEffect(fn, deps) {
      const i = cursor++,
        old = slots[i];
      if (!old || deps.some((v, j) => v !== old.deps[j]))
        effects.push(() => {
          old?.cleanup?.();
          slots[i] = { deps, cleanup: fn() };
        });
    },
  };
  return {
    react,
    render(fn) {
      cursor = 0;
      const tree = fn();
      effects.splice(0).forEach((fn) => fn());
      return tree;
    },
    unmount() {
      slots.forEach((s) => s?.cleanup?.());
    },
  };
}
test("Budget entry paints shell first, cancels on blur, and recovers only through explicit retry", () => {
  const h = hooks(),
    frames = new Map();
  let focused = true,
    seq = 0,
    calls = 0,
    errors = 0;
  const Content = () => {};
  const prepare = () => {
    if (++calls === 1) throw Error("load failed");
    return Content;
  };
  const Entry = load(
    "components/Budget/BudgetEntry.tsx",
    (name) => {
      if (name === "react") return h.react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "@react-navigation/native")
        return { useIsFocused: () => focused };
      // Intentionally unstable alert function checks that failure cannot cause a load loop.
      if (name.includes("useAlertDialog"))
        return { useAlertDialog: () => ({ showError: () => errors++ }) };
      return { default: name.endsWith("BudgetButton") ? "button" : "shell" };
    },
    {
      requestAnimationFrame: (fn) => {
        frames.set(++seq, fn);
        return seq;
      },
      cancelAnimationFrame: (id) => frames.delete(id),
    },
  ).default;
  const render = () => h.render(() => Entry({ load: prepare }));
  const frame = () => {
    const [id, fn] = frames.entries().next().value;
    frames.delete(id);
    fn();
  };
  assert.equal(render().type, "shell");
  assert.equal(calls, 0);
  frame();
  focused = false;
  render();
  assert.equal(frames.size, 0);
  focused = true;
  render();
  frame();
  frame();
  const failed = render();
  assert.equal(errors, 1);
  assert.equal(frames.size, 0);
  render();
  assert.equal(calls, 1);
  flat(failed)
    .find((n) => n.type === "button")
    .props.onPressFunc();
  render();
  frame();
  frame();
  assert.equal(render().type, Content);
  assert.equal(calls, 2);
  h.unmount();
  assert.equal(frames.size, 0);
});
test("refresh preserves measured body height and hides stale controls; default placeholder remains supported", () => {
  const h = hooks();
  const Region = load("components/ui/ReadLoadingRegion.tsx", (name) =>
    name === "react"
      ? h.react
      : name === "react/jsx-runtime"
        ? { jsx, jsxs: jsx }
        : name === "react-native"
          ? { View: "view" }
          : { default: "default-skeleton" },
  ).default;
  const render = (loading, placeholder) =>
    h.render(() =>
      Region({ loading, placeholder, children: jsx("draft", {}) }),
    );
  const body = render(false).props.children[1];
  body.props.onLayout({ nativeEvent: { layout: { height: 1200 } } });
  let tree = render(true, jsx("budget-skeleton", {}));
  assert.equal(tree.props.style.minHeight, 1200);
  assert.equal(tree.props.children[0].type, "budget-skeleton");
  assert.equal(tree.props.children[1].props.style.display, "none");
  assert.equal(
    tree.props.children[1].props.importantForAccessibility,
    "no-hide-descendants",
  );
  tree = render(true);
  assert.equal(tree.props.children[0].type, "default-skeleton");
  tree = render(false);
  assert.equal(tree.props.style, undefined);
});
test("adaptive footer uses actual nav/action heights and plain dashboard scroll; legacy geometry remains", () => {
  const h = hooks();
  const mod = load(
    "components/ui/FeaturePage.tsx",
    (name) => {
      if (name === "react") return h.react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "react-native")
        return { View: "view", Text: "text", ScrollView: "native-scroll" };
      if (name === "expo-router")
        return { useRouter: () => ({}), useFocusEffect() {} };
      if (name.includes("safe-area"))
        return {
          useSafeAreaInsets: () => ({ top: 24, left: 0, right: 0, bottom: 34 }),
        };
      if (name.includes("keyboard-controller"))
        return {
          KeyboardAwareScrollView: "aware-scroll",
          KeyboardStickyView: "sticky",
        };
      if (name.includes("reanimated"))
        return {
          default: { createAnimatedComponent: (x) => x },
          useSharedValue: (value) => ({ value }),
          useAnimatedScrollHandler: (fn) => fn,
        };
      if (name.includes("useScreenRefresh")) return { default: () => ({}) };
      if (name.includes("HomeBottomNavigation"))
        return { HomeBottomNavigation: "nav" };
      return { default: "other" };
    },
    { requestAnimationFrame: () => 1, cancelAnimationFrame() {} },
  );
  const render = (props) =>
    h.render(() =>
      mod.default({
        title: "Budget",
        action: jsx("buttons", {}),
        children: jsx("body", {}),
        ...props,
      }),
    );
  let tree = render({ layoutMode: "adaptive", keyboardAware: false });
  let nodes = flat(tree);
  nodes
    .find((n) => n.props?.onLayout && n.props?.className === "bg-white p-4")
    .props.onLayout({ nativeEvent: { layout: { height: 94 } } });
  nodes
    .find((n) => n.props?.onLayout && n.props?.children?.type === "nav")
    .props.onLayout({ nativeEvent: { layout: { height: 106 } } });
  nodes = flat(render({ layoutMode: "adaptive", keyboardAware: false }));
  assert.equal(nodes.find((n) => n.type === "sticky").props.offset.opened, 106);
  const viewport = nodes.find((n) => n.type === mod.FeatureScroll);
  assert.equal(viewport.props.bottomOffset, 106);
  assert.equal(viewport.props.keyboardAware, false);
  assert.ok(nodes.some((n) => n.props?.style?.paddingBottom === 0));
  const scroll = h.render(() => mod.FeatureScroll(viewport.props));
  const native = flat(scroll).find((n) => n.type === "native-scroll");
  assert.ok(native);
  assert.equal(native.props.bottomOffset, undefined);
  nodes = flat(render({}));
  assert.equal(nodes.find((n) => n.type === "sticky").props.offset.opened, 114);
  assert.equal(
    nodes.find((n) => n.type === mod.FeatureScroll).props.bottomOffset,
    100,
  );
});
test("insight waits for a budget and auth; query keeps account/month and cancellation signal", async () => {
  let auth = { user: { userId: "A" }, isLoading: false },
    options,
    requested;
  const api = load("hooks/useBudgetData.ts", (name) =>
    name.includes("AuthContex")
      ? { useAuth: () => auth }
      : name.includes("react-query")
        ? {
            useQuery: (value) => {
              options = value;
              return value;
            },
          }
        : {
            getBudgetInsight: (...args) => {
              requested = args;
            },
          },
  );
  api.useBudgetInsight("2026-11", false);
  assert.equal(options.enabled, false);
  api.useBudgetInsight("2026-11", true);
  assert.equal(options.enabled, true);
  const signal = {};
  await options.queryFn({ signal });
  assert.equal(requested[1], signal);
  assert.equal(
    JSON.stringify(options.queryKey),
    JSON.stringify(["budgets", "A", "2026-11", "insight"]),
  );
  auth = { user: { userId: "B" }, isLoading: true };
  api.useBudgetInsight("2026-12");
  assert.equal(options.enabled, false);
});
test("setup keeps draft across steps, blocks busy Previous, validates before save and exits only after save resolves", async () => {
  const h = hooks();
  let busy = false,
    backs = 0,
    dismisses = 0,
    saves = 0,
    finish;
  const budget = load("utils/budget.ts", () => ({}));
  const record = {
    month: "2026-11",
    budgetId: "B1",
    expectedIncome: 100,
    categories: [
      {
        categoryId: "food",
        categoryName: "Food",
        plannedAmount: 40,
        rolloverEnabled: false,
        alertThresholds: [80, 100],
      },
    ],
    preferences: { defaultAlertThresholds: [80, 100] },
  };
  const Form = load(
    "components/Budget/BudgetSetupScreen.tsx",
    (name) => {
      if (name === "react") return h.react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "react-native")
        return {
          View: "view",
          Text: "text",
          Keyboard: { dismiss: () => dismisses++ },
        };
      if (name === "expo-router")
        return {
          useRouter: () => ({ back: () => backs++ }),
          useNavigation: () => ({}),
        };
      if (name === "@react-navigation/native") return { usePreventRemove() {} };
      if (name.includes("AuthContex"))
        return { useAuth: () => ({ user: { userId: "A" } }) };
      if (name.endsWith("/budget")) return budget;
      if (name.endsWith("budgetService"))
        return {
          budgetDraft: (r) => ({
            income: r.expectedIncome,
            allocations: r.categories.map((c) => ({
              id: c.categoryId,
              name: c.categoryName,
              amount: c.plannedAmount,
              rollover: c.rolloverEnabled,
              thresholds: c.alertThresholds,
            })),
            thresholds: [80, 100],
          }),
        };
      if (name.endsWith("BudgetProvider"))
        return {
          useBudget: () => ({
            busy,
            save: async () => {
              saves++;
              await new Promise((resolve) => {
                finish = resolve;
              });
            },
          }),
        };
      if (name.endsWith("CatalogProvider"))
        return {
          useCatalogOptions: () => [{ id: "food", name: "Food" }],
          useCatalog: () => ({ lock() {} }),
        };
      if (name.includes("useExpensePreview"))
        return { useExpensePreview: () => ({ entries: [], loading: false }) };
      if (name.includes("useIncomePreview"))
        return { useIncomePreview: () => ({ entries: [], loading: false }) };
      if (name.includes("useAlertDialog"))
        return {
          useAlertDialog: () => ({
            showConfirm() {},
            showInfo() {},
            showError() {},
          }),
        };
      if (name.endsWith("budgetSuggestions"))
        return { fitBudgetAmounts: (x) => x };
      if (name.endsWith("FeatureControls")) return { FeatureField: "field" };
      if (name.endsWith("PlanningPresentation"))
        return {
          PlanningSteps: "steps",
          PlanningHeading: "heading",
          PlanningCheck: "check",
        };
      return {
        default: name.endsWith("BudgetButton") ? "button" : "component",
      };
    },
    {},
    "\nexport { BudgetSetupForm };",
  ).BudgetSetupForm;
  const render = () =>
    h.render(() => Form({ month: "2026-11", originalRecord: record }));
  const button = (tree, text) =>
    flat(tree.props.action).find((n) => n.props?.buttonText === text);
  let tree = render();
  assert.equal(tree.props.layoutMode, "adaptive");
  flat(tree)
    .find((n) => n.type === "field")
    .props.onChangeText("1.001");
  tree = render();
  button(tree, "Next").props.onPressFunc();
  tree = render();
  assert.equal(tree.props.scrollKey, 0);
  assert.equal(saves, 0);
  flat(tree)
    .find((n) => n.type === "field")
    .props.onChangeText("120");
  tree = render();
  button(tree, "Next").props.onPressFunc();
  tree = render();
  assert.equal(tree.props.scrollKey, 1);
  assert.equal(dismisses, 1);
  assert.equal(flat(tree).find((n) => n.type === "field").props.value, "40");
  flat(tree)
    .find((n) => n.type === "field")
    .props.onChangeText("121");
  tree = render();
  button(tree, "Next").props.onPressFunc();
  tree = render();
  assert.equal(tree.props.scrollKey, 1);
  assert.equal(saves, 0);
  flat(tree)
    .find((n) => n.type === "field")
    .props.onChangeText("40");
  busy = true;
  tree = render();
  assert.equal(button(tree, "Previous").props.disabledCondition1, true);
  assert.equal(
    flat(tree).find((n) => n.type === "field").props.editable,
    false,
  );
  busy = false;
  tree = render();
  button(tree, "Next").props.onPressFunc();
  tree = render();
  const save = button(tree, "Save budget").props.onPressFunc();
  assert.equal(saves, 1);
  assert.equal(backs, 0);
  await button(tree, "Save budget").props.onPressFunc();
  assert.equal(saves, 1);
  finish();
  await save;
  render();
  assert.equal(backs, 1);
});

test("category card preserves server values and routes actions using canonical identity/name", () => {
  const calls = [];
  const Card = load("components/Budget/BudgetCategoryCard.tsx", name => {
    if (name === "react") return { memo: component => component };
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (name === "react-native") return { View: "view", Text: "text" };
    if (name.endsWith("PlanningPresentation")) return { PlanningBadge: "badge", PlanningStats: "stats", PlanningCheck: "check" };
    if (name.endsWith("FeatureControls")) return { ProgressBar: "progress" };
    return { default: "control", BudgetCategoryArt: "art" };
  }).default;
  const row = { categoryId: "server-food", categoryName: "Food", effectiveBudget: 90, spent: 120,
    remaining: -30, rolloverAmount: -10, percentageUsed: 133.33, status: "over", rolloverEnabled: true };
  const nodes = flat(Card({ row, money: value => String(value), disabled: true,
    onEdit: (...args) => calls.push(args), onSpending: name => calls.push(name), onRollover: value => calls.push(value) }));
  const edit = nodes.find(n => n.props.buttonText === "Edit");
  assert.equal(edit.props.disabledCondition1, true);
  edit.props.onPressFunc();
  nodes.find(n => n.props.buttonText === "Move money").props.onPressFunc();
  nodes.find(n => n.props.buttonText === "View spending").props.onPressFunc();
  const toggle = nodes.find(n => n.props.accessibilityRole === "switch");
  assert.equal(toggle.props.disabled, true);
  toggle.props.onPress();
  assert.equal(JSON.stringify(calls.slice(0, 3)), JSON.stringify([["category", "server-food"], ["move", "server-food"], "Food"]));
  assert.equal(calls[3], row);
  assert.equal(nodes.find(n => n.type === "stats").props.metrics[1].value, "-30");
  assert.equal(nodes.find(n => n.type === "progress").props.percent, 133.33);
});
