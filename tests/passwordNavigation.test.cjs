const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = (type, props) => ({ type, props });

function load(file, requires, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require: requires, ...globals });
  return exports.default;
}

function nodes(node, allowed = true) {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap((child) => nodes(child, allowed));
  if (typeof node !== "object") return [];
  const active = allowed && (node.type !== "Protected" || node.props.guard);
  return active ? [node, ...nodes(node.props.children, active)] : [];
}

test("password recovery remains reachable for guest and signed-in email/Google sessions; private and guest-only pages retain guards", () => {
  const Stack = Object.assign(() => {}, { Screen: "Screen", Protected: "Protected" });
  for (const authenticated of [false, true]) {
    for (const complete of [false, true]) {
      const Screen = load("components/Navigation/SessionNavigator.tsx", (name) => {
        if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
        if (name === "expo-router") return { Stack };
        if (name.endsWith("AuthContexProvider")) return { useAuth: () => ({ isAuthenticated: authenticated }) };
        if (name.endsWith("sessionRoute")) return { onboardingComplete: () => complete };
        if (name === "react-native-reanimated") return { useReducedMotion: () => false };
        return {};
      });
      const names = nodes(Screen()).filter((node) => node.type === "Screen").map((node) => node.props.name);
      for (const route of ["forgot-password", "otp", "reset-password"])
        assert.equal(names.filter((name) => name === route).length, 1);
      for (const route of ["sign-in", "sign-up", "welcome", "verify-email"])
        assert.equal(names.includes(route), !authenticated);
      for (const route of ["security", "my-profile", "reports"])
        assert.equal(names.includes(route), authenticated && complete);
    }
  }
});

function securityHarness({ throws = false } = {}) {
  const frames = new Map(), cleanup = [], calls = [];
  let next = 0;
  const requestAnimationFrame = (callback) => { frames.set(++next, callback); return next; };
  const cancelAnimationFrame = (id) => frames.delete(id);
  const Screen = load("components/Settings/SecurityScreen.tsx", (name) => {
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (name === "react") return {
      useRef: (value) => ({ current: value }), useState: (value) => [value, () => {}],
      useCallback: (callback) => callback,
      useEffect: (effect) => cleanup.push(effect()),
    };
    if (name === "expo-router") return {
      useFocusEffect: (effect) => cleanup.push(effect()),
      useRouter: () => ({
        push: (route) => { calls.push(route); if (throws) throw Error("Rejected navigation"); },
        canGoBack: () => true, back: () => calls.push("back"),
      }),
    };
    if (name === "@react-navigation/native") return { useIsFocused: () => true };
    if (name.endsWith("AuthContexProvider")) return { useAuth: () => ({ user: {} }) };
    if (name === "react-native-safe-area-context") return { useSafeAreaInsets: () => ({}) };
    if (name === "react-native") return { StyleSheet: { absoluteFillObject: {} } };
    return {};
  }, { requestAnimationFrame, cancelAnimationFrame });
  const tree = nodes(Screen());
  return {
    change: tree.find((node) => node.props.accessibilityLabel === "Change Password").props.onPress,
    back: tree.find((node) => node.props.title === "Security").props.onBack,
    calls, frames,
    flush: () => { const pending = [...frames.values()]; frames.clear(); pending.forEach((callback) => callback()); },
    unmount: () => cleanup.forEach((callback) => callback?.()),
  };
}

test("ignored Change Password push does not permanently block Back and suppresses same-frame repeated taps", () => {
  const h = securityHarness();
  h.change(); h.change();
  assert.deepEqual(h.calls, ["/forgot-password"]);
  h.flush(); h.back();
  assert.deepEqual(h.calls, ["/forgot-password", "back"]);
  h.unmount();
  assert.equal(h.frames.size, 0);
});

test("thrown navigation also releases the Security tap guard", () => {
  const h = securityHarness({ throws: true });
  assert.throws(h.change, /Rejected navigation/);
  h.flush(); h.back();
  assert.deepEqual(h.calls, ["/forgot-password", "back"]);
  h.unmount();
});
