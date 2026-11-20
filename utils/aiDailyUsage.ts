import AsyncStorage from "@react-native-async-storage/async-storage";
// Website-equivalent local UX allowance. It is not a server quota or entitlement.
const KEY = "mySpendAiDailyChatUsage";
export const AI_DAILY_LIMIT = 3;
let queue: Promise<unknown> = Promise.resolve();
const memory: Record<string, number> = {};
export function usageKey(account: string, date = new Date()) {
  return `${account}:${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function dailyUsage(
  account: string,
  increment = false,
  date = new Date(),
) {
  const operation = queue.then(async () => {
    const key = usageKey(account, date);
    let saved: Record<string, number> = {};
    try {
      const parsed = JSON.parse((await AsyncStorage.getItem(KEY)) || "{}");
      if (parsed && !Array.isArray(parsed) && typeof parsed === "object")
        saved = parsed;
    } catch {
      /* In-memory allowance survives storage errors during this run. */
    }
    const used = Math.min(
      AI_DAILY_LIMIT,
      Math.max(0, Number(saved[key]) || 0, memory[key] || 0) +
        (increment ? 1 : 0),
    );
    memory[key] = used;
    if (increment) {
      saved[key] = used;
      // Bound old account/day entries instead of accumulating a permanent usage history.
      saved = Object.fromEntries(Object.entries(saved).slice(-60));
      try {
        await AsyncStorage.setItem(KEY, JSON.stringify(saved));
      } catch {
        /* Not server enforcement; do not block a completed send. */
      }
    }
    return used;
  });
  queue = operation.catch(() => undefined);
  return operation;
}
