const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const result = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync('utils/googleSession.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: result.exports });
const { parseGoogleSession } = result.exports;
const payload = { token: 'access-fixture', refreshToken: 'refresh-fixture', user: { userId: 'u1', email: 'fixture@example.test' } };
test('existing flag is read from payload; new account may omit it', () => {
  assert.equal(parseGoogleSession({ success: true, data: { ...payload, alreadyExists: true } }).alreadyExists, true);
  assert.equal(parseGoogleSession({ success: true, data: payload }).alreadyExists, false);
});
test('invalid success must not become a new account', () => {
  for (const body of [null, {}, { success: false, data: payload }, { success: true, data: {} },
    { success: true, data: { ...payload, token: '' } },
    { success: true, data: { ...payload, alreadyExists: 'true' } }]) assert.throws(() => parseGoogleSession(body));
});
test('missing fresh refresh token is explicit null, never a previous account token', () => {
  assert.equal(parseGoogleSession({ success: true, data: { ...payload, refreshToken: undefined } }).refreshToken, null);
});
