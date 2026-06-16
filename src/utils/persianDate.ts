export function toEnglishDigits(value: string | number | null | undefined) {
  return String(value ?? "").replace(/[۰-۹]/g, (digit) =>
    String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)),
  );
}

export function isValidPersianDateInput(value: string | null | undefined) {
  const normalized = toEnglishDigits(value).trim();
  if (!normalized) {
    return { isValid: false, error: "تاریخ الزامی است." };
  }

  if (!/^\d{4}\/\d{2}\/\d{2}$/.test(normalized)) {
    return { isValid: false, error: "فرمت تاریخ اشتباه است." };
  }

  const [yearText, monthText, dayText] = normalized.split("/");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);

  if (year < 1300 || year > 1599 || month < 1 || month > 12) {
    return { isValid: false, error: "تاریخ وارد شده اشتباه است." };
  }

  const maxDay = month <= 6 ? 31 : 30;
  if (day < 1 || day > maxDay) {
    return { isValid: false, error: "تاریخ وارد شده اشتباه است." };
  }

  return { isValid: true, error: "" };
}
