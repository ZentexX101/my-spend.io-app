// Financial isolation, history invariants and grouping arithmetic for the local UI model.
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const source = fs.readFileSync(
  path.join(__dirname, "../utils/assistantPreview.ts"),
  "utf8",
);
const output = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;
const exported = {};
vm.runInNewContext(output, { exports: exported });
const {
  initialChatState,
  createPreviewChat,
  chatReducer,
  exampleMessage,
  sumRecords,
  groupRecords,
} = exported;
const plain = (value) => JSON.parse(JSON.stringify(value));

test("chat switching retains each draft and attachment without cross-chat leakage", () => {
  let state = initialChatState();
  const first = state.activeId;
  state = chatReducer(state, { type: "draft", value: "unfinished expense" });
  state = chatReducer(state, {
    type: "attachment",
    chatId: first,
    value: { uri: "file://local", name: "receipt" },
  });
  state = chatReducer(state, { type: "new", chat: createPreviewChat() });
  assert.equal(state.chats[0].draft, "");
  assert.equal(state.chats[0].attachment, undefined);
  state = chatReducer(state, { type: "select", id: first });
  const selected = state.chats.find((chat) => chat.id === state.activeId);
  assert.equal(selected.draft, "unfinished expense");
  assert.equal(selected.attachment.name, "receipt");
});
test("deleting active/last chat always leaves a valid active conversation", () => {
  let state = initialChatState();
  const old = state.activeId;
  state = chatReducer(state, {
    type: "delete",
    id: old,
    fallback: createPreviewChat(),
  });
  assert.equal(state.chats.length, 1);
  assert.notEqual(state.activeId, old);
  assert.ok(state.chats.some((chat) => chat.id === state.activeId));
});
test("deleting inactive chat preserves active history", () => {
  let state = initialChatState();
  const old = state.activeId;
  state = chatReducer(state, { type: "new", chat: createPreviewChat() });
  const active = state.activeId;
  state = chatReducer(state, {
    type: "delete",
    id: old,
    fallback: createPreviewChat(),
  });
  assert.equal(state.activeId, active);
});
test("rename trims whitespace and rejects empty names; invalid selection is ignored", () => {
  const state = initialChatState();
  assert.equal(
    chatReducer(state, { type: "rename", id: state.activeId, name: "  " }),
    state,
  );
  assert.equal(chatReducer(state, { type: "select", id: "missing" }), state);
  const next = chatReducer(state, {
    type: "rename",
    id: state.activeId,
    name: "  Food  ",
  });
  assert.equal(next.chats[0].name, "Food");
  assert.equal(state.chats[0].name, "New chat");
});
test("opening examples preserves a draft; sending consumes only current chat draft", () => {
  let state = chatReducer(initialChatState(), {
    type: "draft",
    value: "unsent",
  });
  state = chatReducer(state, {
    type: "append",
    messages: [exampleMessage("single")],
    preserveDraft: true,
  });
  assert.equal(state.chats[0].draft, "unsent");
  state = chatReducer(state, {
    type: "append",
    messages: [{ id: "sent", role: "user", text: "unsent", time: 1 }],
  });
  assert.equal(state.chats[0].draft, "");
});
test("local editing updates only the selected message, and never mutates the original fixture", () => {
  const first = exampleMessage("single"),
    second = exampleMessage("single");
  let state = chatReducer(initialChatState(), {
    type: "append",
    messages: [first, second],
  });
  const before = JSON.stringify(state);
  state = chatReducer(state, {
    type: "update-message",
    id: first.id,
    patch: { id: "forged", records: [{ ...first.records[0], amount: 150 }] },
  });
  assert.equal(first.records[0].amount, 100);
  assert.equal(state.chats[0].messages[1].records[0].amount, 100);
  assert.equal(state.chats[0].messages[0].records[0].amount, 150);
  assert.equal(state.chats[0].messages[0].id, first.id);
  assert.notEqual(JSON.stringify(state), before);
});
test("Single, Multiple and Segment totals agree with seven coherent sample items", () => {
  const message = exampleMessage("grouped");
  const copy = JSON.stringify(message.records);
  assert.equal(sumRecords(message.records), 20330);
  const groups = groupRecords(message.records);
  assert.deepEqual(
    plain(groups.map((group) => group.total)),
    [220, 20000, 110],
  );
  assert.equal(
    groups.reduce((sum, group) => sum + group.total, 0),
    20330,
  );
  assert.equal(JSON.stringify(message.records), copy);
  assert.equal(sumRecords([]), 0);
  assert.deepEqual(plain(groupRecords([])), []);
});
test("conditional modes and fixture identities stay independent", () => {
  assert.deepEqual(plain(exampleMessage("multiple").availableModes), [
    "single",
    "multiple",
  ]);
  assert.deepEqual(plain(exampleMessage("grouped").availableModes), [
    "single",
    "multiple",
    "segment",
  ]);
  const one = exampleMessage("single"),
    two = exampleMessage("single");
  assert.notEqual(one.id, two.id);
  assert.notEqual(one.records[0].id, two.records[0].id);
});
test("currency arithmetic preserves decimals", () => {
  assert.equal(sumRecords([{ amount: 0.1 }, { amount: 0.2 }]), 0.3);
});
