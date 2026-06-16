import type { DashboardData, PairRow, ProjectRecord } from "../../types/dashboard";
import { isValidPersianDateInput } from "../../utils/persianDate";
import {
  FormGrid,
  NumberField,
  ReadOnlyField,
  SelectField,
  TextField,
  ValidatedPersianDateField,
} from "../../components/forms/Fields";

type PatchDraft = (updater: (project: ProjectRecord) => void) => void;

interface GeneralFormProps {
  clientOptions: string[];
  clientTypeMap: Record<string, string>;
  draft: ProjectRecord;
  isEditing: boolean;
  onCancel: () => void;
  onEdit: () => void;
  onSave: () => void;
  patchDraft: PatchDraft;
  statusOptions: string[];
}

interface ProjectFormProps {
  draft: ProjectRecord;
  patchDraft: PatchDraft;
}

export function ProjectGeneralForm({
  clientOptions,
  clientTypeMap,
  draft,
  isEditing,
  onCancel,
  onEdit,
  onSave,
  patchDraft,
  statusOptions,
}: GeneralFormProps) {
  const startDateValidation = isValidPersianDateInput(
    draft.dashboard.projectInfo[4][1],
  );
  const finishDateValidation = isValidPersianDateInput(
    draft.dashboard.projectInfo[3][1],
  );

  function updateClient(value: string) {
    patchDraft((next) => {
      next.client = value;
      next.dashboard.projectInfo[0][1] = value;
      next.clientType = clientTypeMap[value] ?? "";
    });
  }

  function EditableField({
    children,
    label,
    value,
  }: {
    children: React.ReactNode;
    label: string;
    value: string;
  }) {
    return isEditing ? children : <ReadOnlyField label={label} value={value} />;
  }

  return (
    <div className="grid gap-4">
      <FormGrid>
        <EditableField label="نام پروژه" value={draft.name}>
          <TextField
            label="نام پروژه"
            onChange={(value) =>
              patchDraft((next) => {
                next.name = value;
              })
            }
            value={draft.name}
          />
        </EditableField>
        <ReadOnlyField label="کد پروژه" value={draft.id} />
        <EditableField label="وضعیت پروژه" value={draft.status}>
          <SelectField
            label="وضعیت پروژه"
            onChange={(value) =>
              patchDraft((next) => {
                next.status = value;
                next.dashboard.projectStatus = value;
              })
            }
            options={statusOptions}
            value={draft.status}
          />
        </EditableField>
        <EditableField label="کارفرما" value={draft.client}>
          <SelectField
            label="کارفرما"
            onChange={updateClient}
            options={clientOptions}
            value={draft.client}
          />
        </EditableField>
        <ReadOnlyField label="نوع کارفرما" value={draft.clientType} />
        <ReadOnlyField label="مدیر پروژه" value={draft.manager} />
        <ReadOnlyField label="کد مرکز هزینه" value={draft.costCenterCode} />
        <EditableField
          label="تاریخ شروع"
          value={draft.dashboard.projectInfo[4][1]}
        >
          <ValidatedPersianDateField
            error={isEditing ? startDateValidation.error : ""}
            label="تاریخ شروع"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.projectInfo[4][1] = value;
              })
            }
            value={draft.dashboard.projectInfo[4][1]}
          />
        </EditableField>
        <EditableField
          label="تاریخ پایان برنامه‌ای"
          value={draft.dashboard.projectInfo[3][1]}
        >
          <ValidatedPersianDateField
            error={isEditing ? finishDateValidation.error : ""}
            label="تاریخ پایان برنامه‌ای"
            onChange={(value) =>
              patchDraft((next) => {
                next.dashboard.projectInfo[3][1] = value;
              })
            }
            value={draft.dashboard.projectInfo[3][1]}
          />
        </EditableField>
      </FormGrid>
      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
        {isEditing ? (
          <>
            <button
              className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
              onClick={onCancel}
              type="button"
            >
              لغو
            </button>
            <button
              className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950"
              disabled={
                !startDateValidation.isValid || !finishDateValidation.isValid
              }
              onClick={onSave}
              type="button"
            >
              ذخیره اطلاعات
            </button>
          </>
        ) : (
          <button
            className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300"
            onClick={onEdit}
            type="button"
          >
            ویرایش اطلاعات
          </button>
        )}
      </div>
    </div>
  );
}

export function ProgressProjectForm({
  calculatedDraft,
  draft,
  patchDraft,
}: ProjectFormProps & { calculatedDraft: ProjectRecord }) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-3 md:grid-cols-3">
        {calculatedDraft.dashboard.kpis.map((kpi) => (
          <div
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#132136]"
            key={kpi.title}
          >
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              {kpi.title}
            </div>
            <div className="mt-1 text-lg font-black text-slate-900 dark:text-white">
              {kpi.value}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              خودکار از داده‌های واردشده محاسبه می‌شود.
            </div>
          </div>
        ))}
      </div>
      <NumberField
        label="درصد پیشرفت فیزیکی"
        onChange={(value) =>
          patchDraft((next) => {
            next.dashboard.progress.percent = Number(value);
          })
        }
        value={draft.dashboard.progress.percent}
      />
      <PairEditor
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.progress.stats = rows.map(
              ([label, value], index) => ({
                label,
                value,
                highlight: index === 0,
              }),
            );
          })
        }
        rows={draft.dashboard.progress.stats.map((item) => [
          item.label,
          item.value,
        ])}
        title="شاخص‌های پایین کارت پیشرفت"
      />
      <SCurveEditor draft={draft} patchDraft={patchDraft} />
    </div>
  );
}

export function FinancialProjectForm({ draft, patchDraft }: ProjectFormProps) {
  return (
    <div className="grid gap-5">
      <PairEditor
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.budgetRows = rows;
          })
        }
        rows={draft.dashboard.budgetRows}
        title="اطلاعات بودجه"
      />
      <PairEditor
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.definedCosts = rows;
          })
        }
        rows={draft.dashboard.definedCosts}
        title="بودجه تعریف شده"
      />
      <PairEditor
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.actualCosts = rows;
          })
        }
        rows={draft.dashboard.actualCosts}
        title="هزینه انجام شده"
      />
      <PairEditor
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.costRows = rows;
          })
        }
        rows={draft.dashboard.costRows}
        title="هزینه‌ها و صورت وضعیت‌ها"
      />
      <PairEditor
        onChange={(rows) =>
          patchDraft((next) => {
            next.dashboard.contractRows = rows;
          })
        }
        rows={draft.dashboard.contractRows}
        title="اطلاعات قرارداد"
      />
      <FormGrid>
        <TextField
          label={draft.dashboard.budgetEquivalent[0]}
          onChange={(value) =>
            patchDraft((next) => {
              next.dashboard.budgetEquivalent[1] = value;
            })
          }
          value={draft.dashboard.budgetEquivalent[1]}
        />
        <TextField
          label={draft.dashboard.budgetRemaining[0]}
          onChange={(value) =>
            patchDraft((next) => {
              next.dashboard.budgetRemaining[1] = value;
            })
          }
          value={draft.dashboard.budgetRemaining[1]}
        />
        <NumberField
          label="مقدار هزینه شده در نمودار هزینه/بودجه"
          onChange={(value) =>
            patchDraft((next) => {
              next.dashboard.costToBudgetChart.data[0] = Number(value);
            })
          }
          value={draft.dashboard.costToBudgetChart.data[0]}
        />
        <NumberField
          label="مقدار باقی‌مانده در نمودار هزینه/بودجه"
          onChange={(value) =>
            patchDraft((next) => {
              next.dashboard.costToBudgetChart.data[1] = Number(value);
            })
          }
          value={draft.dashboard.costToBudgetChart.data[1]}
        />
        <NumberField
          label="درصد بودجه مصرف شده"
          onChange={(value) =>
            patchDraft((next) => {
              next.dashboard.budgetUsageChart.data[0] = Number(value);
              next.dashboard.budgetUsageChart.data[1] = Math.max(
                0,
                100 - Number(value),
              );
            })
          }
          value={draft.dashboard.budgetUsageChart.data[0]}
        />
      </FormGrid>
    </div>
  );
}

function SCurveEditor({ draft, patchDraft }: ProjectFormProps) {
  const labels = draft.dashboard.sCurveChart.labels;
  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
        نمودار S-Curve
      </h3>
      <div className="grid gap-3">
        {draft.dashboard.sCurveChart.datasets.map((dataset, datasetIndex) => (
          <div
            className="rounded-lg bg-slate-50 p-3 dark:bg-[#132136]"
            key={dataset.label}
          >
            <div className="mb-2 text-xs font-black text-slate-600 dark:text-slate-300">
              {dataset.label}
            </div>
            <div className="grid min-w-0 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {labels.map((month, monthIndex) => (
                <NumberField
                  key={month}
                  label={month}
                  onChange={(value) =>
                    patchDraft((next) => {
                      next.dashboard.sCurveChart.datasets[datasetIndex].data[
                        monthIndex
                      ] = value === "" ? null : Number(value);
                    })
                  }
                  value={dataset.data[monthIndex] ?? ""}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PairEditor({
  onChange,
  rows,
  title,
}: {
  onChange: (rows: PairRow[]) => void;
  rows: PairRow[];
  title: string;
}) {
  function updateValue(index: number, value: string) {
    onChange(
      rows.map((row, rowIndex) => (rowIndex === index ? [row[0], value] : row)),
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="mb-3 text-sm font-black text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map(([label, value], index) => (
          <TextField
            key={`${label}-${index}`}
            label={label}
            onChange={(nextValue) => updateValue(index, nextValue)}
            value={value}
          />
        ))}
      </div>
    </div>
  );
}
