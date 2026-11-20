const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function harness(failRevoke = false) {
  const calls = [];
  const exports = {};
  const storage = { setItem: async () => {}, removeItem: async () => calls.push('user-cleared') };
  const react = { createContext: () => ({ Provider: 'Provider' }), useState: v => [v, () => {}],
    useRef: v => ({ current: v }), useCallback: fn => fn, useMemo: fn => fn(), useEffect: () => {} };
  const mocks = {
    react, 'react/jsx-runtime': { jsx: (type, props) => ({ type, props }) },
    '@/api/apis/authService': { revokeSession: async () => { calls.push('revoke'); if (failRevoke) throw Error('rejected'); } },
    '@/providers/QueryProvider': { clearAccountQueryCache: async () => calls.push('cache-cleared') },
    '@/api/apis/userService': {}, '@/utils/api': {}, '@/utils/errrorHandler': {},
    '@react-native-async-storage/async-storage': { default: storage },
    '@react-native-google-signin/google-signin': { GoogleSignin: { signOut: async () => calls.push('native-signout') }, statusCodes: {} },
    'expo-secure-store': { deleteItemAsync: async key => calls.push(key + '-cleared') },
    '@/utils/authEvent': {}, '@/utils/passwordResetSession': {clearPasswordReset:()=>{}}, axios: {},
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('providers/AuthContexProvider.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require: name => { if (!(name in mocks)) throw Error(name); return mocks[name]; }, process: { env: {} } });
  return { calls, auth: exports.AuthContextProvider({ children: null }).props.value };
}
test('logout revokes before clearing credentials/cache, duplicate calls share operation', async () => {
  const { calls, auth } = harness();
  const first = auth.signOut();
  assert.equal(auth.signOut(), first);
  await first;
  assert.equal(calls[0], 'revoke');
  assert.ok(calls.includes('cache-cleared'));
  assert.ok(calls.includes('refreshToken-cleared'));
});
test('revoke failure leaves local session and cache intact', async () => {
  const { calls, auth } = harness(true);
  await assert.rejects(auth.signOut(), /rejected/);
  assert.deepEqual(calls, ['revoke']);
});
