import type ExcelJS from "exceljs";
import type { DashboardData } from "../../types/dashboard";
import { getClientTypeMap, getFilterOptions } from "../dashboardDataService";
import { addDefinedName, addDropdown, addSheet, optionRows } from "./excelWorkbook";
import { EXCEL_TEXT } from "./excelText";

export function clientRows(data: DashboardData) {
  const clientTypeMap = getClientTypeMap(data);

  return getFilterOptions(data, "client").map((name, index) => ({
    order: index + 1,
    name,
    type: clientTypeMap[name] ?? "",
  }));
}

export function addReferenceSheets(workbook: ExcelJS.Workbook, data: DashboardData) {
  addSheet(
    workbook,
    EXCEL_TEXT.clientTypes,
    [
      { key: "order", header: EXCEL_TEXT.order, width: 10 },
      { key: "value", header: EXCEL_TEXT.clientType, width: 28 },
    ],
    optionRows(getFilterOptions(data, "clientType")),
  );

  const clientsSheet = addSheet(
    workbook,
    EXCEL_TEXT.clients,
    [
      { key: "order", header: EXCEL_TEXT.order, width: 10 },
      { key: "name", header: EXCEL_TEXT.client, width: 36 },
      { key: "type", header: EXCEL_TEXT.clientType, width: 28 },
    ],
    clientRows(data),
  );

  addSheet(
    workbook,
    EXCEL_TEXT.statuses,
    [
      { key: "order", header: EXCEL_TEXT.order, width: 10 },
      { key: "value", header: EXCEL_TEXT.status, width: 28 },
    ],
    optionRows(getFilterOptions(data, "status")),
  );

  addSheet(
    workbook,
    EXCEL_TEXT.managers,
    [
      { key: "order", header: EXCEL_TEXT.order, width: 10 },
      { key: "value", header: EXCEL_TEXT.manager, width: 30 },
    ],
    optionRows(data.filters.projectManagers),
  );

  addSheet(
    workbook,
    EXCEL_TEXT.costCenters,
    [
      { key: "order", header: EXCEL_TEXT.order, width: 10 },
      { key: "value", header: EXCEL_TEXT.costCenter, width: 30 },
    ],
    optionRows(data.filters.costCenterCodes),
  );

  addDefinedName(workbook, "ClientTypesList", `'${EXCEL_TEXT.clientTypes}'!$B$2:$B$1048576`);
  addDefinedName(workbook, "ClientsList", `'${EXCEL_TEXT.clients}'!$B$2:$B$1048576`);
  addDefinedName(workbook, "StatusesList", `'${EXCEL_TEXT.statuses}'!$B$2:$B$1048576`);
  addDefinedName(workbook, "ManagersList", `'${EXCEL_TEXT.managers}'!$B$2:$B$1048576`);
  addDefinedName(workbook, "CostCentersList", `'${EXCEL_TEXT.costCenters}'!$B$2:$B$1048576`);

  addDropdown(clientsSheet, "type", "=ClientTypesList");
}
