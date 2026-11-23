const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
function load(file, mock) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    { exports, require: mock, Date, Intl, __DEV__: false },
  );
  return exports;
}
const income = {
  kind: "Income",
  entry: {
    id: "I1",
    amount: -12.5,
    date: "2026-11-23",
    source: { name: "<script>&" },
    paymentMethod: "Cash",
    notes: "Long\nnotes",
  },
};
function pdfHarness({
  result = "saved",
  afterPrint = () => {},
  saveError = false,
} = {}) {
  const calls = [];
  const pdf = load("utils/detailPdf.ts", (name) => {
    if (name === "./money") return load("utils/money.ts", require);
    if (name === "./exportFile")
      return {
        exportFile: async (uri, name, mime, check) => {
          check();
          calls.push(["save", uri, name, mime]);
          if (saveError) throw Error("Disk failed");
          return result;
        },
      };
    if (name === "expo-print")
      return {
        printToFileAsync: async (options) => {
          calls.push(["print", options.html]);
          afterPrint();
          return { uri: "file:///details.pdf" };
        },
      };
    if (name === "expo-file-system/legacy")
      return { deleteAsync: async (uri) => calls.push(["delete", uri]) };
    throw Error(name);
  });
  return { pdf, calls };
}
test("five typed PDFs preserve money, dates, text and escaping without inventing zero interest/installments", () => {
  const { pdf } = pdfHarness();
  const html = pdf.detailPdfHtml(income, "BDT");
  assert.ok(html.includes("৳"));
  assert.ok(html.includes("12.50"));
  assert.ok(html.includes("&lt;script&gt;&amp;"));
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("2026-11-23"));
  assert.ok(html.includes("MySpend.io"));
  const records = [
    {
      kind: "Expense",
      entry: {
        id: "E1",
        name: "Rent",
        amount: 200,
        date: "2026-11-23",
        category: { name: "Housing" },
        event: "Regular",
        paymentMethod: "Cash",
        notes: "",
        transactionId: "",
      },
    },
    {
      kind: "Product",
      entry: {
        id: "P1",
        name: "Phone",
        price: 500,
        category: { name: "Electronics" },
        shopDetails: "Shop",
        paymentMethod: "Cash",
        warrantyStartDate: "2026-01-01",
        warrantyEndDate: "2027-01-01",
      },
    },
    {
      kind: "Loan",
      entry: {
        id: "L1",
        loanName: "Study",
        loanType: "interest",
        totalLoanAmount: 100,
        installmentCycle: "monthly",
        nextPaymentDate: "2026-12-01",
        endDate: "2027-01-01",
      },
    },
    {
      kind: "Subscription",
      entry: {
        id: "S1",
        serviceName: "Cloud",
        amount: 10,
        category: { name: "Storage" },
        billingFrequency: "monthly",
        startDate: "2026-01-01",
        nextBillingDate: "2026-12-01",
        endDate: "2027-01-01",
        paymentMethod: "Cash",
      },
    },
  ];
  for (const record of records)
    assert.ok(pdf.detailPdfHtml(record, "BDT").includes(record.entry.id));
  const rows = pdf.detailPdfRows(records[2], "USD");
  assert.equal(rows.find(([label]) => label === "Interest percentage")[1], "—");
});
test("native PDF bytes are exported with PDF MIME/name, picker cancel is not saving and generated file is cleaned", async () => {
  const h = pdfHarness({ result: "cancelled" });
  assert.equal(
    await h.pdf.exportDetailPdf(income, "BDT", () => {}),
    "cancelled",
  );
  assert.deepEqual(
    h.calls.find((call) => call[0] === "save"),
    ["save", "file:///details.pdf", "Income_I1.pdf", "application/pdf"],
  );
  assert.deepEqual(h.calls.at(-1), ["delete", "file:///details.pdf"]);
});
test("account/blur invalidation after native printing prevents file export and still cleans; save failures propagate", async () => {
  let current = true;
  let h = pdfHarness({
    afterPrint: () => {
      current = false;
    },
  });
  await assert.rejects(
    h.pdf.exportDetailPdf(income, "USD", () => {
      if (!current) throw Error("Changed");
    }),
    /Changed/,
  );
  assert.equal(
    h.calls.some((call) => call[0] === "save"),
    false,
  );
  assert.equal(h.calls.at(-1)[0], "delete");
  h = pdfHarness({ saveError: true });
  await assert.rejects(
    h.pdf.exportDetailPdf(income, "USD", () => {}),
    /Disk failed/,
  );
  assert.equal(h.calls.at(-1)[0], "delete");
});

const jsx = (type, props) => ({ type, props });
test("PDF button blocks duplicate presses and discards old-account completion without a success dialog", async () => {
  const slots = [];
  let cursor = 0,
    account = "A",
    resolve,
    calls = 0;
  const alerts = [];
  const hooks = {
    useRef: (value) =>
      slots[cursor++] ?? (slots[cursor - 1] = { current: value }),
    useState: (value) => {
      const i = cursor++;
      slots[i] ??= { value };
      return [
        slots[i].value,
        (next) => {
          slots[i].value = next;
        },
      ];
    },
    useEffect: () => {},
  };
  const Button = load("components/Transactions/DetailPdfButton.tsx", (name) => {
    if (name === "react") return hooks;
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (name.endsWith("AuthContexProvider"))
      return {
        useAuth: () => ({
          user: { userId: account, currency: "BDT" },
          userToken: account,
        }),
      };
    if (name === "@react-navigation/native")
      return { useIsFocused: () => true };
    if (name.endsWith("useAlertDialog"))
      return {
        useAlertDialog: () => ({
          showInfo: () => alerts.push("saved"),
          showError: () => alerts.push("error"),
        }),
      };
    if (name.endsWith("detailPdf"))
      return {
        exportDetailPdf: async (_record, _currency, check) => {
          calls++;
          await new Promise((done) => {
            resolve = done;
          });
          check();
          return "saved";
        },
      };
    return { default: name.endsWith("DownloadSkeleton") ? "download-placeholder" : "button" };
  }).default;
  const render = (loading = false) => {
    cursor = 0;
    return Button({ record: income, loading });
  };
  assert.equal(render(true).type, "download-placeholder");
  let button = render();
  button.props.onPressFunc();
  button.props.onPressFunc();
  assert.equal(calls, 1);
  account = "B";
  render();
  resolve();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(alerts, []);
  button = render();
  assert.equal(button.props.condition, false);
});
const react = {
  useState: (value) => [
    typeof value === "function" ? value() : value,
    () => {},
  ],
  useRef: (value) => ({ current: value }),
  useMemo: (fn) => fn(),
  useEffect: () => {},
};
const nodes = (node) =>
  !node
    ? []
    : Array.isArray(node)
      ? node.flatMap(nodes)
      : typeof node === "object"
        ? [node, ...nodes(node.props.children)]
        : [];
test("Warranty summary remains visible/clickable with valid data before any native measurement or document load callback", () => {
  const entry = {
    id: "P1",
    name: "Phone",
    documents: {},
    alert: { kind: null },
  };
  const Product = load(
    "components/Product/ProductDetailsScreen.tsx",
    (name) => {
      if (name === "react") return react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "react-native")
        return {
          View: "view",
          Text: "text",
          useWindowDimensions: () => ({ width: 320, fontScale: 1.5 }),
        };
      if (name === "react-native-reanimated")
        return {
          default: { ScrollView: "scroll" },
          useSharedValue: () => ({ value: 0 }),
          useAnimatedScrollHandler: () => () => {},
        };
      if (name === "@react-navigation/native")
        return { useIsFocused: () => true };
      if (name.endsWith("useScreenRefresh"))
        return { default: () => ({ fetching: false }) };
      if (name.endsWith("useAlertDialog"))
        return { useAlertDialog: () => ({}) };
      if (name.endsWith("/product"))
        return { productEntryToDraft: () => ({ name: "Phone" }) };
      if (name.endsWith("ProductDocumentPreviews"))
        return { default: "documents", PRODUCT_DOCUMENT_LABELS: [] };
      return {
        default: name.endsWith("ProductSummary") ? "summary" : "component",
      };
    },
  ).default;
  const tree = nodes(Product({ entry }));
  assert.ok(
    tree.some(
      (node) => node.type === "summary" && node.props.draft.name === "Phone",
    ),
  );
  const scroll = tree.find((node) => node.type === "scroll");
  assert.notEqual(scroll.props.pointerEvents, "none");
  assert.notEqual(scroll.props.style?.opacity, 0);
});

test("all five cold details routes render the shared loading shell instead of a top-level Back button", () => {
  for (const kind of ["income", "expense", "product", "loan", "subscription"]) {
    const namePart = kind.charAt(0).toUpperCase() + kind.slice(1);
    const Route = load(
      `components/Transactions/details/${namePart}DetailsContent.tsx`,
      (name) => {
        if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
        if (name === "expo-router")
          return {
            useRouter: () => ({}),
            useLocalSearchParams: () => ({ id: "R1" }),
          };
        if (name === "@react-navigation/native")
          return { useIsFocused: () => true };
        if (name === "react-native-safe-area-context")
          return { useSafeAreaInsets: () => ({}) };
        if (name.endsWith("TransactionDetailsLoading"))
          return { default: "loading-shell" };
        if (name.endsWith("useExpensePreview"))
          return { useExpensePreview: () => ({ entries: [] }) };
        if (name.endsWith("CatalogProvider"))
          return { useCatalogOptions: () => [] };
        if (name.endsWith("useIncomeData"))
          return { useIncomeDetail: () => ({ isPending: true }) };
        if (name.endsWith("useExpenseData"))
          return { useExpenseDetail: () => ({ isPending: true }) };
        if (name.endsWith("useProductData"))
          return { useSavedProduct: () => ({ loading: true }) };
        if (name.endsWith("useLoanData"))
          return { useSavedLoan: () => ({ loading: true }) };
        if (name.endsWith("useSubscriptionData"))
          return { useSavedSubscription: () => ({ loading: true }) };
        return {};
      },
    ).default;
    const result = Route();
    assert.equal(result.type, "loading-shell", kind);
    assert.equal(result.props.loading, true);
    assert.equal(typeof result.props.onBack, "function");
  }
});
