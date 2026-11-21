const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

// Execute the actual hook with controlled effects/native promises, without requiring a device module.
function harness({ platform = 'android', native, missing = false } = {}) {
  const states = [], refs = [], effects = [], pending = [], timers = new Map();
  let si = 0, ri = 0, ei = 0, timerId = 0, loads = 0, checks = 0;
  const defaultNative = { async checkForUpdate() { return { updateAvailable: true, immediateAllowed: true, storeVersion: '12' }; }, async startUpdate() { return true; } };
  const react = {
    useState(initial) { const i = si++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = value; }]; },
    useRef(initial) { return refs[ri++] ||= { current: initial }; },
    useCallback(fn) { return fn; },
    useEffect(fn, deps) {
      const i = ei++, previous = effects[i];
      if (!previous || deps.some((value, n) => value !== previous.deps[n])) {
        pending.push(() => { previous?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; });
      }
    },
  };
  const out = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('hooks/useAppUpdate.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports: out,
    require(name) {
      if (name === 'react') return react;
      if (name === 'react-native') return { Platform: { OS: platform } };
      if (name === 'expo-in-app-updates') {
        loads++;
        if (missing) throw Error('Cannot find native module');
        const value = native || defaultNative;
        return { ...value, checkForUpdate() { checks++; return value.checkForUpdate(); } };
      }
      throw Error(`Unexpected dependency: ${name}`);
    },
    setTimeout(fn) { timers.set(++timerId, fn); return timerId; },
    clearTimeout(id) { timers.delete(id); },
  });
  return {
    render(enabled = true) { si = ri = ei = 0; const result = out.default(enabled); pending.splice(0).forEach(fn => fn()); return result; },
    async fire() { const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach(fn => fn()); await new Promise(resolve => setImmediate(resolve)); },
    dispose() { effects.forEach(effect => effect.cleanup?.()); },
    get checks() { return checks; }, get loads() { return loads; },
  };
}

test('unsupported platforms and disabled startup never import a native module', async () => {
  for (const platform of ['ios', 'web']) {
    const h = harness({ platform }); h.render(); await h.fire(); assert.equal(h.loads, 0);
  }
  const h = harness(); h.render(false); await h.fire(); assert.equal(h.loads, 0);
});

test('old binaries, no update and failed background checks remain silent and nonblocking', async () => {
  for (const options of [
    { missing: true },
    { native: { async checkForUpdate() { return { updateAvailable: false }; } } },
    { native: { async checkForUpdate() { throw Error('offline'); } } },
  ]) {
    const h = harness(options); h.render(); await h.fire(); const state = h.render();
    assert.equal(state.available, false); assert.equal(state.error, null); assert.equal(state.busy, false);
  }
});

test('allowed update is offered once; Later and navigation do not repeat it', async () => {
  const h = harness(); h.render(); await h.fire();
  assert.equal(h.render().storeVersion, '12'); assert.equal(h.render().available, true);
  h.render().dismiss(); h.render(false); h.render(true); await h.fire();
  assert.equal(h.render().available, false); assert.equal(h.checks, 1);
});

test('immediate-disallowed update does not launch an unapproved flexible flow', async () => {
  const h = harness({ native: { async checkForUpdate() { return { updateAvailable: true, immediateAllowed: false }; } } });
  h.render(); await h.fire(); assert.equal(h.render().available, false);
});

test('scheduled checks cancel before startup ends and late check results are ignored', async () => {
  const cancelled = harness(); cancelled.render(); cancelled.render(false); await cancelled.fire(); assert.equal(cancelled.checks, 0);
  let resolve;
  const h = harness({ native: { checkForUpdate() { return new Promise(done => { resolve = done; }); } } });
  h.render(); await h.fire(); h.dispose();
  resolve({ updateAvailable: true, immediateAllowed: true, storeVersion: '20' });
  await new Promise(done => setImmediate(done)); assert.equal(h.render().available, false);
});

test('Update Now locks duplicate taps; only native launch success dismisses the offer', async () => {
  let finish, launches = 0;
  const h = harness({ native: {
    async checkForUpdate() { return { updateAvailable: true, immediateAllowed: true }; },
    startUpdate(immediate) { assert.equal(immediate, true); launches++; return new Promise(resolve => { finish = resolve; }); },
  } });
  h.render(); await h.fire(); const attempt = h.render().startUpdate();
  await h.render().startUpdate(); h.render().dismiss();
  assert.equal(launches, 1); assert.equal(h.render().busy, true); assert.equal(h.render().available, true);
  finish(true); await attempt;
  assert.equal(h.render().available, false); assert.equal(h.render().busy, false);
});

test('false or rejected launches keep the prompt retryable and permit Later', async () => {
  for (const rejects of [false, true]) {
    let attempts = 0;
    const h = harness({ native: {
      async checkForUpdate() { return { updateAvailable: true, immediateAllowed: true }; },
      async startUpdate() { attempts++; if (rejects) throw Error('Play launch failed'); return false; },
    } });
    h.render(); await h.fire(); await h.render().startUpdate();
    assert.equal(h.render().available, true); assert.match(h.render().error, /could not be started/); assert.equal(h.render().busy, false);
    await h.render().startUpdate(); assert.equal(attempts, 2); h.render().dismiss(); assert.equal(h.render().available, false);
  }
});

test('pinned native migration is repeatable and refuses unknown dependency versions/source', () => {
  const script = fs.readFileSync('scripts/patch-app-updates.cjs', 'utf8');
  const legacy = "apply plugin: 'com.android.library'\n\ngroup = 'expo.modules.inappupdates'\nversion = '0.1.0'\n\ndef expoModulesCorePlugin = new File(project(\":expo-modules-core\").projectDir.absolutePath, \"ExpoModulesCorePlugin.gradle\")\napply from: expoModulesCorePlugin\napplyKotlinExpoModulesCorePlugin()\nuseCoreDependencies()\nuseExpoPublishing()\nuseDefaultAndroidSdkVersions()";
  let version = '0.9.0', gradle = `${legacy}\nandroid { namespace 'expo.modules.inappupdates' }`, writes = 0;
  let native = 'appUpdateManager.startUpdateFlowForResult(appUpdateInfo, activity, appUpdateOptions, requestCode)\n promise.resolve(true)';
  const mockRequire = name => {
    if (name === 'node:path') return require('node:path');
    if (name === 'node:fs') return {
      readFileSync(file) { return file.endsWith('package.json') ? JSON.stringify({ version }) : file.endsWith('build.gradle') ? gradle : native; },
      writeFileSync(file, value) { writes++; if (file.endsWith('build.gradle')) gradle = value; else native = value; },
    };
    throw Error(name);
  };
  mockRequire.resolve = () => require('node:path').resolve('fixture/package.json');
  const run = () => vm.runInNewContext(script, { require: mockRequire });
  run(); assert.equal(writes, 2); assert.match(gradle, /id 'expo-module-gradle-plugin'/);
  assert.match(native, /promise.resolve\(started\)/); assert.match(native, /catch \(error: Exception\)/);
  run(); assert.equal(writes, 2);
  version = '0.13.0'; assert.throws(run, /pinned version/);
  version = '0.9.0'; gradle = 'unexpected upstream change'; assert.throws(run, /Unexpected updater Gradle source/);
});
