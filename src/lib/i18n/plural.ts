export function formatPluralCount(
  count: number,
  singular: string,
  plural: string,
  locale = "en-US"
): string {
  const pluralRule = new Intl.PluralRules(locale).select(count);
  const formattedCount = new Intl.NumberFormat(locale).format(count);
  const label = pluralRule === "one" ? singular : plural;
  return `${formattedCount} ${label}`;
}
