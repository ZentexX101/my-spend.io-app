// Reproduce installed NativeWind's inline merge so frame dimensions cannot erase category colors.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, requireMock, suffix = '') {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8') + suffix, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require: requireMock });
  return exports;
}
const { assignToTarget } = load('node_modules/react-native-css-interop/src/shared.ts', () => ({ ShorthandSymbol: Symbol() }));
const config = { module: { exports: {} }, require: () => ({}) };
vm.runInNewContext(fs.readFileSync('tailwind.config.js', 'utf8'), config);
const colors = config.module.exports.theme.extend.colors;
const jsx = (type, props) => ({ type, props });
const { SubscriptionLogo } = load('components/Home/HomeSubscriptionTracking.tsx', name => {
  if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
  if (name === 'react-native') return { View: 'view', Text: 'text' };
  if (name === 'expo-image') return { Image: 'image' };
  if (name.includes('useCustomInitialBackground')) return { useCustomInitialBackground: () => '#123456' };
  return { default: name };
}, '\nexport { SubscriptionLogo };');
function mergeBackground(tree) {
  const backgroundClass = tree.props.className.split(/\s+/).find(c => c.startsWith('bg-'));
  const color = backgroundClass === 'bg-transparent' ? 'transparent' : colors[backgroundClass.slice(3)];
  const props = { style: { backgroundColor: color } };
  assignToTarget(props, tree.props.style, ['style'], { objectMergeStyle: 'assign' });
  return props.style;
}
function logo(key, extra = {}) {
  return SubscriptionLogo({ subscription: { name: 'Sample', category: { id: key, name: key, iconKey: key, ...extra } } });
}
test('installed inline merger reproduces undefined color erasure', () => {
  const props = { style: { backgroundColor: colors.productAppliances } };
  assignToTarget(props, { width: 44, backgroundColor: undefined }, ['style'], { objectMergeStyle: 'assign' });
  assert.equal(props.style.backgroundColor, undefined);
});
test('all standalone category surfaces retain token colors after actual inline merge', () => {
  const expected = { digital: 'productElectronics', education: 'subscriptionEducation', gaming: 'productAppliances', productivity: 'productComputers', finance: 'productTools', fitness: 'productFitness' };
  for (const [key, token] of Object.entries(expected)) {
    const tree = logo(key), merged = mergeBackground(tree);
    assert.equal(Object.hasOwn(tree.props.style, 'backgroundColor'), false, key);
    assert.equal(merged.backgroundColor, colors[token], key);
    assert.equal(merged.width, 44); assert.equal(merged.height, 44);
  }
});
test('image surfaces, initials and complete badge sizing retain their own background handling', () => {
  const image = logo('digital', { imageUrl: 'https://example.invalid/image.png', color: '#123456' });
  assert.equal(mergeBackground(image).backgroundColor, colors.inputField);
  assert.equal(image.props.children[0].props.style.opacity, 0.15);
  const initial = logo('custom', { iconKey: undefined });
  assert.equal(mergeBackground(initial).backgroundColor, '#123456');
  for (const key of ['entertainment', 'others']) {
    const tree = logo(key), badge = tree.props.children[1];
    assert.equal(mergeBackground(tree).backgroundColor, 'transparent');
    assert.equal(badge.props.style.width * badge.props.style.transform[0].scale, 44);
  }
});
