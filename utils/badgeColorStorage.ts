import AsyncStorage from "@react-native-async-storage/async-storage";
import { CUSTOM_INITIAL_COLORS } from "@/utils/customInitial";

// Separate keys avoid lost updates when several badges first appear together.
const assignments = new Map<string, Promise<string>>();
export function badgeColorKey(owner: string, group: string, id: string) {
  return "myspend:badge-color:v1:" + JSON.stringify([owner, group, id]);
}

export function getBadgeColor(key: string): Promise<string> {
  const existing = assignments.get(key);
  if (existing) return existing;
  const pending = (async () => {
    const saved = await AsyncStorage.getItem(key);
    if (saved && CUSTOM_INITIAL_COLORS.some((color) => color === saved))
      return saved;
    const color =
      CUSTOM_INITIAL_COLORS[
        Math.floor(Math.random() * CUSTOM_INITIAL_COLORS.length)
      ];
    // Do not display a new assignment before it has been saved successfully.
    await AsyncStorage.setItem(key, color);
    return color;
  })();
  assignments.set(key, pending);
  void pending.catch(() => {
    if (assignments.get(key) === pending) assignments.delete(key);
  });
  return pending;
}
