export function clone<T>(value: T): T {
  return typeof structuredClone === "function"
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

export function matchesSearch(values: unknown[], query: string) {
  const normalizedQuery = String(query ?? "").trim().toLowerCase();
  if (!normalizedQuery) return true;

  return values.some((value) =>
    String(value ?? "").toLowerCase().includes(normalizedQuery),
  );
}

export function uniqueValues(values: string[] = []) {
  return [
    ...new Set(
      values.map((value) => String(value ?? "").trim()).filter(Boolean),
    ),
  ];
}

export function toLatinDigits(value: unknown) {
  const map: Record<string, string> = {
    "۰": "0",
    "۱": "1",
    "۲": "2",
    "۳": "3",
    "۴": "4",
    "۵": "5",
    "۶": "6",
    "۷": "7",
    "۸": "8",
    "۹": "9",
    "٠": "0",
    "١": "1",
    "٢": "2",
    "٣": "3",
    "٤": "4",
    "٥": "5",
    "٦": "6",
    "٧": "7",
    "٨": "8",
    "٩": "9",
  };

  return String(value ?? "").replace(/[۰-۹٠-٩]/g, (digit) => map[digit]);
}

export function parseNumber(value: unknown) {
  const normalized = toLatinDigits(value).replace(/,/g, "").replace(/[^\d.-]/g, "");
  return Number(normalized) || 0;
}
