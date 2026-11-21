/* global __dirname */
// Exercise actual component readiness with mocked hooks/layout events, not native paint.
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function mount(file, component, observed = {}) {
  const slots = [];
  let cursor = 0;
  let effects = [];
  let changed = false;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], (value) => {
        const next = typeof value === "function" ? value(slots[index]) : value;
        if (!Object.is(next, slots[index])) changed = true;
        slots[index] = next;
      }];
    },
    useRef(value) {
      const [ref] = react.useState(() => ({ current: value }));
      return ref;
    },
    useLayoutEffect: (effect) => effects.push(effect),
    useEffect: () => {},
    useMemo: (build) => build(),
    useCallback: (callback) => callback,
  };
  const jsx = (type, props, key) => ({ type, props, key: key ?? null });
  const animation = {
    useSharedValue: (value) => ({ value }),
    useReducedMotion: () => false,
    useAnimatedStyle: (build) => build(),
    createAnimatedComponent: (value) => value,
  };
  const source = fs.readFileSync(path.join(__dirname, "..", "components", "Reports", file), "utf8");
  const output = ts.transpileModule(`${source}\nexport { ${component} as Subject };`, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exported = {};
  vm.runInNewContext(output, {
    exports: exported,
    Intl,
    require(name) {
      if (name === "react") return react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "react-native") return { View: "View", Text: "Text", ScrollView: "ScrollView", useWindowDimensions: () => ({ fontScale: 1 }) };
      if (name === "react-native-reanimated") return { ...animation, default: animation };
      if (name.endsWith("/useChartScrollCue")) return { default: (viewport, content) => ({ metrics: { value: { viewport, content, offset: content - viewport } }, overflows: content > viewport + 1, observeScroll: () => {} }) };
      if (name.endsWith("/income")) return { formatIncomeAmount: String };
      if (name.endsWith("/useReportMoney")) return { useReportMoney: () => String };
      if (name.endsWith("/reports")) return { REPORT_COLORS: { incomeLine: "green", transparent: "transparent", white: "white", text: "gray" } };
      if (name.endsWith("/useScreenRefresh")) return { default: () => ({ control: null, feedback: null }) };
      if (name === "expo-router") return { useFocusEffect: () => {} };
      if (name.endsWith("/useExpensePreview")) return { useExpensePreview: () => ({ entries: [] }) };
      if (name.endsWith("/useIncomePreview")) return { useIncomePreview: () => ({ entries: [] }) };
      if (name.endsWith("/date")) return { toDateOnly: () => "2026-11-17" };
      if (name.endsWith("/expenseReports")) return {
        EXPENSE_REPORT_COLORS: { slices: [] },
        buildExpenseReportSummary: () => ({ income: 0, expense: 0, daily: 0, monthly: 0 }),
        buildExpenseReportGroups: (...args) => { observed.groupCalls?.push(args); return []; },
        buildExpenseComparison: () => ({ points: [], hasData: false }),
      };
      return { default: name, LineChart: "LineChart" };
    },
  });
  return (props) => {
    let tree;
    for (let pass = 0; pass < 10; pass++) {
      cursor = 0;
      effects = [];
      changed = false;
      tree = exported.Subject(props);
      effects.forEach((effect) => effect());
      if (!changed) return tree;
    }
    throw new Error("Readiness never settled");
  };
}

function find(tree, predicate) {
  if (!tree || typeof tree !== "object") return undefined;
  if (Array.isArray(tree)) return tree.map((node) => find(node, predicate)).find(Boolean);
  if (predicate(tree)) return tree;
  return find(tree.props?.children, predicate);
}
const skeleton = (tree) => find(tree, (node) => String(node.type).endsWith("/ExpenseChartSkeleton"));
const donut = (tree) => find(tree, (node) => String(node.type).endsWith("/ReportCategoryDonut"));

test("Expense See-all modals mount only when opened; inline content and chart skeleton stay available", () => {
  for (const [file,component,count] of [["ExpenseReportRankings.tsx","ExpenseReportRankings",4],["ExpenseCategoryReport.tsx","CategoryBody",6]]) {
    const render = mount(file,component);
    const props = {kind:"category",rows:Array.from({length:count},(_,index)=>({id:String(index),name:`Category ${index}`,amount:1,percent:10,color:"green"})),range:"7",active:true,preparing:false,onRangeChange:()=>{}};
    const modal = tree=>find(tree,node=>String(node.type).endsWith("/ReportListModal"));
    let tree = render(props);
    assert.equal(modal(tree),undefined);
    if(component === "CategoryBody") assert.ok(skeleton(tree));
    find(tree,node=>node.props?.accessibilityLabel?.toLowerCase().startsWith("see all")).props.onPress();
    tree = render(props);
    assert.equal(modal(tree).props.visible,true);
    assert.equal(modal(tree).props.children.length,count);
    assert.equal(modal(render({...props,active:false})),undefined);
    modal(tree).props.onClose();
    assert.equal(modal(render(props)),undefined);
  }
});

test("Expense shell enables navigation and non-chart content before any canvas callback", () => {
  const render = mount("ExpenseReportPage.tsx", "ExpenseReportPage");
  const tree = render({ active: true });
  assert.equal(find(tree, (node) => String(node.type).endsWith("/ReportSkeleton")), undefined);
  const scroll = find(tree, (node) => node.type === "ScrollView");
  assert.notEqual(scroll.props.scrollEnabled, false);
  assert.notEqual(scroll.props.style?.opacity, 0);
  // Region children are callbacks now: the shell does not wait for them to mount.
  const rankingRegion = find(tree, node => node.props?.path === "/meta-for-expense/top-categories");
  const ranking = rankingRegion.props.children([]);
  assert.equal(ranking.props.active, true);
  const categoryRegion = find(tree, node => node.props?.path === "/meta-for-expense/category-chart");
  const category = categoryRegion.props.children([]);
  assert.equal(category.props.preparing, undefined);
  assert.equal(category.props.onReady, undefined);
  assert.equal(find(tree, node => node.props?.path === "/meta-for-expense/summary").props.active, true);
});

test("server-backed Expense regions keep category, ranking and trend filters independent", () => {
  const render = mount("ExpenseReportPage.tsx", "ExpenseReportPage");
  let tree = render({active:true});
  const region = (path) => find(tree,node=>node.props?.path === `/meta-for-expense/${path}`);
  assert.equal(region("category-chart").props.params.days,"lifetime");
  region("top-categories").props.filter.onChange("15");
  tree = render({active:true});
  assert.equal(region("top-categories").props.params.days,"15");
  assert.equal(region("category-chart").props.params.days,"lifetime");
  assert.equal(region("top-events").props.params.days,"7");
  assert.equal(region("expense-trend").props.params.range,"7");
  assert.equal(region("category-chart").props.children([]).props.range,"lifetime");
});

test("donut reveals without a comparison callback and stays revealed on tab departure", () => {
  const render = mount("ExpenseCategoryReport.tsx", "CategoryBody");
  const props = { rows: [], active: true, preparing: false };
  let tree = render(props);
  assert.ok(skeleton(tree));
  tree.props.onLayout({ nativeEvent: { layout: { width: 300 } } });
  tree = render(props);
  assert.equal(donut(tree).props.preparing, true);
  donut(tree).props.onReady();
  tree = render(props);
  assert.equal(skeleton(tree), undefined);
  assert.equal(donut(tree).props.preparing, false);
  assert.equal(skeleton(render({ ...props, active: false })), undefined);
});

test("prewarmed donut remains covered until selected; new keyed mount starts covered", () => {
  const render = mount("ExpenseCategoryReport.tsx", "CategoryBody");
  const props = { rows: [], active: false, preparing: false };
  let tree = render(props);
  tree.props.onLayout({ nativeEvent: { layout: { width: 300 } } });
  tree = render(props);
  donut(tree).props.onReady();
  assert.ok(skeleton(render(props)));
  assert.equal(skeleton(render({ ...props, active: true })), undefined);
  assert.ok(skeleton(mount("ExpenseCategoryReport.tsx", "CategoryBody")({ ...props, active: true })));
});

test("line chart independently reveals with empty or populated data", () => {
  for (const hasData of [false, true]) {
    const render = mount("ExpenseComparisonChart.tsx", "ComparisonCanvas");
    const props = { points: [], hasData, active: true, width: 300, fontScale: 1, monthly: false, fitToWidth: true, preparing: false };
    let tree = render(props);
    assert.ok(skeleton(tree));
    find(tree, (node) => Boolean(node.props?.onLayout)).props.onLayout();
    tree = render(props);
    assert.equal(skeleton(tree), undefined);
    assert.equal(skeleton(render({ ...props, active: false })), undefined);
  }
});

test("inactive comparison remains covered after layout until selected", () => {
  const render = mount("ExpenseComparisonChart.tsx", "ComparisonCanvas");
  const props = { points: [], hasData: true, active: false, width: 300, fontScale: 1, monthly: false, fitToWidth: true, preparing: false };
  const tree = render(props);
  find(tree, (node) => Boolean(node.props?.onLayout)).props.onLayout();
  assert.ok(skeleton(render(props)));
  assert.equal(skeleton(render({ ...props, active: true })), undefined);
});

test("Income and Expense cue follows readiness, data, fit-to-width and existing scroll ownership", () => {
  for (const [file, component] of [["IncomeReportChart.tsx", "ChartCanvas"], ["ExpenseComparisonChart.tsx", "ComparisonCanvas"]]) {
    const income = component === "ChartCanvas";
    const point = { dateLabel: "Nov 21, 2026", value: 1, breakdown: [] };
    const props = { points: Array.from({length:15}, () => income ? point : {label:point.dateLabel,current:point}), hasData:true, active:true, width:300, fontScale:1, monthly:false, fitToWidth:false, entryReady:true, preparing:false };
    const render = mount(file, component);
    const cue = tree => find(tree, node => String(node.type).endsWith("/ReportChartScrollCue"));
    let tree = render(props);
    if (!income) {
      assert.equal(cue(tree).props.ready, false);
      find(tree,node=>Boolean(node.props?.onLayout)).props.onLayout();
      tree = render(props);
    }
    assert.equal(cue(tree).props.ready, true);
    assert.equal(cue(tree).props.scrollable, true);
    const chart = find(tree,node=>node.type === "LineChart");
    assert.equal(chart.props.scrollToEnd,true);
    assert.equal(chart.props.scrollAnimation,false);
    assert.equal(chart.props.nestedScrollEnabled,true);
    assert.equal(cue(render({...props,fitToWidth:true})).props.scrollable,false);
    assert.equal(cue(render({...props,hasData:false})).props.ready,false);
    assert.equal(cue(render({...props,active:false})).props.ready,false);
    assert.equal(cue(render({...props,entryReady:false,preparing:true})).props.ready,false);
  }
});
