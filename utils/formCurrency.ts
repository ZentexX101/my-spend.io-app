import { getSafeSymbolFromCurrency } from "country-data-list";

// Presentation only. Currency is never inserted into the actual numeric input value.
export function formCurrency(currency?: string | null) {
  const code = currency?.trim().toUpperCase() || "";
  if (!/^[A-Z]{3}$/.test(code)) return { prefix: "", placeholder: "0" };
  const symbol = getSafeSymbolFromCurrency(code) || code;
  const prefix = symbol === code ? `${code} ` : symbol;
  return { prefix, placeholder: `${prefix}0` };
}
