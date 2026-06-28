import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDownIcon, FilterIcon, XIcon } from "../icons";
import type {
  DateRangeState,
  FilterOptionGroup,
  FilterSelections,
} from "../../services/dashboardFilterService";

const MIN_YEAR = 1402;
const MAX_YEAR = 1408;

const digitMap = {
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

function createInitialSelections(filters) {
  return filters.reduce((result, filter) => {
    result[filter.id] = filter.options;
    return result;
  }, {});
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function toLatinNumber(value) {
  return Number(String(value).replace(/[۰-۹٠-٩]/g, (digit) => digitMap[digit]));
}

function getCurrentPersianDate() {
  try {
    const parts = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      month: "numeric",
      year: "numeric",
    }).formatToParts(new Date());
    const year = toLatinNumber(
      parts.find((part) => part.type === "year")?.value,
    );
    const month = toLatinNumber(
      parts.find((part) => part.type === "month")?.value,
    );

    if (Number.isFinite(year) && Number.isFinite(month)) {
      return {
        month: clamp(month, 1, 12),
        year: clamp(year, MIN_YEAR, MAX_YEAR),
      };
    }
  } catch {
    // Keep the dashboard usable in browsers without Persian calendar support.
  }

  return { month: 3, year: 1405 };
}

function formatYear(value) {
  return value.toLocaleString("fa-IR", { useGrouping: false });
}

function formatDateRange(yearRange, monthRange) {
  const [startYear, endYear] = yearRange;
  const [startMonth, endMonth] = monthRange;
  return `${PERSIAN_MONTHS[startMonth - 1]} ${formatYear(startYear)} تا ${PERSIAN_MONTHS[endMonth - 1]} ${formatYear(endYear)}`;
}

function useMobileSafeModal(onClose) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);
}

const PERSIAN_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

interface FilterBarProps {
  actions?: ReactNode;
  dropdowns: FilterOptionGroup[];
  monthOptions?: string[];
  onSelectionsChange: (selections: FilterSelections) => void;
  onDateRangeChange: (dateRange: DateRangeState) => void;
  optionUniverse: FilterOptionGroup[];
  selections: FilterSelections;
  showDateRange?: boolean;
  dateRange: DateRangeState;
}

export function FilterBar({
  actions,
  dropdowns,
  monthOptions = PERSIAN_MONTHS,
  onSelectionsChange,
  onDateRangeChange,
  optionUniverse,
  selections,
  showDateRange = true,
  dateRange,
}: FilterBarProps) {
  const filterGroups = dropdowns.slice(0, 4);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const currentPersianDate = useMemo(() => getCurrentPersianDate(), []);

  function updateSelection(id, nextSelection) {
    onSelectionsChange({ ...selections, [id]: nextSelection });
  }

  function resetFilter(id) {
    const filter = optionUniverse.find((item) => item.id === id);
    if (!filter) return;
    updateSelection(id, [...filter.options]);
  }

  function clearAllFilters() {
    onSelectionsChange(createInitialSelections(optionUniverse));
    onDateRangeChange({
      monthRange: [1, 12],
      yearRange: [MIN_YEAR, MAX_YEAR],
    });
  }

  return (
    <div className="relative z-40 flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-3 transition-colors sm:px-4 lg:px-6 dark:border-slate-800 dark:bg-[#0b1626]">
      <div className="hidden flex-1 items-center gap-2 lg:flex">
        {filterGroups.map((filter, index) => (
          <FilterDropdown
            align={index >= filterGroups.length - 2 ? "left" : "right"}
            className="w-40"
            filter={filter}
            key={filter.id}
            onChange={(value) => updateSelection(filter.id, value)}
            selected={selections[filter.id]}
          />
        ))}
      </div>

      <div className="mr-auto flex flex-wrap items-center gap-2">
        {actions}
        <button
          aria-label="مشاهده فیلترهای اعمال شده"
          className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-100 bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-900/5 transition hover:border-emerald-200 hover:bg-emerald-100 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/15"
          onClick={() => setIsSummaryOpen(true)}
          title="فیلترهای اعمال شده"
          type="button"
        >
          <FilterIcon className="h-4 w-4" />
          <span className="absolute -left-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-[#0b1626]" />
        </button>

        <button
          className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
          onClick={() => setIsModalOpen(true)}
          type="button"
        >
          <FilterIcon className="h-4 w-4" />
          فیلتر
        </button>
      </div>

      {isModalOpen && (
        <FilterModal
          currentPersianDate={currentPersianDate}
          dropdowns={dropdowns}
          monthOptions={monthOptions}
          monthRange={dateRange.monthRange}
          onClose={() => setIsModalOpen(false)}
          onMonthRangeChange={(monthRange) =>
            onDateRangeChange({ ...dateRange, monthRange })
          }
          onSelectionChange={updateSelection}
          onYearRangeChange={(yearRange) =>
            onDateRangeChange({ ...dateRange, yearRange })
          }
          selections={selections}
          showDateRange={showDateRange}
          yearRange={dateRange.yearRange}
        />
      )}

      {isSummaryOpen && (
        <AppliedFiltersModal
          dropdowns={optionUniverse}
          monthOptions={monthOptions}
          monthRange={dateRange.monthRange}
          onClearAll={clearAllFilters}
          onClose={() => setIsSummaryOpen(false)}
          onResetDate={() =>
            onDateRangeChange({
              monthRange: [1, 12],
              yearRange: [MIN_YEAR, MAX_YEAR],
            })
          }
          onResetFilter={resetFilter}
          selections={selections}
          showDateRange={showDateRange}
          yearRange={dateRange.yearRange}
        />
      )}
    </div>
  );
}

function FilterModal({
  currentPersianDate,
  dropdowns,
  monthOptions,
  monthRange,
  onClose,
  onMonthRangeChange,
  onSelectionChange,
  onYearRangeChange,
  selections,
  showDateRange,
  yearRange,
}) {
  useMobileSafeModal(onClose);

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-slate-950/40 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm sm:items-center sm:p-4">
      <button
        aria-label="بستن فیلترها"
        className="fixed inset-0 cursor-default"
        onClick={onClose}
        type="button"
      />

      <section className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 dark:border-slate-700 dark:bg-[#101c2d] dark:shadow-black/40">
        <button
          aria-label="بستن"
          className="absolute left-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          onClick={onClose}
          type="button"
        >
          <XIcon className="h-4 w-4" />
        </button>

        <div className="shrink-0 border-b border-slate-100 px-4 py-4 pl-14 sm:px-5 dark:border-slate-800">
          <h2 className="text-base font-black text-slate-900 dark:text-white">
            فیلترهای داشبورد
          </h2>
          <p className="mt-1 text-xs leading-6 text-slate-500 dark:text-slate-400">
            لطفاً گزینه‌های موردنظر را انتخاب کرده و بازه سال و ماه شمسی را با
            نوار بازه تنظیم کنید.
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="grid gap-3 md:grid-cols-2">
            {dropdowns.map((filter) => (
              <FilterDropdown
                filter={filter}
                key={filter.id}
                modal
                onChange={(value: any) => onSelectionChange(filter.id, value)}
                selected={selections[filter.id]}
              />
            ))}
            {showDateRange ? <DateRangeFilter
              currentPersianDate={currentPersianDate}
              monthOptions={monthOptions}
              monthRange={monthRange}
              onMonthRangeChange={onMonthRangeChange}
              onYearRangeChange={onYearRangeChange}
              yearRange={yearRange}
            /> : null}
          </div>
        </div>

        <div className="shrink-0 border-t border-slate-100 bg-white/95 px-4 py-3 backdrop-blur sm:px-5 dark:border-slate-800 dark:bg-[#101c2d]/95">
          <button
            className="h-11 w-full rounded-xl bg-emerald-600 px-5 text-sm font-black text-white transition hover:bg-emerald-700 sm:w-auto dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
            onClick={onClose}
            type="button"
          >
            اعمال فیلترها
          </button>
        </div>
      </section>
    </div>
  );
}

function AppliedFiltersModal({
  dropdowns,
  monthOptions,
  monthRange,
  onClearAll,
  onClose,
  onResetDate,
  onResetFilter,
  selections,
  showDateRange,
  yearRange,
}) {
  const activeFilters = dropdowns
    .map((filter) => ({
      id: filter.id,
      label: filter.label,
      values: summarizeSelection(filter, selections[filter.id]),
    }))
    .filter((filter) => filter.values.length > 0);
  const isDateFiltered = showDateRange &&
    yearRange[0] !== MIN_YEAR ||
    yearRange[1] !== MAX_YEAR ||
    monthRange[0] !== 1 ||
    monthRange[1] !== 12;

  useMobileSafeModal(onClose);

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center overflow-y-auto bg-slate-950/40 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm sm:items-center sm:p-4">
      <button
        aria-label="بستن خلاصه فیلترها"
        className="fixed inset-0 cursor-default"
        onClick={onClose}
        type="button"
      />

      <section className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 dark:border-slate-700 dark:bg-[#101c2d] dark:shadow-black/40">
        <button
          aria-label="بستن"
          className="absolute left-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          onClick={onClose}
          type="button"
        >
          <XIcon className="h-4 w-4" />
        </button>

        <div className="shrink-0 border-b border-slate-100 px-4 py-4 pl-14 dark:border-slate-800">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              فیلترهای اعمال شده
            </span>
            {(isDateFiltered || activeFilters.length > 0) && (
              <button
                className="h-8 rounded-lg border border-rose-100 bg-rose-50 px-2.5 text-[11px] font-black text-rose-600 transition hover:border-rose-200 hover:bg-rose-100 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/15"
                onClick={onClearAll}
                type="button"
              >
                حذف همه فیلترها
              </button>
            )}
          </div>
          <h2 className="text-sm font-black text-slate-900 dark:text-white">
            خلاصه انتخاب‌های فعلی
          </h2>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
          <div className="grid gap-2">
            {!isDateFiltered && activeFilters.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs font-bold text-slate-500 dark:border-slate-700 dark:bg-[#132136]/60 dark:text-slate-400">
                هنوز فیلتری اعمال نشده است.
              </div>
            ) : (
              <>
                {isDateFiltered && (
                  <SummaryBlock
                    label="بازه تاریخی"
                    onRemove={onResetDate}
                    values={[
                      `${monthOptions[monthRange[0] - 1]} ${formatYear(yearRange[0])} تا ${monthOptions[monthRange[1] - 1]} ${formatYear(yearRange[1])}`,
                    ]}
                  />
                )}
                {activeFilters.map((filter) => (
                  <SummaryBlock
                    key={filter.id}
                    label={filter.label}
                    onRemove={() => onResetFilter(filter.id)}
                    values={filter.values}
                  />
                ))}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function summarizeSelection(filter, selected = []) {
  if (selected.length === filter.options.length) {
    return [];
  }

  if (selected.length === 0) {
    return ["هیچ موردی انتخاب نشده"];
  }

  return selected;
}

function SummaryBlock({ label, onRemove, values }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-700 dark:bg-[#132136]/70">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="text-[11px] font-black text-slate-500 dark:text-slate-400">
          {label}
        </div>
        {onRemove && (
          <button
            aria-label={`حذف فیلتر ${label}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-rose-100 bg-white text-rose-500 shadow-sm transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-rose-400/20 dark:bg-[#0b1626] dark:text-rose-300 dark:hover:bg-rose-500/10"
            onClick={onRemove}
            title="حذف فیلتر"
            type="button"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pr-1">
        {values.map((value) => (
          <span
            className="max-w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold leading-5 text-slate-700 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200"
            key={value}
            title={value}
          >
            {value}
          </span>
        ))}
      </div>
    </div>
  );
}

function FilterDropdown({
  filter,
  selected,
  onChange,
  align = "right",
  className = "",
  modal = false,
}) {
  const rootRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selectedSet = useMemo(
    () => new Set(selected ?? filter.options),
    [filter.options, selected],
  );
  const visibleOptions = filter.options.filter((option) =>
    option.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selectedCount = selectedSet.size;
  const buttonLabel = `${filter.label} (${filter.options.length})`;
  const menuAlignClass =
    align === "left" ? "lg:left-0 lg:right-auto" : "lg:right-0";

  useEffect(() => {
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  useEffect(() => {
    if (!isOpen) setQuery("");
  }, [isOpen]);

  function commit(nextSet) {
    onChange([...nextSet]);
  }

  function toggleOption(option) {
    if (selectedSet.size === filter.options.length) {
      commit(new Set([option]));
      return;
    }

    const next = new Set(selectedSet);
    next.has(option) ? next.delete(option) : next.add(option);
    commit(next);
  }

  function selectAll() {
    commit(new Set(filter.options));
  }

  function deselectAll() {
    commit(new Set());
  }

  function invertSelection() {
    commit(
      new Set(filter.options.filter((option) => !selectedSet.has(option))),
    );
  }

  return (
    <div
      className={`relative min-w-0 ${modal && isOpen ? "z-[130]" : "z-0"} ${className}`}
      ref={rootRef}
    >
      <button
        className={[
          "flex h-11 w-full min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-[#172940]",
          isOpen
            ? "border-slate-300 bg-slate-50 dark:border-emerald-500/50 dark:bg-[#172940]"
            : "",
        ].join(" ")}
        onClick={() => setIsOpen((value) => !value)}
        type="button"
      >
        <span className="truncate">{buttonLabel}</span>
        <ChevronDownIcon
          className={`h-3 w-3 shrink-0 text-slate-500 transition dark:text-slate-400 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div
          className={[
            "overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-[#101c2d] dark:shadow-black/40",
            modal
              ? "fixed inset-x-2 bottom-[max(0.75rem,env(safe-area-inset-bottom))] top-[max(4.5rem,env(safe-area-inset-top))] z-[140] flex flex-col sm:absolute sm:inset-x-0 sm:bottom-auto sm:top-full sm:mt-2 sm:max-h-96 sm:w-full"
              : `absolute left-0 right-0 top-full z-50 mt-2 sm:right-auto sm:w-96 lg:left-auto ${menuAlignClass}`,
          ].join(" ")}
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 p-3 dark:border-slate-800">
            <input
              autoFocus
              className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#07111f] dark:text-slate-100 dark:placeholder:text-slate-500"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جستجو..."
              type="search"
              value={query}
            />
            {modal ? (
              <button
                aria-label="بستن لیست"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-300"
                onClick={() => setIsOpen(false)}
                type="button"
              >
                <XIcon className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <div className="grid shrink-0 grid-cols-3 items-center gap-2 border-b border-slate-100 px-3 py-3 text-xs font-semibold sm:text-sm dark:border-slate-800">
            <button
              className="text-right text-emerald-600 hover:text-emerald-700 dark:text-emerald-300"
              onClick={deselectAll}
              type="button"
            >
              لغو انتخاب همه
            </button>
            <button
              className="text-center text-emerald-600 hover:text-emerald-700 dark:text-emerald-300"
              onClick={invertSelection}
              type="button"
            >
              انتخاب برعکس
            </button>
            <button
              className="text-left text-emerald-600 hover:text-emerald-700 dark:text-emerald-300"
              onClick={selectAll}
              type="button"
            >
              انتخاب همه
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain sm:max-h-72">
            {visibleOptions.length > 0 ? (
              visibleOptions.map((option) => {
                const checked = selectedSet.has(option);

                return (
                  <button
                    className="flex w-full items-center justify-between gap-3 border-b border-slate-100 px-3 py-3 text-right text-sm text-slate-800 transition last:border-b-0 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-100 dark:hover:bg-slate-800/70"
                    key={option}
                    onClick={() => toggleOption(option)}
                    title={option}
                    type="button"
                  >
                    <span className="min-w-0 whitespace-normal break-words leading-6">
                      {option}
                    </span>
                    <span
                      className={[
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-black",
                        checked
                          ? "border-emerald-500 bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : "border-slate-300 text-transparent dark:border-slate-600",
                      ].join(" ")}
                    >
                      ✓
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                نتیجه‌ای پیدا نشد
              </div>
            )}
          </div>

          {modal ? (
            <div className="shrink-0 border-t border-slate-100 bg-white p-3 dark:border-slate-800 dark:bg-[#101c2d]">
              <button
                className="h-10 w-full rounded-lg bg-emerald-600 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950"
                onClick={() => setIsOpen(false)}
                type="button"
              >
                تایید انتخاب‌ها
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

function DateRangeFilter({
  currentPersianDate,
  monthOptions,
  monthRange,
  onMonthRangeChange,
  onYearRangeChange,
  yearRange,
}) {
  const quickFilters = [
    {
      label: "از ابتدا تا کنون",
      monthRange: [1, currentPersianDate.month],
      yearRange: [MIN_YEAR, currentPersianDate.year],
    },
    {
      label: "از ابتدای امسال تا کنون",
      monthRange: [1, currentPersianDate.month],
      yearRange: [currentPersianDate.year, currentPersianDate.year],
    },
    {
      label: monthOptions[currentPersianDate.month - 1],
      monthRange: [currentPersianDate.month, currentPersianDate.month],
      yearRange: [currentPersianDate.year, currentPersianDate.year],
    },
  ];

  function applyQuickFilter(filter) {
    onYearRangeChange(filter.yearRange);
    onMonthRangeChange(filter.monthRange);
  }

  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-[#132136]/50 md:col-span-2">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
          بازه تاریخی
        </div>
        <div className="flex flex-wrap gap-2">
          {quickFilters.map((filter) => (
            <button
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:bg-[#0b1626] dark:text-slate-200 dark:hover:border-emerald-400/60 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-200"
              key={filter.label}
              onClick={() => applyQuickFilter(filter)}
              type="button"
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <RangeSlider
          label="سال"
          max={MAX_YEAR}
          min={MIN_YEAR}
          onChange={onYearRangeChange}
          value={yearRange}
        />
        <RangeSlider
          label="ماه شمسی"
          labels={monthOptions}
          max={12}
          min={1}
          onChange={onMonthRangeChange}
          value={monthRange}
        />
      </div>
    </div>
  );
}

function RangeSlider({ label, labels = undefined, min, max, onChange, value }) {
  const railRef = useRef(null);
  const [dragging, setDragging] = useState(null);
  const [lastActive, setLastActive] = useState("end");
  const [start, end] = value;
  const span = max - min;
  const startPercent = ((start - min) / span) * 100;
  const endPercent = ((end - min) / span) * 100;
  const isOverlapped = start === end;
  const startLabel = labels
    ? labels[start - 1]
    : start.toLocaleString("fa-IR", { useGrouping: false });
  const endLabel = labels
    ? labels[end - 1]
    : end.toLocaleString("fa-IR", { useGrouping: false });

  function valueFromPointer(clientX) {
    const rect = railRef.current.getBoundingClientRect();
    const rawPercent = (rect.right - clientX) / rect.width;
    const nextValue = Math.round(
      min + Math.min(Math.max(rawPercent, 0), 1) * span,
    );
    return clamp(nextValue, min, max);
  }

  function chooseHandle(nextValue) {
    if (start === end) {
      if (nextValue < start) {
        return "start";
      }

      if (nextValue > end) {
        return "end";
      }

      return lastActive === "start" ? "end" : "start";
    }

    return Math.abs(nextValue - start) <= Math.abs(nextValue - end)
      ? "start"
      : "end";
  }

  function updateHandle(handle, nextValue) {
    if (handle === "start") {
      onChange([Math.min(nextValue, end), end]);
      return;
    }

    onChange([start, Math.max(nextValue, start)]);
  }

  function beginDrag(handle, pointerId, clientX, target) {
    target.setPointerCapture(pointerId);
    setDragging({ handle, pointerId, target });
    setLastActive(handle);
    updateHandle(handle, valueFromPointer(clientX));
  }

  function handleRailPointerDown(event) {
    if (event.target.closest("[data-range-thumb]")) {
      return;
    }

    const nextValue = valueFromPointer(event.clientX);
    beginDrag(
      chooseHandle(nextValue),
      event.pointerId,
      event.clientX,
      event.currentTarget,
    );
  }

  function handleThumbPointerDown(handle, event) {
    event.stopPropagation();
    beginDrag(handle, event.pointerId, event.clientX, event.currentTarget);
  }

  function handlePointerMove(event) {
    if (!dragging) {
      return;
    }

    updateHandle(dragging.handle, valueFromPointer(event.clientX));
  }

  function handlePointerUp() {
    if (dragging?.target?.hasPointerCapture?.(dragging.pointerId)) {
      dragging.target.releasePointerCapture(dragging.pointerId);
    }

    setDragging(null);
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <span className="text-sm font-black text-slate-800 dark:text-slate-100">
          {startLabel} تا {endLabel}
        </span>
      </div>

      <div
        className="relative h-11 touch-none"
        onPointerCancel={handlePointerUp}
        onPointerDown={handleRailPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        ref={railRef}
      >
        <div className="absolute left-0 right-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-slate-200 shadow-inner dark:bg-slate-700" />
        <div
          className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-gradient-to-l from-emerald-500 to-teal-400 shadow-sm transition-[left,right] duration-150 ease-out"
          style={{ left: `${100 - endPercent}%`, right: `${startPercent}%` }}
        />
        <SliderThumb
          active={dragging?.handle === "start"}
          handle="start"
          isOverlapped={isOverlapped}
          isTop={lastActive === "start"}
          onPointerDown={(event) => handleThumbPointerDown("start", event)}
          style={{ right: `${startPercent}%` }}
        />
        <SliderThumb
          active={dragging?.handle === "end"}
          handle="end"
          isOverlapped={isOverlapped}
          isTop={lastActive === "end"}
          onPointerDown={(event) => handleThumbPointerDown("end", event)}
          style={{ right: `${endPercent}%` }}
        />
      </div>

      {labels && (
        <div className="mt-2 grid grid-cols-6 gap-1 text-center text-[10px] text-slate-500 sm:grid-cols-12 dark:text-slate-400">
          {labels.map((item, index) => {
            const active = index + 1 >= start && index + 1 <= end;
            return (
              <span
                className={
                  active
                    ? "font-bold text-emerald-600 dark:text-emerald-300"
                    : ""
                }
                key={item}
              >
                {item}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SliderThumb({
  active,
  handle,
  isOverlapped,
  isTop,
  onPointerDown,
  style,
}) {
  const overlapOffset = isOverlapped
    ? handle === "start"
      ? "translate-x-[85%]"
      : "translate-x-[15%]"
    : "translate-x-1/2";

  return (
    <button
      aria-label="تغییر بازه"
      className={[
        "absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border-2 border-white bg-emerald-600 shadow-lg shadow-slate-900/20 outline-none transition-transform duration-150 hover:scale-110 focus:ring-4 focus:ring-emerald-500/20 dark:border-[#101c2d] dark:bg-emerald-400",
        overlapOffset,
        active ? "scale-110 ring-4 ring-emerald-500/20" : "",
        isTop ? "z-20" : "z-10",
      ].join(" ")}
      data-range-thumb
      onPointerDown={onPointerDown}
      style={style}
      type="button"
    />
  );
}
