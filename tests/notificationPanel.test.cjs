// Exercise real inbox query options and bell event/lifecycle logic without native UI or live writes.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { QueryClient, QueryObserver } = require("@tanstack/query-core");
function load(file, requireModule) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    { exports, require: requireModule },
  );
  return exports;
}
function runtime() {
  let cursor = 0;
  const slots = [],
    pending = [];
  return {
    react: {
      useCallback(callback, deps) {
        const i = cursor++, old = slots[i];
        if (!old || deps.some((value, index) => value !== old.deps[index]))
          slots[i] = { deps, callback };
        return slots[i].callback;
      },
      useRef(value) {
        const i = cursor++;
        return (slots[i] ??= { current: value });
      },
      useState(value) {
        const i = cursor++;
        slots[i] ??= { value: typeof value === "function" ? value() : value };
        return [
          slots[i].value,
          (next) => {
            slots[i].value =
              typeof next === "function" ? next(slots[i].value) : next;
          },
        ];
      },
      useEffect(effect, deps) {
        const i = cursor++,
          old = slots[i];
        if (!old || deps.some((v, j) => v !== old.deps[j]))
          pending.push(() => {
            old?.cleanup?.();
            slots[i] = { deps, cleanup: effect() };
          });
      },
    },
    render(fn) {
      cursor = 0;
      const value = fn();
      pending.splice(0).forEach((fn) => fn());
      return value;
    },
    unmount() {
      slots.forEach((slot) => slot?.cleanup?.());
    },
  };
}
const frame = load(
  "utils/notificationPanel.ts",
  () => ({}),
).notificationPanelFrame;
test("panel frame stays below trigger when possible and within portrait/landscape safe areas", () => {
  for (const screen of [
    { width: 320, height: 640 },
    { width: 844, height: 390 },
  ]) {
    const insets = { top: 24, left: 16, right: 16, bottom: 24 };
    for (const y of [40, screen.height - 80]) {
      const box = frame({ x: 260, y, width: 44, height: 44 }, screen, insets);
      assert.ok(box.left >= insets.left);
      assert.ok(box.left + box.width <= screen.width - insets.right);
      assert.ok(box.top >= insets.top && box.maxHeight > 0);
      assert.ok(box.top + box.maxHeight <= screen.height - insets.bottom);
      if (y === 40) assert.equal(box.top, 96);
    }
  }
});
const message = {
  notificationId: "N1",
  userId: "A",
  title: "Reminder",
  message: "Due",
  channels: ["notification"],
  isRead: false,
};
const flush = () => new Promise((resolve) => setImmediate(resolve));
test("closed headers observe root count without reads; open feed shares cache and never adds a poll/count owner", async () => {
  const r = runtime(),
    client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
  const observers = [],
    stops = [],
    options = [];
  let cursor = 0,
    reads = 0,
    countReads = 0,
    account = "A",
    focused = true,
    active = true;
  client.setQueryData(["inbox", "A", "count"], { unreadCount: 7 });
  const hook = load("hooks/useInbox.ts", (name) => {
    if (name === "react") return r.react;
    if (name === "@tanstack/react-query")
      return {
        useQueryClient: () => client,
        useMutation: () => ({ mutateAsync: async () => {} }),
        useQuery: (option) => {
          const i = cursor++;
          options[i] = option;
          if (!observers[i]) {
            observers[i] = new QueryObserver(client, option);
            stops[i] = observers[i].subscribe(() => {});
          } else observers[i].setOptions(option);
          return observers[i].getCurrentResult();
        },
      };
    if (name === "@react-navigation/native")
      return { useIsFocused: () => focused };
    if (name.endsWith("AuthContexProvider"))
      return {
        useAuth: () => ({
          user: account ? { userId: account } : null,
          isLoading: false,
        }),
      };
    if (name.endsWith("useAppActive")) return { useAppActive: () => active };
    if (name.endsWith("useAlertDialog"))
      return { useAlertDialog: () => ({ showError() {} }) };
    if (name.endsWith("notificationService"))
      return {
        getInbox: async (owner) => {
          reads++;
          return {
            notifications: [{ ...message, userId: owner }],
            unreadCount: 7,
          };
        },
        getInboxCount: async () => {
          countReads++;
          return { unreadCount: 7 };
        },
      };
    return {};
  }).useInbox;
  const render = (option) => {
    cursor = 0;
    return r.render(() => hook(option));
  };
  try {
    assert.equal(
      render({ enabled: false, poll: false, countEnabled: false }).unread,
      7,
    );
    await flush();
    assert.equal(reads, 0);
    assert.equal(countReads, 0);
    render({ enabled: true, poll: false, countEnabled: false });
    await flush();
    assert.equal(reads, 1);
    assert.equal(countReads, 0);
    assert.equal(options[0].refetchInterval, false);
    render({ enabled: false, poll: false, countEnabled: false });
    render({ enabled: true, poll: false, countEnabled: false });
    await flush();
    assert.equal(reads, 1);
    render({ enabled: false, poll: false, countEnabled: false });
    await client.invalidateQueries({ queryKey: ["inbox", "A"] });
    await flush();
    assert.equal(reads, 1);
    assert.equal(countReads, 0);
    render({ enabled: true, poll: false, countEnabled: false });
    await flush();
    assert.equal(reads, 2);
    focused = false;
    render({ enabled: true, poll: false, countEnabled: false });
    assert.equal(options[0].enabled, false);
    focused = true;
    active = false;
    assert.equal(render({ enabled: true }).available, false);
    active = true;
    account = "B";
    assert.equal(
      render({ enabled: false, countEnabled: false }).unread,
      undefined,
    );
    account = null;
    render({ enabled: true });
    assert.equal(options[0].enabled, false);
    assert.equal(options[1].enabled, false);
    account = "A";
    render();
    assert.equal(options[0].refetchInterval, 60000);
    assert.equal(options[1].enabled, true);
  } finally {
    stops.forEach((stop) => stop());
    observers.forEach((observer) => observer.destroy());
    client.clear();
  }
});

test("failed mark-all reports the error, releases the lock and retains unread records until confirmed refresh", async () => {
  const r = runtime(),
    errors = [],
    invalidations = [];
  let attempts = 0;
  const hook = load("hooks/useInbox.ts", (name) => {
    if (name === "react") return r.react;
    if (name === "@tanstack/react-query")
      return {
        useQuery: (option) => ({
          data:
            option.queryKey[2] === "recent"
              ? { notifications: [message], unreadCount: 7 }
              : { unreadCount: 7 },
        }),
        useQueryClient: () => ({
          invalidateQueries: async (option) =>
            invalidations.push(option.queryKey),
        }),
        useMutation: () => ({
          mutateAsync: async () => {
            attempts++;
            throw Error("Offline");
          },
        }),
      };
    if (name === "@react-navigation/native")
      return { useIsFocused: () => true };
    if (name.endsWith("AuthContexProvider"))
      return { useAuth: () => ({ user: { userId: "A" }, isLoading: false }) };
    if (name.endsWith("useAppActive")) return { useAppActive: () => true };
    if (name.endsWith("useAlertDialog"))
      return {
        useAlertDialog: () => ({ showError: (value) => errors.push(value) }),
      };
    if (name.endsWith("errrorHandler"))
      return { getErrorMessage: (error) => error.message };
    return {};
  }).useInbox;
  const render = () =>
    r.render(() => hook({ enabled: true, poll: false, countEnabled: false }));
  await render().mark();
  const result = render();
  assert.equal(result.busy, false);
  assert.equal(result.unread, 7);
  assert.equal(result.messages[0].isRead, false);
  assert.deepEqual(errors, ["Offline"]);
  assert.equal(invalidations.length, 1);
  await result.mark();
  assert.equal(attempts, 2);
});

function bellHarness(path = "/expense") {
  const r = runtime(),
    pushes = [],
    params = [],
    marks = [],
    listeners = new Map();
  let account = "A",
    available = true,
    measure,
    viewport = { width: 360, height: 800 };
  const jsx = (type, props) => ({ type, props });
  const Bell = load("components/Notification/NotificationBell.tsx", (name) => {
    if (name === "react") return r.react;
    if (name === "react/jsx-runtime")
      return { jsx, jsxs: jsx, Fragment: "fragment" };
    if (name === "react-native")
      return {
        View: "view",
        Text: "text",
        useWindowDimensions: () => viewport,
        Keyboard: {
          dismiss() {},
          addListener: (event, cb) => {
            listeners.set(event, cb);
            return { remove: () => listeners.delete(event) };
          },
        },
      };
    if (name === "expo-router")
      return {
        usePathname: () => path,
        useRouter: () => ({ push: (route) => pushes.push(route), setParams: (value) => params.push(value) }),
      };
    if (name === "react-native-safe-area-context")
      return {
        useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }),
      };
    if (name.endsWith("AuthContexProvider"))
      return { useAuth: () => ({ user: { userId: account } }) };
    if (name.endsWith("useInbox"))
      return {
        useInbox: () => ({
          available,
          mark: (row) => {
            marks.push(row);
            return Promise.resolve();
          },
        }),
      };
    if (name.endsWith("notificationPanel"))
      return { notificationPanelFrame: frame };
    return { default: name === "./NotificationPanel" ? "panel" : "icon" };
  }).default;
  const render = () => {
    const tree = r.render(() => Bell({}));
    tree.props.ref.current = {
      measureInWindow: (cb) => {
        measure = cb;
      },
    };
    return tree;
  };
  const button = (tree) => tree.props.children[0];
  const panel = (tree) => tree.props.children[1];
  const open = () => {
    button(render()).props.onPress();
    measure(300, 48, 44, 44);
    return panel(render());
  };
  return {
    render,
    button,
    panel,
    open,
    pushes,
    params,
    marks,
    listeners,
    runtime: r,
    measure: () => measure(300, 48, 44, 44),
    account: (value) => {
      account = value;
    },
    available: (value) => {
      available = value;
    },
    rotate: () => {
      viewport = { width: 800, height: 360 };
    },
  };
}
test("panel row marks unread and navigates once; read row navigates without another write; already-inbox avoids duplicate stack", () => {
  const h = bellHarness(),
    p = h.open();
  p.props.onMessage(message);
  p.props.onMessage(message);
  assert.equal(h.marks.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(h.pushes)), [{ pathname: "/notification", params: { expandRecent: "1" } }]);
  assert.equal(h.panel(h.render()), false);
  h.runtime.unmount();
  const read = bellHarness();
  read.open().props.onMessage({ ...message, isRead: true });
  assert.equal(read.marks.length, 0);
  assert.equal(read.pushes.length, 1);
  read.runtime.unmount();
  const inbox = bellHarness("/notification");
  inbox.open().props.onViewAll();
  assert.equal(inbox.pushes.length, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(inbox.params)), [{ expandRecent: "1" }]);
  inbox.runtime.unmount();
});

function recentHarness(initialIntent) {
  const r = runtime(), marks = [], consumed = [];
  let intent = initialIntent, focused = true;
  const jsx = (type, props) => ({ type, props });
  const router = { setParams: (value) => { consumed.push(value); intent = value.expandRecent; } };
  const Recent = load("components/Notification/RecentNotifications.tsx", (name) => {
    if (name === "react") return r.react;
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "fragment" };
    if (name === "expo-router") return { useLocalSearchParams: () => ({ expandRecent: intent }), useRouter: () => router };
    if (name === "@react-navigation/native") return { useIsFocused: () => focused };
    if (name === "react-native") return { View: "view", Text: "text", useWindowDimensions: () => ({ height: 800 }) };
    if (name === "react-native-safe-area-context") return { useSafeAreaInsets: () => ({ top: 24, bottom: 24 }) };
    if (name === "react-native-reanimated") return { default: { ScrollView: "scroll" }, useSharedValue: () => ({ value: 0 }), useAnimatedScrollHandler: (callback) => callback };
    if (name.endsWith("useInbox")) return { useInbox: () => ({ messages: [message], unread: 1, mark: (row) => marks.push(row) }) };
    if (name.endsWith("useReadFetching")) return { default: () => false };
    if (name.endsWith("notificationService")) return { inboxTime: () => "Just now" };
    return { default: "component", Ionicons: "chevron" };
  }).default;
  const flatten = (node) => !node ? [] : Array.isArray(node) ? node.flatMap(flatten) : typeof node === "object" ? [node, ...flatten(node.props.children)] : [];
  return {
    render: () => flatten(r.render(() => Recent())), marks, consumed,
    intent: (value) => { intent = value; }, focus: (value) => { focused = value; },
  };
}

test("Recent defaults collapsed, toggles without marking read, and collapses on ordinary re-entry", () => {
  const h = recentHarness();
  const toggle = (tree) => tree.find((node) => node.props.accessibilityLabel === "Recent Notifications");
  let tree = h.render();
  assert.equal(toggle(tree).props.accessibilityState.expanded, false);
  assert.equal(tree.some((node) => node.type === "scroll"), false);
  toggle(tree).props.onPress(); tree = h.render();
  assert.equal(tree.some((node) => node.type === "scroll"), true);
  assert.equal(tree.some((node) => node.props.accessibilityLabel === "Mark all recent notifications read"), true);
  assert.equal(h.marks.length, 0);
  h.focus(false); h.render(); h.focus(true); tree = h.render();
  assert.equal(toggle(tree).props.accessibilityState.expanded, false);
});

test("Recent cards and indicator reveal together after layout readiness without a scroll event, including reopen", () => {
  const h = recentHarness();
  const toggle = tree => tree.find(node => node.props.accessibilityLabel === "Recent Notifications");
  const list = tree => tree.find(node => node.props.accessibilityLabel === "Recent notifications list");
  const container = tree => tree.find(node => node.props.importantForAccessibility !== undefined);
  const indicator = tree => tree.find(node => node.props.measuredTrackHeight !== undefined);
  let tree = h.render(); toggle(tree).props.onPress(); tree = h.render();
  assert.equal(container(tree).props.style.opacity, 0);
  assert.equal(container(tree).props.pointerEvents, "none");
  assert.equal(container(tree).props.accessibilityElementsHidden, true);
  list(tree).props.onLayout({ nativeEvent: { layout: { height: 192 } } });
  list(tree).props.onContentSizeChange(320, 400); tree = h.render();
  assert.equal(indicator(tree).props.measuredTrackHeight, 184);
  assert.equal(container(tree).props.style.opacity, 0);
  indicator(tree).props.onReady(); tree = h.render();
  assert.equal(container(tree).props.style.opacity, 1);
  assert.equal(container(tree).props.pointerEvents, "auto");
  assert.equal(container(tree).props.accessibilityElementsHidden, false);
  assert.equal(h.marks.length, 0);
  toggle(tree).props.onPress(); h.render(); tree = h.render();
  toggle(tree).props.onPress(); tree = h.render();
  assert.equal(container(tree).props.style.opacity, 0);
  indicator(tree).props.onReady(); tree = h.render();
  assert.equal(container(tree).props.style.opacity, 1);
});

test("View all intent expands once, clears route flag, respects manual collapse and supports another same-page intent", () => {
  const h = recentHarness("1");
  h.render(); let tree = h.render();
  const toggle = () => tree.find((node) => node.props.accessibilityLabel === "Recent Notifications");
  assert.equal(toggle().props.accessibilityState.expanded, true);
  assert.equal(h.consumed.length, 1);
  assert.equal(h.consumed[0].expandRecent, undefined);
  toggle().props.onPress(); tree = h.render(); h.render();
  assert.equal(toggle().props.accessibilityState.expanded, false);
  h.intent("1"); h.render(); tree = h.render();
  assert.equal(toggle().props.accessibilityState.expanded, true);
  assert.equal(h.consumed.length, 2);
  assert.equal(h.marks.length, 0);
});
test("blur/background, keyboard, rotation and account change close panel and invalidate late measurement; cleanup removes listeners", () => {
  const h = bellHarness();
  h.open();
  h.available(false);
  assert.equal(h.panel(h.render()), false);
  h.available(true);
  h.render();
  h.open();
  h.listeners.get("keyboardDidShow")();
  assert.equal(h.panel(h.render()), false);
  h.open();
  h.listeners.get("keyboardDidHide")();
  assert.equal(h.panel(h.render()), false);
  h.open();
  h.rotate();
  h.render();
  assert.equal(h.panel(h.render()), false);
  h.button(h.render()).props.onPress();
  h.account("B");
  h.render();
  h.measure();
  assert.equal(h.panel(h.render()), false);
  h.button(h.render()).props.onPress();
  h.runtime.unmount();
  h.measure();
  assert.equal(h.listeners.size, 0);
});
