const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const exportsForTest = {};
vm.runInNewContext(
  ts.transpileModule(fs.readFileSync("utils/voiceDiagnostics.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  { exports: exportsForTest },
);
const diagnose = (error) => JSON.parse(JSON.stringify(
  exportsForTest.voiceFailureDiagnostic(error),
));
test("distinguishes app authentication from backend-wrapped upstream rejection", () => {
  assert.deepEqual(diagnose({ response: { status: 401, data: { message: "Session expired" } } }),
    { status: 401, category: "app_auth_rejected" });
  assert.deepEqual(diagnose({ response: { status: 500, data: { message: "Request failed with status code 401" } } }),
    { status: 500, category: "backend_reports_upstream_401" });
  assert.equal(diagnose({ response: { status: 401 } }).category, "http_401_unclassified");
});
test("does not copy arbitrary response, error or credential values into logs", () => {
  const result = diagnose({
    message: "private transcript and key",
    config: { headers: { Authorization: "private-token" }, data: "private-audio" },
    response: { status: 500, data: { message: "private-key", error: "private-account" } },
  });
  assert.deepEqual(result, { status: 500, category: "server_error" });
  assert.equal(JSON.stringify(result).includes("private"), false);
});
test("handles local, network, timeout, cancellation and access errors", () => {
  for (const error of [null, undefined, "private-message", new Error("private-message")])
    assert.deepEqual(diagnose(error), { status: null, category: "local_or_response_error" });
  assert.equal(diagnose({ code: "ERR_NETWORK" }).category, "network_error");
  assert.equal(diagnose({ code: "ECONNABORTED" }).category, "timeout");
  assert.equal(diagnose({ code: "ERR_CANCELED" }).category, "cancelled");
  assert.equal(diagnose({ response: { status: 403 } }).category, "access_forbidden");
});
