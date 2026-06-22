import type ExcelJS from "exceljs";
import { uniqueValues } from "../../utils/common";
import { EXCEL_TEXT } from "./excelText";
import type { ExcelColumn, ExcelRow } from "./excelTypes";

export function cellValue(value: ExcelJS.CellValue) {
  if (value == null) return "";

  if (typeof value === "object") {
    if ("text" in value) return String(value.text ?? "");
    if ("result" in value) return String(value.result ?? "");
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((item) => item.text).join("");
    }
  }

  return String(value);
}

export async function createWorkbook() {
  await import("../exceljsDefinedNamesPatch");
  const mod = await import("exceljs");
  const runtime = (mod.default ?? mod) as typeof import("exceljs");
  return new runtime.Workbook();
}

export function columnsMap(columns: ExcelColumn[]) {
  return Object.fromEntries(columns.map((column) => [column.header, column.key]));
}

export function rowsFrom(
  workbook: ExcelJS.Workbook,
  names: string[],
  map: Record<string, string> = {},
) {
  const worksheet = names.map((name) => workbook.getWorksheet(name)).find(Boolean);
  if (!worksheet) return [] as ExcelRow[];

  const keys = (worksheet.getRow(1).values as ExcelJS.CellValue[]).map(
    (header) => map[cellValue(header)] ?? cellValue(header),
  );
  const rows: ExcelRow[] = [];

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const item: ExcelRow = {};
    let hasValue = false;

    row.eachCell({ includeEmpty: true }, (cell, columnIndex) => {
      const key = keys[columnIndex];
      if (!key) return;

      item[key] = cellValue(cell.value);
      if (item[key] !== "") hasValue = true;
    });

    if (hasValue) rows.push(item);
  });

  return rows;
}

export async function readWorkbookFile(file: File) {
  const workbook = await createWorkbook();
  await workbook.xlsx.load((await file.arrayBuffer()) as any);
  return workbook;
}

export async function saveWorkbook(workbook: ExcelJS.Workbook, name: string) {
  const blob = new Blob([await workbook.xlsx.writeBuffer()], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function addSheet(
  workbook: ExcelJS.Workbook,
  name: string,
  columns: ExcelColumn[],
  rows: ExcelRow[],
) {
  const worksheet = workbook.addWorksheet(name, {
    views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
  });

  worksheet.columns = columns;
  worksheet.addRows(rows);
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).alignment = { horizontal: "center", vertical: "middle" };
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length },
  };

  return worksheet;
}

export function addDefinedName(workbook: ExcelJS.Workbook, name: string, range: string) {
  workbook.definedNames.add(range, name);
}

export function listValidation(formula: string) {
  return {
    type: "list",
    allowBlank: true,
    formulae: [formula],
    showErrorMessage: true,
    errorTitle: EXCEL_TEXT.invalidTitle,
    error: EXCEL_TEXT.invalidText,
  };
}

export function addDropdown(worksheet: ExcelJS.Worksheet, key: string, formula: string) {
  const column = worksheet.getColumn(key);

  for (let rowNumber = 2; rowNumber <= 1000; rowNumber += 1) {
    worksheet.getCell(rowNumber, Number(column.number)).dataValidation =
      listValidation(formula) as any;
  }
}

export function optionRows(options: string[] = []) {
  return uniqueValues(options).map((value, index) => ({ order: index + 1, value }));
}

export function readOptions(rows: ExcelRow[]) {
  return uniqueValues(rows.map((row) => row.value ?? row.name).filter(Boolean));
}
