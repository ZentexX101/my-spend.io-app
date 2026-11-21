// Page membership/window helpers never fetch or reorder a partial server page.
export const LOG_PAGE_SIZE = 10;
export const pageCount = (total: number, size: number) =>
  Math.max(
    1,
    Math.ceil(
      (Number.isFinite(total) ? Math.max(0, total) : 0) /
        (Number.isFinite(size) ? Math.max(1, size) : 1),
    ),
  );
export const clampPage = (page: number, totalPages: number) =>
  Math.max(
    1,
    Math.min(
      Number.isFinite(page) ? Math.trunc(page) || 1 : 1,
      Number.isFinite(totalPages) ? Math.max(1, Math.trunc(totalPages)) : 1,
    ),
  );
export function pageWindow(
  current: number,
  total: number,
  compact = false,
): (number | string)[] {
  total = Number.isFinite(total) ? Math.max(1, Math.trunc(total)) : 1;
  current = clampPage(current, total);
  const numbers = new Set([1, total, current]);
  if (!compact) {
    if (current > 1) numbers.add(current - 1);
    if (current < total) numbers.add(current + 1);
  }
  const result: (number | string)[] = [];
  const sorted = [...numbers].sort((a, b) => a - b);
  sorted.forEach((value, index) => {
    const previous = sorted[index - 1];
    if (previous && value - previous > 1) result.push(`gap-${previous}`);
    result.push(value);
  });
  return result;
}
export function pageBackTarget(
  page: number,
  overlay: boolean,
  keyboard: boolean,
) {
  if (overlay) return "overlay";
  if (keyboard) return "keyboard";
  return page > 1 ? page - 1 : null;
}
