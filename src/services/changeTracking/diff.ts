import type { FieldChange, FieldValueType } from "./schema";

const IGNORED_PATHS = ["accessAudit", "auditLogs", "auditSnapshots", "changeTracking", "userLoginEvents", "userSessions"];
const HEAVY_VALUE_PATTERN = /(attachment|attachments|base64|dataUrl|screenshot|screenshots)/i;

function isIgnoredPath(path: string) {
  return IGNORED_PATHS.some((segment) => path === segment || path.startsWith(`${segment}.`));
}

function formatSegment(segment: string) {
  return segment
    .replace(/\[(\d+)\]/g, " $1")
    .replace(/\./g, " / ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
}

function valueType(value: unknown): FieldValueType {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (value instanceof Date) return "date";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  if (typeof value === "string") return "string";
  if (value && typeof value === "object") return "object";
  return "unknown";
}

function normalizeValue(value: unknown) {
  if (typeof value === "undefined") return undefined;
  if (typeof value === "function") return "[Function]";
  return value;
}

function displayValue(path: string, value: unknown) {
  if (typeof value === "undefined") return "-";
  if (value === null) return "null";
  if (HEAVY_VALUE_PATTERN.test(path)) return "[large value omitted]";
  if (typeof value === "number") return value.toLocaleString("en-US");
  if (typeof value === "string") return value.length > 180 ? `${value.slice(0, 177)}...` : value;
  if (typeof value === "boolean") return value ? "true" : "false";
  try {
    const serialized = JSON.stringify(value);
    return serialized.length > 180 ? `${serialized.slice(0, 177)}...` : serialized;
  } catch {
    return String(value);
  }
}

function isObject(value: unknown) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function changed(previousValue: unknown, nextValue: unknown) {
  return JSON.stringify(normalizeValue(previousValue)) !== JSON.stringify(normalizeValue(nextValue));
}

function walk(previousValue: unknown, nextValue: unknown, path: string, changes: FieldChange[]) {
  if (isIgnoredPath(path)) return;

  const previousNormalized = normalizeValue(previousValue);
  const nextNormalized = normalizeValue(nextValue);
  if (!changed(previousNormalized, nextNormalized)) return;

  if (HEAVY_VALUE_PATTERN.test(path)) {
    changes.push({
      changeType: typeof previousNormalized === "undefined" ? "added" : typeof nextNormalized === "undefined" ? "removed" : "updated",
      dataType: valueType(nextNormalized ?? previousNormalized),
      displayNextValue: displayValue(path, nextNormalized),
      displayPreviousValue: displayValue(path, previousNormalized),
      fieldLabel: formatSegment(path),
      fieldPath: path,
      nextValue: "[large value omitted]",
      previousValue: "[large value omitted]",
    });
    return;
  }

  if (Array.isArray(previousNormalized) || Array.isArray(nextNormalized)) {
    const previousArray = Array.isArray(previousNormalized) ? previousNormalized : [];
    const nextArray = Array.isArray(nextNormalized) ? nextNormalized : [];
    const maxLength = Math.max(previousArray.length, nextArray.length);
    for (let index = 0; index < maxLength; index += 1) {
      walk(previousArray[index], nextArray[index], `${path}[${index}]`, changes);
    }
    return;
  }

  if (isObject(previousNormalized) || isObject(nextNormalized)) {
    const previousObject = isObject(previousNormalized) ? previousNormalized as Record<string, unknown> : {};
    const nextObject = isObject(nextNormalized) ? nextNormalized as Record<string, unknown> : {};
    const keys = new Set([...Object.keys(previousObject), ...Object.keys(nextObject)]);
    keys.forEach((key) => walk(previousObject[key], nextObject[key], path ? `${path}.${key}` : key, changes));
    return;
  }

  changes.push({
    changeType: typeof previousNormalized === "undefined" ? "added" : typeof nextNormalized === "undefined" ? "removed" : "updated",
    dataType: valueType(nextNormalized ?? previousNormalized),
    displayNextValue: displayValue(path, nextNormalized),
    displayPreviousValue: displayValue(path, previousNormalized),
    fieldLabel: formatSegment(path),
    fieldPath: path,
    nextValue: nextNormalized,
    previousValue: previousNormalized,
  });
}

export function diffEntities(previousValue: unknown, nextValue: unknown) {
  const changes: FieldChange[] = [];
  walk(previousValue, nextValue, "", changes);
  return changes.filter((change) => change.fieldPath);
}

