// Temporary development-only entry diagnostics; no data values or loading gates.
type ReportModule = "ExpenseReportPage" | "ReportsScreen" | "ReportsRoute";
const evaluatedModules = new Set<ReportModule>();
let sequence = 0;
let current: {
  id: number;
  started: number;
  previous: number;
  milestones: Set<string>;
} | null = null;
const now = () => performance.now();

export function beginExpenseReportEntry() {
  if (!__DEV__) return;
  const started = now();
  current = { id: ++sequence, started, previous: started, milestones: new Set() };
  console.log(`[Expense report entry #${current.id}] Overview Report onPress: 0 ms`, {
    expensePageEvaluated: evaluatedModules.has("ExpenseReportPage"),
    reportsScreenEvaluated: evaluatedModules.has("ReportsScreen"),
    routeEvaluated: evaluatedModules.has("ReportsRoute"),
  });
}

export function getExpenseReportEntryId(): number | null {
  // Ignore abandoned old taps, without creating a timer or affecting navigation.
  if (!__DEV__ || !current || now() - current.started > 15000) return null;
  return current.id;
}

type ExpenseTimingDetails = { workMs: number } | { actualRenderMs: number; baseRenderMs: number };
export function markExpenseReportEntry(id: number | null, milestone: string, work?: ExpenseTimingDetails) {
  if (!__DEV__ || !current || id !== current.id || current.milestones.has(milestone)) return;
  const time = now();
  current.milestones.add(milestone);
  console.log(
    `[Expense report entry #${id}] ${milestone}: ${Math.round(time - current.started)} ms (+${Math.round(time - current.previous)} ms)`,
    ...(work ? [work] : []),
  );
  current.previous = time;
}

export function canProfileExpenseReport(id: number | null): boolean {
  return __DEV__ && id !== null && current?.id === id;
}

// Capture first mount and first update only; no per-frame or ongoing filter logs.
export function markExpenseSectionRender(id: number | null, section: string, phase: string, actualDuration: number, baseDuration: number) {
  if (!canProfileExpenseReport(id)) return;
  markExpenseReportEntry(id, `${section} React ${phase === "mount" ? "mount" : "first update"}`, {
    actualRenderMs: Math.round(actualDuration), baseRenderMs: Math.round(baseDuration),
  });
}

// Time pure work only once per entry; production calls the same calculation directly.
export function measureExpenseReportWork<T>(id: number | null, milestone: string, build: () => T): T {
  if (!__DEV__ || !current || id !== current.id || current.milestones.has(milestone)) return build();
  const started = now();
  const result = build();
  markExpenseReportEntry(id, milestone, { workMs: Math.round(now() - started) });
  return result;
}

export function noteExpenseReportModuleEvaluated(name: ReportModule) {
  if (!__DEV__) return;
  evaluatedModules.add(name);
  markExpenseReportEntry(getExpenseReportEntryId(), `module body evaluated: ${name}`);
}

export function endExpenseReportEntry(id: number | null) {
  if (!__DEV__ || !current || id !== current.id) return;
  markExpenseReportEntry(id, "Reports route unmounted");
  current = null;
}
