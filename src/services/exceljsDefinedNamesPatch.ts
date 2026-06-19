import ExcelJS from "exceljs";

const probeWorkbook = new ExcelJS.Workbook();
const definedNamesPrototype = Object.getPrototypeOf(probeWorkbook.definedNames) as {
  add?: (...args: unknown[]) => unknown;
  __dashboardPatchApplied?: boolean;
};

function looksLikeDefinedName(value: unknown) {
  return typeof value === "string" && /^[A-Za-z_][A-Za-z0-9_.]*$/.test(value);
}

function looksLikeRangeFormula(value: unknown) {
  return (
    typeof value === "string" &&
    (value.includes("!") || value.startsWith("$") || value.includes(":"))
  );
}

function looksLikeInlineList(value: unknown) {
  return typeof value === "string" && value.startsWith('"') && value.endsWith('"');
}

if (definedNamesPrototype.add && !definedNamesPrototype.__dashboardPatchApplied) {
  const originalAdd = definedNamesPrototype.add;

  definedNamesPrototype.add = function patchedDefinedNameAdd(
    first: unknown,
    second: unknown,
    ...rest: unknown[]
  ) {
    if (looksLikeDefinedName(first) && looksLikeRangeFormula(second)) {
      return originalAdd.call(this, second, first, ...rest);
    }

    if (looksLikeDefinedName(first) && looksLikeInlineList(second)) {
      return undefined;
    }

    return originalAdd.call(this, first, second, ...rest);
  };

  definedNamesPrototype.__dashboardPatchApplied = true;
}
