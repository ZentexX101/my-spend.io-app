import { countries, getSafeSymbolFromCurrency } from "country-data-list";
import timezonesByCountry from "country-data-list/data/timezones";

export interface CountryOption {
  label: string;
  value: string;
  countryCode: string;
  phoneCode: string;
  currencyCode: string;
  currencySymbol: string;
  timeZone: string;
}

export const COUNTRIES: CountryOption[] = countries.all
  // Keeps only countries with usable currency and phone-code data.
  .filter(
    (country) =>
      country.currencies.length > 0 && country.countryCallingCodes.length > 0,
  )
  .map((country) => {
    const currencyCode = country.currencies[0];

    const countryTimeZones =
      timezonesByCountry[country.alpha2 as keyof typeof timezonesByCountry] ??
      [];

    return {
      label: country.name,
      value: country.name,
      countryCode: country.alpha2,
      phoneCode: country.countryCallingCodes[0],
      currencyCode,
      currencySymbol: getSafeSymbolFromCurrency(currencyCode),
      // Some countries have multiple timezones; use the primary one for onboarding.
      timeZone: countryTimeZones[0] ?? "UTC",
    };
  })
  .sort((firstCountry, secondCountry) =>
    firstCountry.label.localeCompare(secondCountry.label),
  );
