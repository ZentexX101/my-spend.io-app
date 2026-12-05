// Render real section logic with mocked native views; no network/device claims.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function harness(file) {
  const cells = [];
  let cursor = 0;
  const state = {
    query: {
      data: undefined,
      isFetching: true,
      isError: false,
      refetch: () => state.retries++,
    },
    retries: 0,
  };
  const jsx = (type, props, key) => ({ type, props: props || {}, key });
  const reanimated = {
    default: { View: "animated" },
    FadeIn: { duration: () => ({ reduceMotion: () => "fade" }) },
    ReduceMotion: { System: "system" },
    useReducedMotion: () => false,
    useAnimatedStyle: (fn) => fn(),
    withTiming: (value) => value,
  };
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText,
    {
      exports,
      require(name) {
        if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
        if (name === "react")
          return {
            useEffect: () => {},
            useCallback: (fn) => fn,
            useState(initial) {
              const index = cursor++;
              if (!(index in cells))
                cells[index] =
                  typeof initial === "function" ? initial() : initial;
              return [
                cells[index],
                (next) => {
                  cells[index] =
                    typeof next === "function" ? next(cells[index]) : next;
                },
              ];
            },
            useRef(initial) {
              const index = cursor++;
              if (!(index in cells)) cells[index] = { current: initial };
              return cells[index];
            },
          };
        if (name === "react-native")
          return {
            View: "view",
            Text: "text",
            ScrollView: "scroll",
            RefreshControl: "refresh",
            Platform: {
              get OS() {
                return state.platform || "android";
              },
            },
            useWindowDimensions: () => ({ width: 390 }),
          };
        if (name === "react-native-reanimated") return reanimated;
        if (name === "expo-image") return { Image: "image" };
        if (name === "@tanstack/react-query")
          return { useQuery: () => state.query, useQueryClient: () => ({}) };
        if (name.includes("useHomeStats")) return { useHomeStats: () => ({}) };
        if (name.includes("useAlertDialog"))
          return { useAlertDialog: () => ({}) };
        if (name.includes("AuthContexProvider")) return { useAuth: () => ({}) };
        if (name.includes("usePullToRefresh"))
          return { default: () => ({ refreshing: false, onRefresh() {} }) };
        if (name === "react-native-safe-area-context")
          return {
            useSafeAreaInsets: () => ({
              top: 28,
              left: 0,
              right: 0,
              bottom: 20,
            }),
          };
        if (name.includes("useLatestAlarm"))
          return { useLatestAlarm: () => state.query };
        if (name.includes("useAppActive")) return { useAppActive: () => true };
        if (name === "@react-navigation/native")
          return { useIsFocused: () => true };
        if (name === "expo-router")
          return { useRouter: () => ({}), useFocusEffect: () => {} };
        return { default: name };
      },
    },
  );
  return {
    state,
    render(props) {
      cursor = 0;
      return Object.values(exports)[0](props);
    },
  };
}
function find(tree, predicate) {
  if (!tree || typeof tree !== "object") return undefined;
  if (Array.isArray(tree)) {
    for (const child of tree) {
      const result = find(child, predicate);
      if (result) return result;
    }
  } else {
    if (predicate(tree)) return tree;
    return find(tree.props?.children, predicate);
  }
}
const type = (name) => (node) =>
  typeof node.type === "string" && node.type.includes(name);

test("upcoming known-empty remains hidden while refetching; failure is retryable and account-unknown loads", () => {
  const h = harness("components/Home/HomeUpcomingAlert.tsx");
  h.state.query.data = null;
  assert.equal(h.render(), null);
  h.state.query.isFetching = false;
  h.state.query.isError = true;
  const fallback = find(h.render(), type("HomeSectionRetry"));
  fallback.props.onRetry();
  assert.equal(h.state.retries, 1);
  h.state.query = { data: undefined, isFetching: true, isError: false };
  assert.ok(find(h.render(), type("LoadingPulse")));
});

test("upcoming terminal error with cached data does not pretend success or run an infinite skeleton", () => {
  const h = harness("components/Home/HomeUpcomingAlert.tsx");
  Object.assign(h.state.query, {
    data: { title: "Cached" },
    isFetching: false,
    isError: true,
  });
  assert.ok(find(h.render(), type("HomeSectionRetry")));
  assert.equal(find(h.render(), type("LoadingPulse")), undefined);
  assert.equal(h.state.query.data.title, "Cached");
});

test("subscriptions prioritize refresh skeleton, then error artwork, and hide successful empty", () => {
  const h = harness("components/Home/HomeSubscriptionTracking.tsx");
  const props = {
    subscriptions: [],
    loading: true,
    error: Error("offline"),
    retry: () => {},
  };
  assert.ok(find(h.render(props), type("LoadingPulse")));
  props.loading = false;
  assert.ok(find(h.render(props), type("HomeSectionRetry")));
  props.error = null;
  assert.equal(h.render(props), null);
});

test("banner skeleton spans fast API plus slow image; natural ratio changes before actual display", () => {
  const h = harness("components/Home/HomePromoBanner.tsx");
  assert.ok(find(h.render(), type("LoadingPulse")));
  Object.assign(h.state.query, {
    data: [{ id: "a", url: "https://example.invalid/a" }],
    isFetching: false,
  });
  let tree = h.render();
  const image = find(tree, type("image"));
  assert.ok(find(tree, type("LoadingPulse")));
  image.props.onLoad({ source: { width: 700, height: 350 } });
  tree = h.render();
  assert.equal(tree.props.style.height, 175);
  assert.ok(find(tree, type("LoadingPulse")));
  image.props.onDisplay();
  assert.equal(find(h.render(), type("LoadingPulse")), undefined);
  h.state.query.isFetching = true;
  assert.ok(find(h.render(), type("LoadingPulse")));
  h.state.query.isFetching = false;
  assert.equal(find(h.render(), type("LoadingPulse")), undefined);
});

test("image retry remounts locally; stale error/display cannot settle the newer attempt", () => {
  const h = harness("components/Home/HomePromoBanner.tsx");
  Object.assign(h.state.query, {
    data: [{ id: "a", url: "https://example.invalid/a" }],
    isFetching: false,
  });
  const old = find(h.render(), type("image"));
  old.props.onError();
  find(h.render(), type("HomeSectionRetry")).props.onRetry();
  old.props.onDisplay();
  old.props.onError();
  const tree = h.render(),
    fresh = find(tree, type("image"));
  assert.notEqual(old.key, fresh.key);
  assert.ok(find(tree, type("LoadingPulse")));
  fresh.props.onDisplay();
  assert.equal(find(h.render(), type("LoadingPulse")), undefined);
  assert.equal(h.state.retries, 0);
});

test("API failure with cached slide retries API; successful empty hides promo", () => {
  const h = harness("components/Home/HomePromoBanner.tsx");
  Object.assign(h.state.query, {
    data: [{ id: "a", url: "https://example.invalid/a" }],
    isFetching: false,
    isError: true,
  });
  find(h.render(), type("HomeSectionRetry")).props.onRetry();
  assert.equal(h.state.retries, 1);
  Object.assign(h.state.query, { data: [], isError: false });
  assert.equal(h.render(), null);
});

test("Home preserves one inset owner, white lower/bottom surface, and native refresh on both platforms", () => {
  const route = harness("app/(tabs)/home/index.tsx").render();
  assert.equal(route.props.style.paddingTop, 28);
  assert.ok(route.props.className.includes("bg-homeHeader"));
  for (const platform of ["android", "ios"]) {
    const h = harness("components/Home/HomeDashboard.tsx");
    h.state.platform = platform;
    const tree = h.render(),
      scroll = find(tree, type("scroll"));
    assert.ok(tree.props.className.includes("bg-homeHeader"));
    assert.equal(scroll.props.contentInsetAdjustmentBehavior, "never");
    assert.equal(scroll.props.automaticallyAdjustContentInsets, false);
    assert.equal(
      scroll.props.overScrollMode,
      platform === "android" ? "never" : undefined,
    );
    assert.equal(scroll.props.alwaysBounceVertical, true);
    assert.equal(scroll.props.refreshControl.type, "refresh");
    assert.equal(scroll.props.refreshControl.props.refreshing, false);
    assert.equal(scroll.props.contentContainerStyle.paddingBottom, undefined);
    const lower = find(
      tree,
      (node) => node.props.className === "grow bg-white",
    );
    assert.equal(lower.props.style.paddingBottom, 108);
    assert.ok(
      find(lower, (node) => node.props.className === "-mt-9 px-[20px]"),
    );
    // No programmatic recovery/offset is attached to data or scroll events.
    assert.equal(scroll.props.contentOffset, undefined);
    assert.equal(scroll.props.onScroll, undefined);
  }
});
