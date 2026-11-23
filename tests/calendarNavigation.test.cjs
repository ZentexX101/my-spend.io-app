const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
function load(file, requireMock = () => ({})) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require: requireMock, Date });
  return exports;
}
const dates = load("utils/date.ts");
const navigation = load("utils/calendarNavigation.ts", () => dates);
test("boundary months and years stay reachable when only part of a period is allowed", () => {
  const min = "2024-02-29", max = "2025-03-02";
  assert(navigation.calendarMonthAllowed(2024, 1, min, max));
  assert(navigation.calendarMonthAllowed(2025, 2, min, max));
  assert(!navigation.calendarMonthAllowed(2024, 0, min, max));
  assert(!navigation.calendarMonthAllowed(2025, 3, min, max));
  assert(navigation.calendarYearAllowed(2024, min, max));
  assert(navigation.calendarYearAllowed(2025, min, max));
  assert(!navigation.calendarYearAllowed(2023, min, max));
  assert(!navigation.calendarYearAllowed(2026, min, max));
});
test("boundary year navigation clamps only visible month and handles single-day/future-unbounded callers", () => {
  const min = "2024-02-29", max = "2025-03-02";
  assert.equal(dates.toDateOnly(navigation.calendarMonthInYear(2024, 0, min, max)), "2024-02-01");
  assert.equal(dates.toDateOnly(navigation.calendarMonthInYear(2025, 11, min, max)), "2025-03-01");
  assert(navigation.calendarMonthAllowed(2024, 1, "2024-02-29", "2024-02-29"));
  assert(!navigation.calendarMonthAllowed(2024, 2, "2024-02-29", "2024-02-29"));
  assert(navigation.calendarYearAllowed(2040, "0000-01-01", "9999-12-31"));
  assert(!navigation.calendarYearAllowed(-1, "0000-01-01", "9999-12-31"));
  assert(!navigation.calendarYearAllowed(10000, "0000-01-01", "9999-12-31"));
});

test("year/month grid ignores disabled choices and navigates without committing a date", () => {
  let visible = dates.createLocalDate(2024, 11, 1), view = "years", cursor = 0;
  const states = [];
  const jsx = (type, props) => ({ type, props });
  const component = load("components/ui/CalendarMonthNavigator.tsx", (name) => {
    if (name === "react") return {
      useEffect() {},
      useState(initial) {
        const i = cursor++; if (!(i in states)) states[i] = initial;
        return [states[i], (v) => { states[i] = typeof v === "function" ? v(states[i]) : v; }];
      },
    };
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "Fragment" };
    if (name === "react-native") return { Pressable: "Pressable", Text: "Text", View: "View", ScrollView: "ScrollView" };
    if (name.endsWith("/calendarNavigation")) return navigation;
    if (name.endsWith("/date")) return dates;
    return { default: name };
  }).default;
  const render = () => { cursor = 0; return component({ month: visible, view, minimum: "2024-02-29", maximum: "2025-03-02", onNavigate: (m) => { visible = m; }, onViewChange: (v) => { view = v; } }); };
  function find(node, label) {
    if (!node || typeof node !== "object") return;
    if (node.props?.accessibilityLabel === label) return node;
    for (const child of [node.props?.children].flat(Infinity)) { const result = find(child, label); if (result) return result; }
  }
  let tree = render();
  assert.equal(find(tree, "Year 2023").props.disabled, true);
  find(tree, "Year 2023").props.onPress();
  assert.equal(visible.getFullYear(), 2024);
  find(tree, "Year 2025").props.onPress();
  assert.equal(view, "months");
  assert.equal(dates.toDateOnly(visible), "2025-03-01");
  tree = render();
  assert.equal(find(tree, "April 2025").props.disabled, true);
  find(tree, "February 2025").props.onPress();
  assert.equal(view, "dates");
  assert.equal(dates.toDateOnly(visible), "2025-02-01");
});

// Exercise actual picker state: month/year browsing must never rewrite the draft.
function pickerHarness(props) {
  const states = []; let cursor = 0;
  const jsx = (type, props) => ({ type, props });
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
      return [states[index], (value) => { states[index] = typeof value === "function" ? value(states[index]) : value; }];
    },
    useRef: (current) => ({ current }), useCallback: (fn) => fn, useEffect() {},
  };
  const component = load("components/ui/CalendarDatePicker.tsx", (name) => {
    if (name === "react") return react;
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "Fragment" };
    if (name === "react-native") return { View: "View", Text: "Text", ScrollView: "ScrollView", Pressable: "Pressable", StyleSheet: { absoluteFillObject: {} } };
    if (name === "react-native-reanimated") {
      const chain = { duration() { return this; }, easing() { return this; }, reduceMotion() { return this; } };
      return { default: { View: "Animated.View" }, FadeIn: chain, LinearTransition: chain, ReduceMotion: { System: "system" }, Easing: { quad: 0, out: () => 0, inOut: () => 0 } };
    }
    if (name.endsWith("/date")) return dates;
    if (name.endsWith("/overviewRange")) return load("utils/overviewRange.ts");
    return { default: name };
  }).default;
  const render = () => { cursor = 0; return component({ anchor: { x: 0, y: 0, width: 340, height: 44 }, viewportHeight: 800, onClose() {}, ...props }); };
  function find(node, predicate) {
    if (!node || typeof node !== "object") return;
    if (predicate(node)) return node;
    const children = node.props?.children;
    for (const child of Array.isArray(children) ? children.flat(Infinity) : [children]) {
      const result = find(child, predicate); if (result) return result;
    }
  }
  return { render, find };
}

test("single date still ignores out-of-bounds days and commits only on Apply", () => {
  let applied;
  const h = pickerHarness({ value: "2024-02-29", minimumDate: dates.createLocalDate(2024, 1, 20), maximumDate: dates.createLocalDate(2024, 2, 2), onApply: (v) => { applied = v; } });
  let tree = h.render();
  h.find(tree, (n) => String(n.type).endsWith("/FlashCalendarGrid")).props.onLayout({ nativeEvent: { layout: { height: 220 } } });
  tree = h.render();
  const grid = h.find(tree, (n) => String(n.type).endsWith("/FlashCalendarGrid"));
  grid.props.onSelect("2024-03-03");
  tree = h.render();
  assert.equal(h.find(tree, (n) => String(n.type).endsWith("/FlashCalendarGrid")).props.selectedDate, "2024-02-29");
  grid.props.onSelect("2024-03-02");
  assert.equal(applied, undefined);
  tree = h.render();
  h.find(tree, (n) => typeof n.type === "function" && n.type.name === "CalendarFooter").props.onApply();
  assert.equal(applied, "2024-03-02");
});

test("range sorting, third-tap restart, start-only Apply and overview clear retain their contracts", () => {
  let applied;
  const h = pickerHarness({ mode: "range", value: { startDate: "", endDate: "" }, maximumDate: null, viewportWidth: 360, bottomClearance: 0, onApply: (v) => { applied = JSON.parse(JSON.stringify(v)); } });
  let tree = h.render();
  const findGrid = (t) => h.find(t, (n) => String(n.type).endsWith("/FlashCalendarGrid"));
  findGrid(tree).props.onLayout({ nativeEvent: { layout: { height: 220 } } });
  for (const value of ["2040-03-20", "2040-03-10"]) { tree = h.render(); findGrid(tree).props.onSelect(value); }
  tree = h.render();
  assert.equal(findGrid(tree).props.startDate, "2040-03-10");
  assert.equal(findGrid(tree).props.endDate, "2040-03-20");
  findGrid(tree).props.onSelect("2040-03-15");
  tree = h.render();
  assert.equal(findGrid(tree).props.endDate, "");
  h.find(tree, (n) => typeof n.type === "function" && n.type.name === "CalendarFooter").props.onApply();
  assert.deepEqual(applied, { startDate: "2040-03-15", endDate: "" });
  const overview = pickerHarness({ mode: "range", overviewInteraction: true, value: { startDate: "2020-01-01", endDate: "2020-01-02" }, viewportWidth: 360, bottomClearance: 0, onApply: (v) => { applied = JSON.parse(JSON.stringify(v)); } });
  tree = overview.render();
  overview.find(tree, (n) => String(n.type).endsWith("/FlashCalendarGrid")).props.onLayout({ nativeEvent: { layout: { height: 220 } } });
  tree = overview.render();
  overview.find(tree, (n) => typeof n.type === "function" && n.type.name === "CalendarFooter").props.onClear();
  assert.deepEqual(applied, { startDate: "", endDate: "" });
});
for (const mode of ["single", "range"]) {
  test(`${mode}: navigate month/year and return without changing saved selection on Apply`, () => {
    let applied;
    const value = mode === "single" ? "2020-02-29" : { startDate: "2020-02-29", endDate: "2020-03-05" };
    const h = pickerHarness({ mode, value, viewportWidth: 360, bottomClearance: 0, onApply: (v) => { applied = JSON.parse(JSON.stringify(v)); } });
    let tree = h.render();
    h.find(tree, (n) => String(n.type).endsWith("/FlashCalendarGrid")).props.onLayout({ nativeEvent: { layout: { height: 220 } } });
    tree = h.render();
    const navigator = h.find(tree, (n) => String(n.type).endsWith("/CalendarMonthNavigator"));
    navigator.props.onViewChange("years");
    navigator.props.onNavigate(dates.createLocalDate(2024, 6, 1));
    tree = h.render();
    assert.equal(applied, undefined);
    assert.equal(h.find(tree, (n) => String(n.type).endsWith("/FlashCalendarGrid")), undefined);
    h.find(tree, (n) => n.props?.accessibilityLabel === "Back to dates").props.onPress();
    tree = h.render();
    const grid = h.find(tree, (n) => String(n.type).endsWith("/FlashCalendarGrid"));
    assert.equal(grid.props.monthId, "2024-07-01");
    assert.equal(mode === "single" ? grid.props.selectedDate : grid.props.startDate, "2020-02-29");
    h.find(tree, (n) => typeof n.type === "function" && n.type.name === "CalendarFooter").props.onApply();
    assert.deepEqual(applied, value);
  });
}
