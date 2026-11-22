import { getSafeSymbolFromCurrency } from "country-data-list";

// Keep Intl's grouping, minor units and signs while using the account's symbol.
export function createMoneyFormatter(currency = "USD", compact = false) {
  let code = currency.trim().toUpperCase() || "USD";
  const options: Intl.NumberFormatOptions = compact
    ? { notation: "compact", maximumFractionDigits: 1 }
    : {};
  let formatter: Intl.NumberFormat;
  try {
    formatter = new Intl.NumberFormat("en-US", {
      ...options,
      style: "currency",
      currency: code,
    });
  } catch {
    code = "USD";
    formatter = new Intl.NumberFormat("en-US", {
      ...options,
      style: "currency",
      currency: code,
    });
  }
  const symbol = getSafeSymbolFromCurrency(code) || code;
  return (amount: number) =>
    formatter.formatToParts(amount).map((part) =>
      part.type === "currency" ? symbol : part.value,
    ).join("");
}
