export type ExcelRow = Record<string, any>;

export type ExcelColumn = {
  key: string;
  header: string;
  width: number;
};

export type ReportingExcelTab = "general" | "progress" | "financial";
