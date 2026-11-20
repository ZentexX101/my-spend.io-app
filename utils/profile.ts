// Native input normalization and timezone metadata; country selection never rewrites an existing phone/timezone.
import zonesByCountry from "country-data-list/data/timezones";
export function normalizeProfilePhone(value: string) {
  const text = value.trim().replace(/[\s()-]/g, "");
  if (!text) return "";
  const phone = text.startsWith("00") ? "+" + text.slice(2) : text;
  if (!/^\+[1-9]\d{6,14}$/.test(phone))
    throw Error(
      "Use a full phone number with + and country code, or leave it empty.",
    );
  return phone;
}
export function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format();
    return !!value;
  } catch {
    return false;
  }
}
export function timeZoneOptions(saved: string) {
  return [...new Set(["UTC", saved, ...Object.values(zonesByCountry).flat()])]
    .filter(isTimeZone)
    .sort()
    .map((value) => ({ value, label: value }));
}
