// Check geometry and real hook metric updates; no native-paint or gesture claim.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, imports = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, { exports, require: name => imports[name] });
  return exports;
}
const { chartScrollThumb } = load('utils/chartScrollCue.ts');
test('proportional thumb maps start, middle, end and overscroll to available travel', () => {
  for (const [offset, x] of [[-30, 0], [0, 0], [400, 38], [800, 76], [1000, 76]]) {
    const thumb = chartScrollThumb(100, { offset, viewport: 200, content: 1000 });
    // minimum24px leaves76px travel, not the full100px track.
    assert.equal(thumb.width, 24);
    assert.equal(thumb.translateX, x);
    assert.equal(thumb.visible, true);
  }
  const thumb = chartScrollThumb(100, { offset: 200, viewport: 200, content: 400 });
  assert.equal(thumb.width, 50);
  assert.equal(thumb.translateX, 50);
});
test('invalid, zero and nonoverflow metrics do not advertise scroll; tiny tracks stay bounded', () => {
  for (const metrics of [{ offset: 0, viewport: 0, content: 100 }, { offset: 0, viewport: 100, content: 100 }, { offset: 0, viewport: 100, content: 101 }, { offset: NaN, viewport: 100, content: 200 }]) {
    assert.equal(chartScrollThumb(100, metrics).visible, false);
  }
  assert.equal(chartScrollThumb(0, { offset: 0, viewport: 100, content: 200 }).visible, false);
  assert.equal(chartScrollThumb(10, { offset: 100, viewport: 100, content: 200 }).width, 10);
});
test('hook starts at latest, accepts real native dimensions and does not set React state per scroll', () => {
  const slots = []; let cursor = 0, effects = [], changes = 0;
  function slot(build) { const i = cursor++; if (!(i in slots)) slots[i] = build(); return [slots[i], i]; }
  const react = {
    useRef: value => slot(() => ({ current: value }))[0],
    useState: value => { const [v, i] = slot(() => value); return [v, next => { if (next !== slots[i]) changes++; slots[i] = next; }]; },
    useLayoutEffect: (effect, deps) => { const [old, i] = slot(() => undefined); if (!old || deps.some((d, j) => d !== old[j])) effects.push(effect); slots[i] = deps; },
  };
  const invokeCue = load('hooks/useChartScrollCue.ts', { react, 'react-native-reanimated': { useSharedValue: value => slot(() => ({ value }))[0] } }).default;
  const render = (viewport, content) => { cursor = 0; effects = []; const result = invokeCue(viewport, content); effects.forEach(e => e()); return result; };
  let cue = render(200, 1000);
  assert.equal(cue.metrics.value.offset, 800);
  const event = (x, viewport = 220, content = 1100) => ({ nativeEvent: { contentOffset: { x }, layoutMeasurement: { width: viewport }, contentSize: { width: content } } });
  cue.observeScroll(event(880));
  assert.equal(cue.metrics.value.viewport, 220);
  assert.equal(cue.metrics.value.content, 1100);
  const before = changes;
  for (let x = 0; x <= 800; x += 10) cue.observeScroll(event(x));
  assert.equal(changes, before);
  cue = render(240, 1200); // retain current mid-range offset, not force latest.
  assert.equal(cue.metrics.value.offset, 800);
  cue.observeScroll(event(960, 240, 1200));
  cue = render(300, 1500);
  assert.equal(cue.metrics.value.offset, 1200);
  cue.observeScroll(event(0, 300, 300));
  assert.equal(changes, before + 1);
  assert.equal(render(300, 1500).overflows, false);
  cue.observeScroll(event(0, 0, 0));
  assert.equal(cue.metrics.value.viewport, 300);
});
