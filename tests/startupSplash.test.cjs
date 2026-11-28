// Actual startup/root hooks with mocked native frames; device paint is checked separately.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = (type, props) => ({ type, props });
function load(file, requireModule, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require: requireModule, ...globals });
  return exports;
}
function runtime() {
  let cursor = 0;
  const slots = [], pending = [];
  return {
    react: {
      createContext: () => ({ Provider: "Provider" }),
      useCallback(callback, deps) {
        const i = cursor++, old = slots[i];
        if (!old || deps.some((v, j) => v !== old.deps[j])) slots[i] = { callback, deps };
        return slots[i].callback;
      },
      useState(value) {
        const i = cursor++;
        slots[i] ??= { value };
        return [slots[i].value, (next) => { slots[i].value = next; }];
      },
      useRef(value) { return (slots[cursor++] ??= { current: value }); },
      useEffect(effect, deps) {
        const i = cursor++, old = slots[i];
        if (!old || deps.some((v, j) => v !== old.deps[j])) pending.push(() => {
          old?.cleanup?.(); slots[i] = { deps, cleanup: effect() };
        });
      },
    },
    render(fn) {
      cursor = 0;
      const result = fn(); pending.splice(0).forEach((run) => run()); return result;
    },
    unmount() { slots.forEach((slot) => slot?.cleanup?.()); },
  };
}
function nodes(node) {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  return [node, ...nodes(node.props?.children)];
}
function startup({ dark = false, hideFails = false } = {}) {
  const r = runtime(), frames = new Map(), pulses = [];
  let nextFrame = 0, hides = 0, tree, focused = true;
  const AppStartup = load("components/Startup/AppStartup.tsx", (name) => {
    if (name === "react") return r.react;
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (name === "expo-router") return {
      SplashScreen: { hideAsync: () => {
        hides++; return hideFails ? Promise.reject(Error("mock hide failure")) : Promise.resolve();
      } },
    };
    if (name === "@react-navigation/native") return { useIsFocused: () => focused };
    if (name.endsWith("useLoadingPulse")) return { useLoadingProgress: (active, duration) => {
      pulses.push({ active, duration }); return { value: 0 };
    } };
    if (name === "react-native-reanimated") return { default: { View: "AnimatedView" }, useAnimatedStyle: (fn) => fn() };
    if (name === "react-native") return {
      View: "View", StyleSheet: { create: (s) => s, absoluteFill: {} },
      useColorScheme: () => dark ? "dark" : "light",
    };
    if (name === "react-native-safe-area-context") return { useSafeAreaInsets: () => ({ left: 12, right: 20 }) };
    if (name === "expo-image") return { Image: "Image" };
    if (name.endsWith(".png")) return name;
    throw Error(`Unexpected module ${name}`);
  }, {
    requestAnimationFrame: (cb) => { frames.set(++nextFrame, cb); return nextFrame; },
    cancelAnimationFrame: (id) => frames.delete(id),
  }).default;
  const h = {
    frames, pulses,
    render() { tree = r.render(() => AppStartup({ children: jsx("WelcomeContent", {}) })); return tree; },
    cover() { return nodes(tree).find((n) => n.props?.accessibilityLabel === "Starting MySpend"); },
    content() { return nodes(tree).find((n) => n.props?.pointerEvents !== undefined); },
    logo() { return nodes(tree).find((n) => n.type === "Image"); },
    markWelcomeReady() { tree.props.value(); },
    focus(value) { focused = value; },
    flushFrame() { const batch = [...frames.values()]; frames.clear(); batch.forEach((cb) => cb()); },
    hides: () => hides,
    unmount: () => r.unmount(),
  };
  h.render(); return h;
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("Welcome native handoff waits for cover/logo, then explicit slide readiness reveals once", async () => {
  const h = startup();
  assert.equal(h.content().props.pointerEvents, "none");
  assert.equal(h.content().props.accessibilityElementsHidden, true);
  h.cover().props.onLayout(); h.render(); assert.equal(h.hides(), 0);
  h.logo().props.onDisplay(); h.render(); await settle(); h.render();
  assert.equal(h.hides(), 1);
  assert.equal(h.pulses.at(-1).active, true);
  assert.equal(h.pulses.at(-1).duration, 700);
  assert.equal(h.frames.size, 0);
  h.focus(false); h.render(); assert.equal(h.pulses.at(-1).active, false);
  h.focus(true); h.render();
  h.markWelcomeReady(); h.render(); h.flushFrame(); h.render(); assert.ok(h.cover());
  h.flushFrame(); h.render();
  assert.equal(h.cover(), undefined);
  assert.equal(h.content().props.pointerEvents, "auto");
  assert.equal(h.content().props.accessibilityElementsHidden, false);
  assert.equal(h.pulses.at(-1).active, false);
  h.render(); assert.equal(h.hides(), 1); h.unmount();
});

test("Welcome retains both supplied themes,180dp geometry and safe margins", () => {
  for (const dark of [false, true]) {
    const h = startup({ dark });
    assert.equal(h.cover().props.style[2].backgroundColor, dark ? "#1C1C1C" : "#FFFFFF");
    assert.equal(h.cover().props.style[3].paddingLeft, 28);
    assert.equal(h.cover().props.style[3].paddingRight, 36);
    assert.ok(h.logo().props.source.endsWith(dark ? "splash-logo-dark.png" : "splash-logo.png"));
    const animated = nodes(h.render()).find((n) => n.type === "AnimatedView");
    assert.equal(animated.props.style[0].width, 180);
    assert.equal(animated.props.style[0].maxWidth, "100%");
    assert.equal(animated.props.style[2].opacity, 0.4);
    h.unmount();
  }
});

test("Welcome image/native errors release its state gate; unmount cancels pending frames", async () => {
  for (const cancel of [false, true]) {
    const h = startup({ hideFails: true });
    h.cover().props.onLayout(); h.logo().props.onError(); h.render(); await settle(); h.render();
    h.markWelcomeReady(); h.render(); h.flushFrame();
    assert.equal(h.frames.size, 1);
    if (!cancel) { h.flushFrame(); h.render(); assert.equal(h.cover(), undefined); }
    h.unmount(); assert.equal(h.frames.size, 0);
  }
});

test("ordinary launch restores native-to-route flow without mounting any custom cover", () => {
  const r = runtime(), frames = new Map();
  let loaded = false, fontError = null, pathname = "/", hides = 0, prevents = 0, next = 0;
  const Root = load("app/_layout.tsx", (name) => {
    if (name === "react") return r.react;
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (name === "expo-font") return { useFonts: () => [loaded, fontError] };
    if (name === "expo-router") return {
      usePathname: () => pathname,
      SplashScreen: {
        preventAutoHideAsync: () => { prevents++; return Promise.resolve(); },
        hideAsync: () => { hides++; return Promise.resolve(); },
      },
    };
    if (name.endsWith("AppProviders")) return { default: "Providers" };
    if (name.endsWith("SessionNavigator")) return { default: "Navigator" };
    if (name.endsWith(".ttf") || name.endsWith(".css")) return {};
    throw Error(`Unexpected root import ${name}`);
  }, {
    requestAnimationFrame: (cb) => { frames.set(++next, cb); return next; },
    cancelAnimationFrame: (id) => frames.delete(id),
  }).default;
  const render = () => r.render(Root);
  const flush = () => { const batch = [...frames.values()]; frames.clear(); batch.forEach((cb) => cb()); };
  assert.equal(prevents, 1); assert.equal(render(), null); assert.equal(frames.size, 0);
  loaded = true;
  assert.equal(render().props.children.type, "Navigator"); assert.equal(frames.size, 0);
  pathname = "/welcome"; render(); assert.equal(frames.size, 0); // Welcome owns its handoff.
  pathname = "/sign-in"; render(); flush(); assert.equal(hides, 0); flush();
  assert.equal(hides, 1);
  loaded = false; fontError = Error("mock font failure"); pathname = "/income-details";
  assert.equal(render().props.children.type, "Navigator"); flush();
  r.unmount(); assert.equal(frames.size, 0);
});

test("shared pulse repeats and respects background, Reduce Motion and cleanup", () => {
  for (const reduced of [false, true]) {
    const r = runtime(), listeners = new Set(), repeats = [];
    const appState = { currentState: "active", addEventListener: (_, cb) => {
      listeners.add(cb); return { remove: () => listeners.delete(cb) };
    } };
    const hook = load("hooks/useLoadingPulse.ts", (name) => {
      if (name === "react") return r.react;
      if (name === "react-native") return { AppState: appState };
      if (name === "react-native-reanimated") return {
        useReducedMotion: () => reduced,
        useSharedValue: (value) => r.react.useRef({ value }).current,
        cancelAnimation: () => {},
        Easing: { inOut: (v) => v, quad: "quad" }, ReduceMotion: { System: "system" },
        withTiming: (value, options) => ({ value, options }),
        withRepeat: (...args) => { repeats.push(args); return "running"; },
      };
      throw Error(`Unexpected module ${name}`);
    }).useLoadingProgress;
    let value = r.render(() => hook(true, 700));
    assert.equal(repeats.length, reduced ? 0 : 1);
    if (!reduced) {
      assert.equal(repeats[0][0].options.duration, 700);
      assert.equal(repeats[0][1], -1); assert.equal(repeats[0][2], true);
    }
    appState.currentState = "background"; listeners.forEach((cb) => cb()); assert.equal(value.value, 1);
    appState.currentState = "active"; listeners.forEach((cb) => cb()); assert.equal(repeats.length, reduced ? 0 : 2);
    value = r.render(() => hook(false, 700)); assert.equal(value.value, 1);
    r.unmount(); assert.equal(listeners.size, 0);
  }
});
