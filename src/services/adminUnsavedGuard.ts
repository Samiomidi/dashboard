type StoredAdminInput = {
  checked?: boolean;
  tagName: string;
  type?: string;
  value: string;
};

type StoredAdminSelect = {
  label: string;
  value: string;
};

type StoredAdminDraft = {
  inputs: StoredAdminInput[];
  path: string;
  savedAt: string;
  selects: StoredAdminSelect[];
};

const ADMIN_DRAFT_KEY = "dashboard-admin-unsaved-draft-v1";
const INSTALL_FLAG = "__dashboardAdminUnsavedGuardInstalled";
const RESTORE_MESSAGE = "نسخه ذخیره‌نشده قبلی بازیابی شد. پس از بررسی، تغییرات را ثبت نهایی کنید.";

let isRestoringAdminDraft = false;

const adminTabRoutes: Record<string, string> = {
  "گزارش‌های باگ": "/admin/bug-reports",
  "نوع کارفرما": "/admin/client-types",
  "کارفرماها": "/admin/clients",
  "وضعیت‌های کلان": "/admin/statuses",
  "مدیران پروژه": "/admin/managers",
  "مراکز هزینه": "/admin/cost-centers",
  "پروژه‌ها و تخصیص‌ها": "/admin/projects",
};

const adminTabLabels = Object.keys(adminTabRoutes);
const navigationLabels = new Set([...adminTabLabels, "بازگشت به خانه"]);
const safeSaveLabels = ["ذخیره این تب", "ثبت نهایی"];
const dirtyActionLabels = ["افزودن", "حذف", "ورود اکسل", "ورود اطلاعات", "تأیید و ثبت", "در نظر نگرفتن"];

function isAdminPath() {
  return window.location.pathname.startsWith("/admin");
}

function isVisible(element: Element) {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0 || element.getClientRects().length > 0;
}

function cleanText(value: string | null | undefined) {
  return String(value ?? "").replace("⌄", "").trim();
}

function buttonText(button: HTMLButtonElement | null | undefined) {
  return cleanText(button?.textContent);
}

function findButtonByText(text: string) {
  return Array.from(document.getElementsByTagName("button")).find((button) => buttonText(button) === text);
}

function findButtonContainingText(text: string) {
  return Array.from(document.getElementsByTagName("button")).find((button) => buttonText(button).includes(text));
}

function saveTabButton() {
  return Array.from(document.getElementsByTagName("button")).find((button) => buttonText(button) === "ذخیره این تب");
}

function isAdminDirty() {
  const button = saveTabButton();
  return Boolean(button && !button.disabled);
}

function activeAdminTabLabel() {
  const pathLabel = Object.entries(adminTabRoutes).find(([, path]) => path === window.location.pathname)?.[0];
  if (pathLabel) return pathLabel;
  return adminTabLabels.find((label) => {
    const button = findButtonByText(label);
    return Boolean(button?.className && String(button.className).includes("bg-emerald"));
  }) ?? "بخش فعلی";
}

function adminInputs() {
  return Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("main input:not([type='file']), main textarea, main select")).filter(isVisible);
}

function adminCustomSelects() {
  return Array.from(document.querySelectorAll<HTMLButtonElement>("main button[type='button']"))
    .map((button) => {
      const value = cleanText(button.querySelector("span")?.textContent ?? button.textContent);
      const container = button.closest("div");
      const label = cleanText(container?.querySelector(":scope > span")?.textContent);
      return { button, label, value };
    })
    .filter((item) => item.label && item.value && item.value !== "انتخاب کنید" && !navigationLabels.has(item.value) && item.value !== "ذخیره این تب" && item.value !== "خروجی اکسل همین بخش" && item.value !== "ورود اکسل همین بخش");
}

function readStoredAdminDraft(): StoredAdminDraft | null {
  try {
    const stored = window.localStorage.getItem(ADMIN_DRAFT_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as StoredAdminDraft;
    if (!parsed?.path || (!parsed.inputs?.length && !parsed.selects?.length)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredAdminDraft() {
  if (!isAdminPath() || isRestoringAdminDraft) return;

  if (!isAdminDirty()) {
    clearStoredAdminDraft();
    return;
  }

  const inputs = adminInputs().map((field) => ({
    checked: field instanceof HTMLInputElement ? field.checked : undefined,
    tagName: field.tagName,
    type: field instanceof HTMLInputElement ? field.type : undefined,
    value: field.value,
  }));

  const selects = adminCustomSelects().map(({ label, value }) => ({ label, value }));

  window.localStorage.setItem(
    ADMIN_DRAFT_KEY,
    JSON.stringify({ inputs, path: window.location.pathname, savedAt: new Date().toISOString(), selects }),
  );
  renderDraftBadge();
}

function clearStoredAdminDraft() {
  window.localStorage.removeItem(ADMIN_DRAFT_KEY);
  document.getElementById("admin-unsaved-draft-badge")?.remove();
}

function hasStoredAdminDraft() {
  return Boolean(readStoredAdminDraft());
}

function setNativeValue(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const prototype = Object.getPrototypeOf(element);
  const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  descriptor?.set?.call(element, value);
}

function dispatchFieldEvents(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function ensureEnoughInputs(targetCount: number) {
  let tries = 0;
  while (adminInputs().length < targetCount && tries < 8) {
    const addButton = findButtonContainingText("افزودن");
    if (!addButton) break;
    addButton.click();
    tries += 1;
  }
}

function chooseCustomSelectValue(savedSelect: StoredAdminSelect) {
  const select = adminCustomSelects().find((item) => item.label === savedSelect.label);
  if (!select || buttonText(select.button) === savedSelect.value) return;

  select.button.click();
  window.setTimeout(() => {
    const optionButton = Array.from(document.getElementsByTagName("button")).find((button) => buttonText(button) === savedSelect.value);
    optionButton?.click();
  }, 80);
}

function restoreStoredAdminDraft() {
  const draft = readStoredAdminDraft();
  if (!draft || !isAdminPath()) return;

  isRestoringAdminDraft = true;
  document.getElementById("admin-unsaved-guard-modal")?.remove();

  if (draft.path && window.location.pathname !== draft.path) {
    window.history.replaceState({}, "", draft.path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }

  const tabLabel = Object.entries(adminTabRoutes).find(([, path]) => path === draft.path)?.[0];
  if (tabLabel) {
    window.setTimeout(() => findButtonByText(tabLabel)?.click(), 350);
  }

  [750, 1300, 2100].forEach((delay) => {
    window.setTimeout(() => {
      ensureEnoughInputs(draft.inputs?.length ?? 0);
      const inputs = adminInputs();
      draft.inputs?.forEach((savedInput, index) => {
        const field = inputs[index];
        if (!field) return;
        if (field instanceof HTMLInputElement && savedInput.type === "checkbox") {
          field.checked = Boolean(savedInput.checked);
        }
        setNativeValue(field, savedInput.value);
        dispatchFieldEvents(field);
      });
      draft.selects?.forEach(chooseCustomSelectValue);
      renderDraftBadge(RESTORE_MESSAGE);
    }, delay);
  });

  window.setTimeout(() => {
    isRestoringAdminDraft = false;
    renderDraftBadge(RESTORE_MESSAGE);
  }, 2700);
}

function renderDraftBadge(message = "تغییرات ذخیره‌نشده پنل ادمین موقتاً روی همین دستگاه نگهداری شده است.") {
  if (!isAdminPath() || !isAdminDirty()) {
    document.getElementById("admin-unsaved-draft-badge")?.remove();
    return;
  }

  let badge = document.getElementById("admin-unsaved-draft-badge");
  if (!badge) {
    badge = document.createElement("div");
    badge.id = "admin-unsaved-draft-badge";
    badge.dir = "rtl";
    badge.className = "fixed left-4 bottom-4 z-[390] max-w-md rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold leading-7 text-emerald-700 shadow-xl shadow-slate-900/15 dark:bg-emerald-500/10 dark:text-emerald-300";
    document.body.appendChild(badge);
  }
  badge.textContent = message;
}

function confirmCopy(targetText: string) {
  const currentTab = activeAdminTabLabel();
  if (targetText === "بازگشت به خانه") {
    return {
      confirmLabel: "خروج از صفحه",
      description: "در صورت خروج از این صفحه، تغییرات ذخیره‌نشده پنل ادمین حذف می‌شود و صفحه اصلی نمایش داده می‌شود.",
      title: "آیا از خروج از صفحه اطمینان دارید؟",
    };
  }

  return {
    confirmLabel: "تغییر تب",
    description: `در صورت تغییر تب، تغییرات ذخیره‌نشده بخش «${currentTab}» حذف می‌شود و تب «${targetText}» با آخرین اطلاعات ثبت‌شده نمایش داده می‌شود.`,
    title: "آیا از تغییر تب اطمینان دارید؟",
  };
}

function showConfirm(targetText: string, onConfirm: () => void) {
  if (isRestoringAdminDraft) return;
  document.getElementById("admin-unsaved-guard-modal")?.remove();
  const copy = confirmCopy(targetText);

  const overlay = document.createElement("div");
  overlay.id = "admin-unsaved-guard-modal";
  overlay.dir = "rtl";
  overlay.className = "fixed inset-0 z-[400] flex items-end justify-center overflow-y-auto bg-slate-950/60 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm sm:items-center sm:p-6";
  overlay.innerHTML = `
    <button aria-label="بستن پنجره تایید" class="fixed inset-0 cursor-default" type="button" data-admin-guard-cancel></button>
    <div class="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/25 dark:border-slate-700 dark:bg-[#0b1626] dark:shadow-black/50">
      <div class="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5 dark:border-slate-800">
        <div class="flex min-w-0 items-start gap-3">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
            <svg class="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" x2="12" y1="8" y2="12"></line><line x1="12" x2="12.01" y1="16" y2="16"></line></svg>
          </div>
          <div class="min-w-0">
            <h3 class="text-base font-black text-slate-900 dark:text-white">${copy.title}</h3>
          </div>
        </div>
        <button aria-label="بستن" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200" type="button" data-admin-guard-cancel>
          <svg class="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>
        </button>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto px-4 py-4 text-sm leading-7 text-slate-600 sm:px-5 dark:text-slate-300">${copy.description}</div>
      <div class="shrink-0 border-t border-slate-100 px-4 py-4 sm:px-5 dark:border-slate-800">
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button class="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 dark:border-slate-700 dark:bg-[#132136] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100" type="button" data-admin-guard-cancel>انصراف</button>
          <button class="h-11 rounded-xl bg-rose-600 px-4 text-sm font-black text-white transition hover:bg-rose-700 dark:bg-rose-500 dark:text-rose-950 dark:hover:bg-rose-400" type="button" data-admin-guard-confirm>${copy.confirmLabel}</button>
        </div>
      </div>
    </div>`;

  function close() {
    overlay.remove();
    document.removeEventListener("keydown", handleKeyDown);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") close();
  }

  overlay.querySelectorAll("[data-admin-guard-cancel]").forEach((button) => button.addEventListener("click", close));
  overlay.querySelector("[data-admin-guard-confirm]")?.addEventListener("click", () => {
    clearStoredAdminDraft();
    close();
    onConfirm();
  });
  document.addEventListener("keydown", handleKeyDown);
  document.body.appendChild(overlay);
}

function shouldMarkDirty(buttonText: string) {
  return dirtyActionLabels.some((label) => buttonText.includes(label));
}

function shouldClearAfterClick(buttonText: string) {
  return safeSaveLabels.some((label) => buttonText.includes(label));
}

function refreshDraftBadgeSoon() {
  window.setTimeout(() => {
    if (isAdminDirty()) {
      writeStoredAdminDraft();
    } else {
      clearStoredAdminDraft();
    }
  }, 160);
}

export function installAdminUnsavedGuard() {
  const globalWindow = window as typeof window & { [key: string]: boolean | undefined };
  if (globalWindow[INSTALL_FLAG]) return;
  globalWindow[INSTALL_FLAG] = true;

  function markDirtySoon() {
    if (!isAdminPath() || isRestoringAdminDraft) return;
    refreshDraftBadgeSoon();
  }

  document.addEventListener("input", markDirtySoon, true);
  document.addEventListener("change", markDirtySoon, true);

  document.addEventListener(
    "click",
    (event) => {
      if (!isAdminPath()) return;
      const button = (event.target as HTMLElement).closest("button");
      if (!button) return;
      const text = buttonText(button);

      if (isRestoringAdminDraft) return;

      if (navigationLabels.has(text) && isAdminDirty()) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        showConfirm(text, () => window.setTimeout(() => button.click(), 40));
        return;
      }

      if (shouldClearAfterClick(text)) {
        window.setTimeout(clearStoredAdminDraft, 700);
        return;
      }

      if (shouldMarkDirty(text) || text) {
        markDirtySoon();
      }
    },
    true,
  );

  const observer = new MutationObserver(() => {
    if (!isAdminPath() || isRestoringAdminDraft) return;
    if (isAdminDirty()) renderDraftBadge();
    else clearStoredAdminDraft();
  });

  observer.observe(document.body, { attributes: true, childList: true, subtree: true });

  window.addEventListener("beforeunload", () => {
    if (!isAdminPath() || !isAdminDirty()) return;
    writeStoredAdminDraft();
  });

  window.addEventListener("popstate", () => {
    if (!isAdminPath() || !hasStoredAdminDraft()) return;
    renderDraftBadge(RESTORE_MESSAGE);
  });

  [700, 1400, 2400].forEach((delay) => window.setTimeout(restoreStoredAdminDraft, delay));
}
