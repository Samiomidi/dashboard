import { useEffect, useId, useRef, useState, type HTMLInputTypeAttribute, type ReactNode } from "react";
import DatePicker from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persianFa from "react-date-object/locales/persian_fa";
import { formatGroupedInputNumber, parseNumber } from "../../utils/common";
import { isValidPersianDateInput, toEnglishDigits } from "../../utils/persianDate";

interface FormGridProps {
  children: ReactNode;
}

interface TextFieldProps {
  autoComplete?: string;
  error?: string;
  helperText?: string;
  label: string;
  name?: string;
  onChange: (value: string) => void;
  previousValue?: string | number | null;
  type?: HTMLInputTypeAttribute;
  value: string | number | null | undefined;
}

export interface NumberFieldProps extends TextFieldProps {
  unit?: string;
}

interface SelectFieldProps {
  autoComplete?: string;
  error?: string;
  label: string;
  name?: string;
  onChange: (value: string) => void;
  options: Array<string | number | null | undefined>;
  previousValue?: string | number | null;
  value: string | null | undefined;
}

interface ReadOnlyFieldProps {
  label: string;
  previousValue?: string | number | null;
  value: string | number | null | undefined;
}

interface ValidatedPersianDateFieldProps {
  error?: string;
  label: string;
  maxDate?: Date;
  minDate?: Date;
  onChange: (value: string) => void;
  previousValue?: string | number | null;
  value: string | null | undefined;
}

function normalizeOption(option: string | number | null | undefined) {
  return String(option ?? "").trim();
}

function uniqueValues(values: Array<string | number | null | undefined> = []) {
  return [...new Set(values.map(normalizeOption).filter(Boolean))];
}

function draftDiff(previousValue: unknown, value: unknown) {
  const hasPrevious = previousValue !== undefined;
  return { changed: hasPrevious && String(previousValue ?? "") !== String(value ?? ""), previousText: String(previousValue ?? "-") };
}

function PreviousValue({ changed, value }: { changed: boolean; value: string }) {
  return changed ? <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">مقدار قبلی: {value}</span> : null;
}

export function FormGrid({ children }: FormGridProps) {
  return (
    <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {children}
    </div>
  );
}

export function TextField({
  autoComplete = "off",
  error,
  helperText,
  label,
  name,
  onChange,
  previousValue,
  type = "text",
  value,
}: TextFieldProps) {
  const generatedName = useId();
  const isProjectNameField = label === "نام پروژه";
  const diff = draftDiff(previousValue, value);
  return (
    <label
      className={`grid min-w-0 flex-1 gap-1 text-right ${
        isProjectNameField ? "md:col-span-2 xl:col-span-3" : ""
      }`}
    >
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <PreviousValue changed={diff.changed} value={diff.previousText} />
      {error ? (
        <span className="text-xs font-bold text-rose-500">{error}</span>
      ) : helperText ? (
        <span className="text-xs font-bold text-slate-400 dark:text-slate-500">
          {helperText}
        </span>
      ) : null}
      <input
        autoCapitalize="off"
        autoComplete={autoComplete}
        autoCorrect="off"
        className={`h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:ring-2 dark:bg-[#132136] dark:text-slate-100 ${
          error
            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500"
            : diff.changed ? "border-amber-400 focus:border-amber-500 focus:ring-amber-500/20 dark:border-amber-400" : "border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 dark:border-slate-700"
        }`}
        data-form-type="other"
        data-lpignore="true"
        name={name ?? `text-field-${generatedName}`}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        type={type}
        value={value ?? ""}
      />
    </label>
  );
}

export function SelectField({
  autoComplete = "off",
  error,
  label,
  name,
  onChange,
  options,
  previousValue,
  value,
}: SelectFieldProps) {
  const searchInputName = useId();
  const selectInstanceId = useId();
  const searchInputUniqueName = useRef(`select-search-${Math.random().toString(36).slice(2)}`);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const diff = draftDiff(previousValue, value);
  const safeOptions = uniqueValues(value ? [...options, value] : options);
  const visibleOptions = safeOptions.filter((option) =>
    option.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  useEffect(() => {
    function closeOtherSelect(event: Event) {
      if ((event as CustomEvent<string>).detail !== selectInstanceId) setIsOpen(false);
    }
    window.addEventListener("select-field:open", closeOtherSelect);
    return () => window.removeEventListener("select-field:open", closeOtherSelect);
  }, [selectInstanceId]);

  useEffect(() => {
    if (!isOpen) setQuery("");
  }, [isOpen]);

  function toggleOpen() {
    setQuery("");
    setIsOpen((current) => {
      if (!current) window.dispatchEvent(new CustomEvent("select-field:open", { detail: selectInstanceId }));
      return !current;
    });
  }

  return (
    <div
      className={`relative grid min-w-0 flex-1 gap-1 text-right ${
        isOpen ? "z-[220] isolate" : "z-20"
      }`}
      ref={rootRef}
    >
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <PreviousValue changed={diff.changed} value={diff.previousText} />
      {error ? (
        <span className="text-xs font-bold text-rose-500">{error}</span>
      ) : null}
      <button
        className={`flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border bg-white px-3 text-right text-sm font-bold text-slate-800 outline-none transition hover:border-slate-300 focus:ring-2 dark:bg-[#132136] dark:text-slate-100 ${
          error
            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500"
            : diff.changed ? "border-amber-400 focus:border-amber-500 focus:ring-amber-500/20 dark:border-amber-400" : "border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 dark:border-slate-700"
        }`}
        data-enter-navigation="field"
        onClick={toggleOpen}
        onPointerDown={(event) => event.stopPropagation()}
        type="button"
      >
        <span className="truncate">{value || "انتخاب کنید"}</span>
        <span
          className={`text-xs text-slate-400 transition ${
            isOpen ? "rotate-180" : ""
          }`}
        >
          ⌄
        </span>
      </button>
      {isOpen && (
        <div className="absolute inset-x-0 top-full z-[230] mt-2 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl shadow-slate-950/25 ring-1 ring-slate-200/80 dark:border-slate-700 dark:bg-[#101c2d] dark:ring-slate-700/90 dark:shadow-black/50">
          <div className="absolute inset-0 bg-white dark:bg-[#101c2d]" />
          <div className="relative border-b border-slate-100 p-2 dark:border-slate-800">
            <input
              autoCapitalize="off"
              autoComplete={autoComplete}
              autoCorrect="off"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-[#07111f] dark:text-slate-100"
              data-form-type="other"
              data-lpignore="true"
              inputMode="search"
              name={name ? `${name}-search` : `${searchInputUniqueName.current}-${searchInputName}`}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={() => setQuery("")}
              onPointerDown={(event) => event.stopPropagation()}
              placeholder="جستجو..."
              spellCheck={false}
              value={query}
            />
          </div>
          <div className="relative max-h-56 overflow-y-auto bg-white dark:bg-[#101c2d]">
            {visibleOptions.length ? (
              visibleOptions.map((option) => (
                <button
                  className={`relative w-full bg-white px-3 py-2 text-right text-sm font-bold transition hover:bg-emerald-50 dark:bg-[#101c2d] dark:hover:bg-emerald-500/10 ${
                    option === value
                      ? "text-emerald-600 dark:text-emerald-300"
                      : "text-slate-700 dark:text-slate-200"
                  }`}
                  key={option}
                  onClick={() => {
                    onChange(option);
                    setIsOpen(false);
                    setQuery("");
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                  type="button"
                >
                  {option}
                </button>
              ))
            ) : (
              <div className="relative bg-white px-3 py-4 text-center text-xs font-bold text-slate-500 dark:bg-[#101c2d] dark:text-slate-400">
                نتیجه‌ای پیدا نشد
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ReadOnlyField({ label, previousValue, value }: ReadOnlyFieldProps) {
  const diff = draftDiff(previousValue, value);
  return (
    <label className="grid min-w-0 flex-1 gap-1 text-right">
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <PreviousValue changed={diff.changed} value={diff.previousText} />
      <div className={`flex h-10 min-w-0 items-center rounded-lg border bg-slate-50 px-3 text-sm font-black text-slate-600 dark:bg-[#07111f] dark:text-slate-300 ${diff.changed ? "border-amber-400 dark:border-amber-400" : "border-slate-200 dark:border-slate-700"}`}>
        {value === undefined || value === null || value === "" ? "-" : value}
      </div>
    </label>
  );
}

export function NumberField({
  error,
  helperText,
  label,
  onChange,
  previousValue,
  value,
  unit = "",
}: NumberFieldProps) {
  const displayValue = formatGroupedInputNumber(value);
  const diff = draftDiff(previousValue, value);

  return (
    <label className="grid min-w-0 flex-1 gap-1 text-right">
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <PreviousValue changed={diff.changed} value={diff.previousText} />
      {error ? (
        <span className="text-xs font-bold text-rose-500">{error}</span>
      ) : helperText ? (
        <span className="text-xs font-bold text-slate-400 dark:text-slate-500">
          {helperText}
        </span>
      ) : null}
      <div className="relative">
        <input
          className={`h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:ring-2 dark:bg-[#132136] dark:text-slate-100 ${
            unit ? "pl-16" : ""
          } ${
            error
              ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500"
              : diff.changed ? "border-amber-400 focus:border-amber-500 focus:ring-amber-500/20 dark:border-amber-400" : "border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 dark:border-slate-700"
          }`}
          inputMode="numeric"
          onChange={(event) => {
            const rawValue = String(event.target.value ?? "")
              .replace(/[^\d\u06F0-\u06F9\u0660-\u0669]/g, "");
            const parsed = parseNumber(rawValue);
            onChange(rawValue ? String(parsed) : "");
          }}
          value={displayValue}
        />
        {unit ? (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-bold text-slate-500 dark:text-slate-400">
            {unit}
          </span>
        ) : null}
      </div>
    </label>
  );
}

export function ValidatedPersianDateField({
  error,
  label,
  maxDate,
  minDate,
  onChange,
  previousValue,
  value,
}: ValidatedPersianDateFieldProps) {
  const inputValue = value ?? "";
  const diff = draftDiff(previousValue, value);

  return (
    <div className="relative z-20 grid min-w-0 flex-1 gap-1 text-right">
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <PreviousValue changed={diff.changed} value={diff.previousText} />
      {error ? (
        <span className="text-xs font-bold text-rose-500">{error}</span>
      ) : null}
      <DatePicker
        calendar={persian}
        calendarPosition="bottom-right"
        containerClassName="w-full"
        format="YYYY/MM/DD"
        locale={persianFa}
        maxDate={maxDate}
        minDate={minDate}
        zIndex={120}
        onChange={(date) => {
          const nextValue = date ? date.format("YYYY/MM/DD") : "";
          onChange(nextValue);
        }}
        render={(_, openCalendar) => (
          <input
            className={`h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm font-bold text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:bg-[#132136] dark:text-slate-100 ${
              error
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500"
                : diff.changed ? "border-amber-400 dark:border-amber-400" : "border-slate-200 dark:border-slate-700"
            }`}
            onChange={(event) => {
              const nextValue = toEnglishDigits(event.target.value);
              onChange(nextValue);
            }}
            onClick={openCalendar}
            onFocus={openCalendar}
            placeholder="1404/03/26"
            value={inputValue}
          />
        )}
        value={isValidPersianDateInput(inputValue).isValid ? inputValue : null}
      />
    </div>
  );
}
