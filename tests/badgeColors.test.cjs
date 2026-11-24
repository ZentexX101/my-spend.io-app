const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
function load(file, requireMock, math = Math) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  vm.runInNewContext(code, { exports, require: requireMock, Math: math });
  return exports;
}
const rules = load("utils/customInitial.ts", () => ({}));
test("assignment waits for disk acknowledgement and failed writes are retryable", async () => {
  let finish, revealed = false, writes = 0;
  const mod = storageModule({
    getItem: async () => null,
    setItem: () => { writes++; return new Promise((resolve, reject) => { finish = { resolve, reject }; }); },
  });
  const pending = mod.getBadgeColor("key").then(value => { revealed = true; return value; });
  await new Promise(setImmediate);
  assert.equal(revealed, false);
  finish.reject(Error("disk full"));
  await assert.rejects(pending, /disk full/);
  assert.equal(revealed, false);
  const retry = mod.getBadgeColor("key");
  await new Promise(setImmediate);
  finish.resolve();
  assert.ok(rules.CUSTOM_INITIAL_COLORS.includes(await retry));
  assert.equal(writes, 2);
});
function storageModule(storage, random = () => 0.4) {
  return load(
    "utils/badgeColorStorage.ts",
    (name) => (name.includes("async-storage") ? { default: storage } : rules),
    { ...Math, floor: Math.floor, random },
  );
}

test("20 unique palette colors have readable white text; white/invalid/translucent backend colors fall back", () => {
  assert.equal(new Set(rules.CUSTOM_INITIAL_COLORS).size, 20);
  for (const color of rules.CUSTOM_INITIAL_COLORS) {
    const channels = color
      .slice(1)
      .match(/../g)
      .map((c) => parseInt(c, 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    const luminance =
      channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    assert.ok(1.05 / (luminance + 0.05) >= 4.5, color);
  }
  for (const color of [
    undefined,
    "",
    "white",
    " #fff ",
    "#FFFFFF",
    "#ffffffFF",
    "#12345600",
    "#zzzzzz",
  ])
    assert.equal(rules.customInitialBackground(color), undefined);
  for (const color of ["#ABC", "#123456", "#123456FF"])
    assert.equal(rules.customInitialBackground(color), color);
});

test("concurrent consumers choose once, persist before revealing, and restore after a fresh module/app", async () => {
  const disk = new Map();
  let rolls = 0,
    writes = 0;
  const storage = {
    getItem: async (key) => disk.get(key),
    setItem: async (key, value) => {
      writes++;
      disk.set(key, value);
    },
  };
  const first = storageModule(storage, () => {
    rolls++;
    return 0.6;
  });
  const key = first.badgeColorKey("a", "Expense", "id");
  const [a, b] = await Promise.all([
    first.getBadgeColor(key),
    first.getBadgeColor(key),
  ]);
  assert.equal(a, b);
  assert.equal(disk.get(key), a);
  assert.equal(rolls, 1);
  assert.equal(writes, 1);
  const restarted = storageModule(storage, () => {
    throw Error("must not reroll");
  });
  assert.equal(await restarted.getBadgeColor(key), a);
});

test("account/group/item keys isolate assignments; failed reads do not overwrite disk and can retry", async () => {
  let fail = true,
    writes = 0;
  const mod = storageModule({
    getItem: async () => {
      if (fail) throw Error("read");
      return null;
    },
    setItem: async () => {
      writes++;
    },
  });
  const keys = [
    mod.badgeColorKey("a", "Expense", "id"),
    mod.badgeColorKey("b", "Expense", "id"),
    mod.badgeColorKey("a", "Event", "id"),
    mod.badgeColorKey("a", "Expense", "next"),
  ];
  assert.equal(new Set(keys).size, 4);
  await assert.rejects(mod.getBadgeColor(keys[0]), /read/);
  assert.equal(writes, 0);
  fail = false;
  await mod.getBadgeColor(keys[0]);
  assert.equal(writes, 1);
});

test("hook resolves canonical ID, keeps backend precedence and ignores old-account async completions", async () => {
  let owner = "a",
    item = { id: "Market", name: "Market", color: "#fff" };
  let saved,
    effect,
    cleanup,
    previousDeps,
    waiting = [],
    calls = 0;
  const hook = load("hooks/useCustomInitialBackground.ts", (name) => {
    if (name === "react")
      return {
        useState: () => [
          saved,
          (value) => {
            saved = value;
          },
        ],
        useEffect: (fn, deps) => {
          if (JSON.stringify(deps) !== JSON.stringify(previousDeps)) {
            cleanup?.();
            effect = fn;
            previousDeps = deps;
          }
        },
      };
    if (name.includes("AuthContexProvider"))
      return { useAuth: () => ({ user: { userId: owner }, isLoading: false }) };
    if (name.includes("CatalogProvider"))
      return {
        useCatalog: () => ({
          custom: [{ type: "Expense", id: "canonical", name: "Market" }],
          loading: false,
        }),
      };
    if (name.includes("badgeColorStorage"))
      return {
        badgeColorKey: (...args) => JSON.stringify(args),
        getBadgeColor: (key) => {
          calls++;
          return new Promise((resolve) => waiting.push({ key, resolve }));
        },
      };
    return rules;
  }).useCustomInitialBackground;
  function render() {
    const color = hook("Expense", item);
    if (effect) {
      cleanup = effect();
      effect = null;
    }
    return color;
  }
  assert.equal(render(), undefined);
  assert.equal(waiting[0].key, JSON.stringify(["a", "Expense", "canonical"]));
  owner = "b";
  assert.equal(render(), undefined);
  waiting[0].resolve("#0062B2");
  await Promise.resolve();
  assert.equal(render(), undefined);
  waiting[1].resolve("#008457");
  await Promise.resolve();
  assert.equal(render(), "#008457");
  assert.equal(render(), "#008457");
  assert.equal(calls, 2);
  item = { ...item, color: "#123456" };
  assert.equal(render(), "#123456");
  assert.equal(calls, 2);
});
