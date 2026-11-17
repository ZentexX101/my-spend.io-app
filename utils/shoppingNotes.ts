// Local note rules follow the website: an entered actual price is a LINE total, not unit price.
import { parseMoney, roundMoney } from "./budget";
export const NOTE_CATEGORIES = [
  "Shopping",
  "Grocery",
  "Personal",
  "Home",
  "Travel",
  "Work",
  "Other",
];
export const NOTE_UNITS = [
  "pcs",
  "kg",
  "g",
  "litre",
  "ml",
  "pack",
  "box",
  "bottle",
];
export const NOTE_STATUSES = [
  "active",
  "shopping",
  "completed",
  "archived",
] as const;
export type NoteStatus = (typeof NOTE_STATUSES)[number];
export type NoteItem = {
  id: string;
  name: string;
  quantity: string;
  unit: string;
  detail: string;
  estimated: string;
  actual: string;
  purchased: boolean;
};
export type ShoppingNote = {
  id: string;
  title: string;
  category: string;
  items: NoteItem[];
  status: NoteStatus;
  updatedAt: number;
};
let sequence = 0;
export const localId = () => `local-${Date.now()}-${++sequence}`;
export const emptyNoteItem = (): NoteItem => ({
  id: localId(),
  name: "",
  quantity: "1",
  unit: "pcs",
  detail: "",
  estimated: "",
  actual: "",
  purchased: false,
});
export const autoTitle = (items: NoteItem[]) =>
  items
    .map((row) => row.name.trim())
    .filter(Boolean)
    .join(", ");
export function normalizeItems(items: NoteItem[]) {
  if (!items.length) throw Error("Add at least one item.");
  const ids = new Set<string>();
  return items.map((row, index) => {
    if (!row.name.trim() || !row.id || ids.has(row.id))
      throw Error(`Item ${index + 1}: enter a name and use a unique item.`);
    ids.add(row.id);
    const quantity = parseMoney(row.quantity, true);
    if (row.estimated.trim()) parseMoney(row.estimated);
    if (row.actual.trim()) parseMoney(row.actual);
    return {
      ...row,
      name: row.name.trim(),
      quantity: String(quantity),
      unit: row.unit.trim() || "pcs",
      detail: row.detail.trim(),
      estimated: row.estimated.trim(),
      actual: row.actual.trim(),
      purchased: row.actual.trim() !== "" || row.purchased,
    };
  });
}
export function normalizeNote(note: ShoppingNote): ShoppingNote {
  const items = normalizeItems(note.items);
  if (!note.category.trim() || !NOTE_STATUSES.includes(note.status))
    throw Error("Choose a valid category/status.");
  if (note.status === "completed" && items.some((row) => !row.purchased))
    throw Error("Purchase every item before completing shopping.");
  return {
    ...note,
    title: note.title.trim() || autoTitle(items),
    category: note.category.trim(),
    items,
    updatedAt: Date.now(),
  };
}
export function noteTotals(items: NoteItem[]) {
  const number = (value: string) =>
    Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : 0;
  const purchased = items.filter((row) => row.purchased).length;
  return {
    count: items.length,
    purchased,
    progress: items.length ? Math.round((purchased / items.length) * 100) : 0,
    estimated: roundMoney(
      items.reduce(
        (sum, row) => sum + number(row.quantity) * number(row.estimated),
        0,
      ),
    ),
    actual: roundMoney(
      items.reduce(
        (sum, row) =>
          sum +
          (row.purchased
            ? row.actual.trim() !== ""
              ? number(row.actual)
              : number(row.quantity) * number(row.estimated)
            : 0),
        0,
      ),
    ),
  };
}
export function parseNoteText(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter(Boolean);
  const items: NoteItem[] = [],
    errors: string[] = [];
  if (!lines.length) errors.push("Write at least one item line.");
  lines.forEach((line, index) => {
    let values: string[];
    if (line.includes("|") || line.includes(","))
      values = line
        .split(line.includes("|") ? "|" : ",")
        .map((value) => value.trim());
    else {
      const match = line.match(
        /^(.+?)\s+(\d+(?:\.\d+)?)(?:\s+([A-Za-z]+))?(?:\s*-\s*(.*))?$/,
      );
      values = match ? match.slice(1) : [];
    }
    const [
      name = "",
      quantity = "",
      unit = "pcs",
      detail = "",
      estimated = "",
    ] = values;
    try {
      items.push(
        ...normalizeItems([
          {
            ...emptyNoteItem(),
            name,
            quantity,
            unit,
            detail: detail ?? "",
            estimated: estimated ?? "",
          },
        ]),
      );
    } catch {
      errors.push(
        `Line ${index + 1}: use Name | quantity | unit | detail | estimated unit price.`,
      );
    }
  });
  return { items, errors };
}
