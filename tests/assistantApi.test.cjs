const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
function load(file, requireMock = () => ({}), extra = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    {
      exports,
      require: requireMock,
      URL,
      process: { env: { EXPO_PUBLIC_AGENT_URL: "https://agent.test" } },
      AbortController,
      ...extra,
    },
  );
  return exports;
}
const clone = (value) => JSON.parse(JSON.stringify(value));
const models = load("utils/assistantData.ts");
const transport = load("utils/aiTransport.ts");
const block = (content, extra = {}) => ({
  messageId: "m1",
  messages: [
    { role: "user", content: "Lunch 500" },
    { role: "assistant", content },
  ],
  ...extra,
});
const raw = (blocks) => [
  {
    userId: "A",
    chatId: "c1",
    chatName: "Food",
    pickedPreference: ["Smart Expense Tracking"],
    messagesAndData: [{ allMessages: blocks }],
  },
];
test("history decodes persisted nested JSON, legacy text and stable message identities without direct reply duplication", () => {
  const data = models.aiHistory(
    raw([
      block(JSON.stringify({ message: "Saved", data: { expenseId: "e1" } })),
      { ...block("Legacy plain text"), messageId: "m2" },
    ]),
    "A",
  );
  assert.equal(data[0].messages.length, 4);
  assert.equal(data[0].messages[1].payload.data.expenseId, "e1");
  assert.equal(data[0].messages[3].text, "Legacy plain text");
  assert.equal(new Set(data[0].messages.map((m) => m.id)).size, 4);
  assert.equal(
    models.aiRecordTarget(models.aiRecords(data[0].messages[1].payload)[0]).id,
    "e1",
  );
});
test("history rejects another account, duplicate chats and malformed groups", () => {
  assert.throws(() => models.aiHistory(raw([]), "B"), /account/);
  assert.throws(
    () => models.aiHistory([...raw([]), ...raw([])], "A"),
    /account/,
  );
  const invalid = raw([]);
  invalid[0].messagesAndData[0].allMessages = {};
  assert.throws(() => models.aiHistory(invalid, "A"), /group/);
});
test("bulk statuses/choices and legacy malformed text remain visible without invented success", () => {
  const rows = models.aiHistory(
    raw([
      block("{bad json", {
        bulk_responses: [
          {
            flow_type: "record_choice_required",
            session_id: "S",
            response: [
              {
                status: "needs_input",
                query: "Dinner",
                missing_fields: ["amount"],
              },
            ],
          },
        ],
      }),
    ]),
    "A",
  );
  const message = rows[0].messages[1];
  assert.equal(message.text, "{bad json");
  assert.equal(message.bulk[0].status, "needs_input");
  assert.equal(message.payload.session_id, "S");
  assert.equal(models.latestChoice(rows[0]).id, message.id);
});
test("record and taxonomy continuation fields match executable website callers", () => {
  const message = {
    payload: {
      flow_type: "record_choice_required",
      session_id: "s",
      original_query: "Lunch",
      candidate_records: [{ amount: 5 }],
    },
  };
  const next = models.continuation(message, "segment_records");
  assert.equal(next.user_interrupted_value, "segment_records");
  assert.equal(next.pending_records[0].amount, 5);
  assert.throws(() => models.continuation(message, "invented"), /choice/);
  const taxonomy = {
    payload: {
      flow_type: "taxonomy_choice_required",
      session_id: "s",
      field_name: "transactionMethod",
      current_pending_record: {
        query: "coffee",
        optimized_expense_data: { amount: 10 },
      },
    },
  };
  const selection = models.continuation(
    taxonomy,
    "select_existing_taxonomy",
    "Cash",
  );
  assert.equal(selection.taxonomy_field_name, "transactionMethod");
  assert.equal(selection.selected_taxonomy_name, "Cash");
  assert.equal(selection.optimized_expense_data.amount, 10);
  assert.equal(
    models.continuation(taxonomy, "create_new_taxonomy", " bKash ")
      .new_taxonomy_name,
    "bKash",
  );
  assert.throws(
    () => models.continuation({ payload: {} }, "single_record"),
    /session/,
  );
});
test("old choices are resolved by later assistant response; missing-field answers preserve original query", () => {
  const chat = models.aiHistory(
    raw([
      block(
        JSON.stringify({
          flow_type: "record_choice_required",
          session_id: "S",
        }),
      ),
      { ...block("Done"), messageId: "m2" },
    ]),
    "A",
  )[0];
  assert.equal(models.latestChoice(chat), undefined);
  const result = models.missingFieldQuery(
    {
      text: "Please provide required expense data to create expense: lunch",
      payload: {},
    },
    "500",
  );
  assert.equal(result.query, "lunch 500");
  assert.equal(result.continuation, true);
});
test("transport trusts only configured origins, including ports/protocol; unconfigured agent fails closed", () => {
  const trusted = (url, base) =>
    transport.trustedApiRequest(
      url,
      base,
      "https://api.test/api/v1",
      "https://agent.test",
    );
  assert.equal(trusted("/ai/all-chats", "https://api.test/api/v1"), true);
  assert.equal(trusted("https://agent.test/api/v1/run-agent"), true);
  for (const url of [
    "https://api.test.evil/chat",
    "https://cdn.test/a",
    "http://api.test/a",
    "https://agent.test:8080/a",
    "//evil.test/a",
  ])
    assert.equal(trusted(url, "https://api.test"), false);
  const missing = load("utils/aiTransport.ts", undefined, {
    process: { env: {} },
  });
  assert.throws(() => missing.agentEndpoint("run-agent"), /configured/);
});
function service(mock) {
  return load(
    "api/apis/assistantService.ts",
    (name) =>
      name.endsWith("/api")
        ? { default: mock }
        : name.endsWith("aiTransport")
          ? transport
          : name.endsWith("assistantData")
            ? models
            : {
                unpack: (body) => {
                  if (!body.success) throw Error("Rejected");
                  return body.data;
                },
              },
    {
      FormData: class {
        rows = [];
        append(key, value) {
          this.rows.push([key, value]);
        }
      },
    },
  );
}
test("agent uses shared client, Bearer interceptor, long per-request timeout and no auth or mutation replay", async () => {
  let call;
  const svc = service({
    post: async (...args) => {
      call = args;
      return { data: { status: "accepted" } };
    },
  });
  const body = {
    user_query: "coffee",
    userId: "A",
    chatId: "c1",
    messageId: "m2",
  };
  await svc.runAgent(body, () => {});
  assert.equal(call[0], "https://agent.test/api/v1/run-agent");
  assert.equal(call[1], body);
  assert.equal(call[2].noAuthReplay, true);
  assert.equal(call[2].timeout, 120000);
  assert.equal("jwt_token" in call[1], false);
  assert.equal(call[2].skipSessionAuth, undefined);
});
test("image extraction strips session auth, native multipart uses verified image fields", async () => {
  let call;
  const svc = service({
    post: async (...args) => {
      call = args;
      return { data: { details: "coffee", records: [] } };
    },
  });
  await svc.extractAiImage(
    { uri: "file:///receipt.jpg", name: "receipt.jpg", type: "image/jpeg" },
    "A",
    () => {},
  );
  assert.equal(call[0], "https://agent.test/api/v1/upload");
  assert.equal(call[2].skipSessionAuth, true);
  assert.equal(call[1].rows[0][0], "image");
  assert.equal(call[1].rows[1][1], "A");
  await assert.rejects(
    svc.extractAiImage(
      { uri: "https://evil.test", type: "image/jpeg" },
      "A",
      () => {},
    ),
    /supported/,
  );
});
test("voice transcribes only; empty transcript does not run the financial agent", async () => {
  let calls = [];
  const svc = service({
    post: async (...args) => {
      calls.push(args);
      return { data: { success: true, data: { transcript: "  lunch 50 " } } };
    },
  });
  assert.equal(
    await svc.transcribeAiAudio("file:///voice.m4a", () => {}),
    "lunch 50",
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "/ai/transcribe");
  assert.equal(calls[0][1].rows[0][0], "audio");
  const empty = service({
    post: async () => ({ data: { success: true, data: { transcript: " " } } }),
  });
  await assert.rejects(
    empty.transcribeAiAudio("file:///voice.m4a", () => {}),
    /No speech/,
  );
});
test("chat create/update/rename/delete use exact main endpoints, never entity delete", async () => {
  const calls = [],
    mock = {};
  for (const method of ["post", "patch", "delete"])
    mock[method] = async (...args) => {
      calls.push([method, ...args]);
      return { data: { success: true, data: {} } };
    };
  const svc = service(mock),
    guard = () => {};
  for (const input of [
    { kind: "preference", exists: false },
    { kind: "preference", exists: true },
    { kind: "rename", exists: true },
    { kind: "delete", exists: true },
  ])
    await svc.changeAiChat(
      { ...input, id: "a/b", messageId: "m", value: "Expense" },
      guard,
    );
  assert.deepEqual(
    calls.map((c) => c.slice(0, 2)),
    [
      ["post", "/ai/save-chat"],
      ["patch", "/ai/update-chat/a%2Fb"],
      ["patch", "/ai/rename-chat/a%2Fb"],
      ["delete", "/ai/delete-chat/a%2Fb"],
    ],
  );
  assert.equal(calls[0][2].pickedPreference, "Expense");
});
test("account guard cancels writes before the API is called", async () => {
  let writes = 0;
  const svc = service({
    post: async () => {
      writes++;
    },
  });
  await assert.rejects(
    svc.runAgent({}, () => {
      throw Error("Account changed");
    }),
    /Account changed/,
  );
  assert.equal(writes, 0);
});
test("daily usage serializes concurrent increments, caps at3 and separates accounts/calendar days", async () => {
  const storage = {
    value: null,
    async getItem() {
      return this.value;
    },
    async setItem(_key, value) {
      await Promise.resolve();
      this.value = value;
    },
  };
  const daily = load("utils/aiDailyUsage.ts", () => ({ default: storage }));
  const day = new Date(2026, 10, 20, 12);
  const values = await Promise.all(
    [1, 2, 3, 4].map(() => daily.dailyUsage("A", true, day)),
  );
  assert.deepEqual([...values], [1, 2, 3, 3]);
  assert.equal(await daily.dailyUsage("B", false, day), 0);
  assert.equal(
    await daily.dailyUsage("A", false, new Date(2026, 10, 21, 0)),
    0,
  );
});
test("storage failure preserves an in-memory counter instead of freezing chat or losing an accepted count", async () => {
  const daily = load("utils/aiDailyUsage.ts", () => ({
    default: {
      async getItem() {
        throw Error("disk");
      },
      async setItem() {
        throw Error("disk");
      },
    },
  }));
  assert.equal(await daily.dailyUsage("A", true), 1);
  assert.equal(await daily.dailyUsage("A", true), 2);
  assert.equal(await daily.dailyUsage("A"), 2);
});
test("Budget Apply validates canonical identities/finite allocations and preserves explicit zero income", () => {
  const budget = load("utils/aiBudget.ts");
  const categories = [{ categoryId: "server-food", localId: "ui-food" }];
  const plan = {
    recommendedExpectedIncome: 0,
    categories: [{ categoryId: "server-food", plannedAmount: 0 }],
  };
  assert.deepEqual(clone(budget.applyAiBudgetPlan(plan, categories, 200)), {
    income: "0",
    amounts: { "ui-food": "0" },
  });
  for (const change of [
    { categoryId: "invented", plannedAmount: 1 },
    { categoryId: "server-food", plannedAmount: -1 },
    { categoryId: "server-food", plannedAmount: NaN },
  ])
    assert.throws(
      () =>
        budget.applyAiBudgetPlan(
          { ...plan, categories: [change] },
          categories,
          200,
        ),
      /category/,
    );
  assert.throws(
    () =>
      budget.applyAiBudgetPlan(
        { ...plan, categories: [plan.categories[0], plan.categories[0]] },
        categories,
        200,
      ),
    /category/,
  );
});

// Hook-level race tests exercise real orchestration with controlled network promises (no native runtime).
function hookHarness(run) {
  const slots = [];
  let cursor = 0,
    effects = [],
    account = "A",
    history = models.aiHistory(raw([]), "A"),
    used = 0,
    invalidations = [];
  const react = {
    useRef: (value) => {
      const i = cursor++;
      return (slots[i] ||= { current: value });
    },
    useState: (value) => {
      const i = cursor++;
      if (!(i in slots))
        slots[i] = typeof value === "function" ? value() : value;
      return [
        slots[i],
        (next) => {
          slots[i] = typeof next === "function" ? next(slots[i]) : next;
        },
      ];
    },
    useEffect: (fn, deps) => {
      const i = cursor++;
      if (!slots[i] || deps.some((d, j) => d !== slots[i][j])) {
        slots[i] = deps;
        effects.push(fn);
      }
    },
  };
  const client = {
    fetchQuery: async () => history,
    invalidateQueries: (input) => {
      invalidations.push(input.queryKey);
      return Promise.resolve();
    },
  };
  const svc = {
    getAiHistory: async () => history,
    runAgent: async (body, guard) => {
      await run(body, guard, {
        setHistory: (value) => {
          history = value;
        },
      });
    },
    changeAiChat: async () => {},
  };
  const hook = load("hooks/useAssistantData.ts", (name) =>
    name === "react"
      ? react
      : name === "react-native"
        ? { AppState: { addEventListener: () => ({ remove() {} }) } }
        : name.includes("AuthContex")
          ? { useAuth: () => ({ user: { userId: account }, isLoading: false }) }
          : name.includes("react-query")
            ? {
                useQuery: () => ({ data: history }),
                useQueryClient: () => client,
                useMutation: () => ({ mutateAsync: (fn) => fn() }),
              }
            : name.includes("assistantService")
              ? svc
              : name.includes("assistantData")
                ? models
                : name.includes("aiTransport")
                  ? transport
                  : name.includes("aiDailyUsage")
                    ? {
                        AI_DAILY_LIMIT: 3,
                        dailyUsage: async (_id, increment) =>
                          increment ? ++used : used,
                      }
                    : { getErrorMessage: (err) => err.message },
  );
  const render = () => {
    cursor = 0;
    const value = hook.useAssistantData();
    const pending = effects;
    effects = [];
    pending.forEach((fn) => fn());
    return value;
  };
  render();
  let state = render();
  state.select("c1");
  state = render();
  state.setDraft("Lunch 500");
  return {
    render,
    setAccount: (value) => {
      account = value;
    },
    used: () => used,
    invalidations,
  };
}
test("double Send has one financial request and one daily charge; history response is sole message source", async () => {
  let release,
    calls = 0;
  const wait = new Promise((resolve) => {
    release = resolve;
  });
  const h = hookHarness(async (body, guard, ctx) => {
    calls++;
    await wait;
    guard();
    ctx.setHistory(
      models.aiHistory(
        raw([{ ...block("Saved"), messageId: body.messageId }]),
        "A",
      ),
    );
  });
  const state = h.render();
  const first = state.send();
  await Promise.resolve();
  const second = state.send();
  release();
  await Promise.all([first, second]);
  assert.equal(calls, 1);
  assert.equal(h.used(), 1);
  assert.equal(h.render().chat.messages.length, 2);
});
test("timeout reconciles history and blocks blind replay until matching saved message is verified", async () => {
  let calls = 0;
  const h = hookHarness(async () => {
    calls++;
    throw Error("timeout");
  });
  await h.render().send();
  const state = h.render();
  assert.ok(state.uncertain);
  assert.match(state.error, /may have been saved/);
  await state.send();
  assert.equal(calls, 1);
  await h.render().verify();
  assert.ok(h.render().uncertain);
  assert.match(h.render().error, /unknown/);
  h.render().select();
  assert.equal(h.render().uncertain, undefined);
  h.render().select("c1");
  assert.ok(
    h.render().uncertain,
    "switching chats must not clear an unresolved result",
  );
});
test("account changes while agent is pending cannot append history, clear another draft or invalidate its cache", async () => {
  let release;
  const wait = new Promise((resolve) => {
    release = resolve;
  });
  const h = hookHarness(async (_body, guard) => {
    await wait;
    guard();
  });
  const pending = h.render().send();
  await Promise.resolve();
  h.setAccount("B");
  h.render();
  release();
  await pending;
  assert.equal(h.render().uncertain, undefined);
  assert.equal(h.invalidations.length, 0);
});
test("shared interceptor refuses arbitrary origins and strips auth from image upload", async () => {
  let onRequest,
    onError,
    reads = 0,
    refreshes = 0;
  const instance = Object.assign(async (config) => config, {
    interceptors: {
      request: {
        use: (fn) => {
          onRequest = fn;
        },
      },
      response: {
        use: (_ok, fail) => {
          onError = fail;
        },
      },
    },
  });
  const axios = {
    create: () => instance,
    post: async () => {
      refreshes++;
      return {};
    },
  };
  load(
    "utils/api.ts",
    (name) =>
      name === "axios"
        ? { default: axios }
        : name === "expo-secure-store"
          ? {
              getItemAsync: async () => {
                reads++;
                return "test-token";
              },
            }
          : name.endsWith("aiTransport")
            ? transport
            : { default: {} },
    {
      process: {
        env: {
          EXPO_PUBLIC_API_URL: "https://api.test/api/v1",
          EXPO_PUBLIC_AGENT_URL: "https://agent.test",
        },
      },
    },
  );
  const config = (url) => ({
    url,
    baseURL: "https://api.test/api/v1",
    headers: {
      Authorization: "old",
      delete(key) {
        delete this[key];
      },
    },
  });
  await assert.rejects(onRequest(config("https://evil.test/ai")), /Untrusted/);
  assert.equal(reads, 0);
  const upload = await onRequest({
    ...config("https://agent.test/api/v1/upload"),
    skipSessionAuth: true,
  });
  assert.equal(upload.headers.Authorization, undefined);
  assert.equal(reads, 0);
  const protectedCall = await onRequest(config("/ai/all-chats"));
  assert.equal(protectedCall.headers.Authorization, "Bearer test-token");
  const error = {
    config: { ...protectedCall, noAuthReplay: true },
    response: { status: 401 },
  };
  await assert.rejects(onError(error), (value) => value === error);
  assert.equal(refreshes, 0);
});
test("shared interceptor rechecks account after asynchronous token lookup, before dispatch", async () => {
  let request,
    checks = 0;
  const instance = {
    interceptors: {
      request: {
        use: (fn) => {
          request = fn;
        },
      },
      response: { use() {} },
    },
  };
  load(
    "utils/api.ts",
    (name) =>
      name === "axios"
        ? { default: { create: () => instance } }
        : name === "expo-secure-store"
          ? { getItemAsync: async () => "token" }
          : name.endsWith("aiTransport")
            ? transport
            : { default: {} },
    { process: { env: { EXPO_PUBLIC_API_URL: "https://api.test/api/v1" } } },
  );
  await assert.rejects(
    request({
      url: "/ai/save-chat",
      baseURL: "https://api.test/api/v1",
      headers: {},
      sessionGuard: () => {
        if (++checks === 2) throw Error("Account switched");
      },
    }),
    /Account switched/,
  );
});

const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
function voiceHarness({
  permission = true,
  prepare = async () => {},
  transcribe = async () => "Lunch 50",
} = {}) {
  let appStateListener;
  const appState = {
    currentState: "active",
    addEventListener: (_event, listener) => {
      appStateListener = listener;
      return { remove() {} };
    },
  };
  const effects = [],
    counts = {
      prepare: 0,
      record: 0,
      stop: 0,
      deleted: 0,
      transcript: "",
      cancelled: 0,
    };
  const recorder = {
    uri: "file:///voice.m4a",
    async prepareToRecordAsync() {
      counts.prepare++;
      await prepare();
    },
    record() {
      counts.record++;
    },
    async stop() {
      counts.stop++;
    },
  };
  const runtime = {
    jsx: (type, props) => ({ type, props }),
    jsxs: (type, props) => ({ type, props }),
  };
  const audio = {
    useAudioRecorder: () => recorder,
    useAudioRecorderState: () => ({ durationMillis: 0 }),
    RecordingPresets: { HIGH_QUALITY: {} },
    AudioModule: {
      requestRecordingPermissionsAsync: async () => ({
        granted:
          typeof permission === "function" ? await permission() : permission,
        canAskAgain: true,
      }),
    },
    setAudioModeAsync: async () => {},
  };
  const component = load("components/Assistant/VoiceRecorder.tsx", (name) =>
    name === "expo-audio"
      ? audio
      : name === "expo-file-system"
        ? {
            File: class {
              delete() {
                counts.deleted++;
              }
            },
          }
        : name === "react"
          ? {
              useRef: (current) => ({ current }),
              useState: (initial) => [initial, () => {}],
              useEffect: (fn) => effects.push(fn),
            }
          : name === "react/jsx-runtime"
            ? runtime
            : name === "react-native"
              ? {
                  AppState: appState,
                }
              : name.includes("assistantService")
                ? { transcribeAiAudio: transcribe }
                : name.includes("errrorHandler")
                  ? { getErrorMessage: (err) => err.message }
                  : { default: "Pressable" },
  );
  const tree = component.default({
    guard() {},
    onCancel: () => {
      counts.cancelled++;
    },
    onTranscribed: (text) => {
      counts.transcript = text;
    },
  });
  const cleanups = effects.map((fn) => fn());
  const buttons = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (node.props?.onPress) buttons.push(node);
    for (const child of [node.props?.children].flat()) visit(child);
  }
  visit(tree);
  return {
    counts,
    cleanup: () => cleanups.forEach((fn) => fn?.()),
    send: () => buttons.at(-1).props.onPress(),
    appState: (state) => {
      appState.currentState = state;
      appStateListener(state);
    },
  };
}
test("mic permission denial never prepares or starts a recording", async () => {
  const h = voiceHarness({ permission: false });
  await flush();
  assert.equal(h.counts.prepare, 0);
  assert.equal(h.counts.record, 0);
  h.cleanup();
});
test("iOS permission-dialog inactivity does not cancel first-use; actual recording interruption stops it", async () => {
  let release;
  const permission = new Promise((resolve) => {
    release = resolve;
  });
  const h = voiceHarness({ permission: () => permission });
  h.appState("inactive");
  assert.equal(h.counts.cancelled, 0);
  h.appState("active");
  release(true);
  await flush();
  assert.equal(h.counts.record, 1);
  h.appState("inactive");
  await flush();
  assert.equal(h.counts.cancelled, 1);
  assert.equal(h.counts.stop, 1);
  h.cleanup();
});
test("Android permission background waits for active; later real background cancels", async () => {
  let release;
  const permission = new Promise((resolve) => {
    release = resolve;
  });
  const h = voiceHarness({ permission: () => permission });
  h.appState("background");
  release(true);
  await flush();
  assert.equal(h.counts.cancelled, 0);
  assert.equal(h.counts.record, 0);
  h.appState("active");
  await flush();
  assert.equal(h.counts.record, 1);
  h.appState("background");
  await flush();
  assert.equal(h.counts.cancelled, 1);
  assert.equal(h.counts.stop, 1);
  h.cleanup();
});
test("closing panel while permission resume is pending never starts recording", async () => {
  let release;
  const permission = new Promise((resolve) => {
    release = resolve;
  });
  const h = voiceHarness({ permission: () => permission });
  h.appState("background");
  release(true);
  await flush();
  h.cleanup();
  h.appState("active");
  await flush();
  assert.equal(h.counts.prepare, 0);
  assert.equal(h.counts.record, 0);
});
test("closing mic while preparation is pending stops the prepared recorder without ever recording", async () => {
  let release;
  const wait = new Promise((resolve) => {
    release = resolve;
  });
  const h = voiceHarness({ prepare: () => wait });
  await flush();
  assert.equal(h.counts.prepare, 1);
  h.cleanup();
  release();
  await flush();
  assert.equal(h.counts.record, 0);
  assert.equal(h.counts.stop, 1);
  assert.ok(h.counts.deleted > 0);
});
test("recording stop/transcript populates composer once; late transcript after cancel is ignored", async () => {
  const h = voiceHarness();
  await flush();
  assert.equal(h.counts.record, 1);
  h.send();
  await flush();
  assert.equal(h.counts.transcript, "Lunch 50");
  h.cleanup();
  let release;
  const wait = new Promise((resolve) => {
    release = resolve;
  });
  const cancelled = voiceHarness({ transcribe: () => wait });
  await flush();
  cancelled.send();
  await flush();
  cancelled.cleanup();
  release("late transcript");
  await flush();
  assert.equal(cancelled.counts.transcript, "");
});
