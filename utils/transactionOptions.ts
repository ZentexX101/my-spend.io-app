// Builds preview shortcut/all sections without duplicating options or mutating input.
export function groupTransactionOptions<T extends { id: string; name: string }>(
  options: T[],
  preferredNames: string[],
  preferredTitle: string,
  allTitle: string,
) {
  const preferred = new Set(preferredNames.map((name) => name.toLowerCase()));
  const shortcuts = options.filter((option) =>
    preferred.has(option.name.toLowerCase()),
  );
  const remaining = options.filter(
    (option) => !preferred.has(option.name.toLowerCase()),
  );
  return [
    ...(shortcuts.length
      ? [
          {
            key: "preferred",
            title: preferredTitle,
            data: shortcuts,
            highlighted: true,
          },
        ]
      : []),
    { key: "all", title: allTitle, data: remaining, highlighted: false },
  ];
}
