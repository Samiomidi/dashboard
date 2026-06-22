type StoredAdminField = {
  checked?: boolean;
  tagName: string;
  type?: string;
  value: string;
};

type StoredAdminDraft = {
  fields: StoredAdminField[];
  path: string;
  savedAt: string;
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

const navigationLabels = new Set([...Object.keys(adminTabRoutes), "بازگشت به خانه"]);
const safeSaveLabels = ["ذخیره این تب", "ثبت نهایی"];
const dirtyActionLabels = ["افزودن", "حذف", "ورود اکسل", "ورود اطلاعات", "تأیید و ثبت", "در نظر نگرفتن"];

function isAdminPath() {
  return window.location.pathname.startsWith("/admin");
}

function isVisible(element: Element) {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0 || element.getClientRects().length > 0;
}

function adminFields() {
  return Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("main input:not([type='file']), main textarea, main select")).filter(isVisible);
}

function readStoredAdminDraft(): StoredAdminDraft | null {
  try {
    const stored = window.localStorage.getItem(ADMIN_DRAFT_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as StoredAdminDraft;
    if (!parsed?.fields?.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredAdminDraft() {
  if (!isAdminPath() || isRestoringAdminDraft) return;
  const fields = adminFields().map((field) => ({
    checked: field instanceof HTMLInputElement ? field.checked : undefined,
    tagName: field.tagName,
    type: field instanceof HTMLInputElement ? field.type : undefined,
    value: field.value,
  }));

  if (!fields.length) return;
  window.localStorage.setItem(
    ADMIN_DRAFT_KEY,
    JSON.stringify({ fields, path: window.location.pathname, savedAt: new Date().toISOString() }),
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

function findButtonByText(text: string) {
  return Array.from(document.getElementsByTagName("button")).find((button) => button.textContent?.trim() === text);
}

function findButtonContainingText(text: string) {
  return Array.from(document.getElementsByTagName("button")).find((button) => button.textContent?.includes(text));
}

function ensureEnoughFields(targetCount: number) {
  let tries = 0;
  while (adminFields().length < targetCount && tries < 8) {
    const addButton = findButtonContainingText("افزودن");
    if (!addButton) break;
    addButton.click();
    tries += 1;
  }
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
      ensureEnoughFields(draft.fields.length);
      const fields = adminFields();
      draft.fields.forEach((savedField, index) => {
        const field = fields[index];
        if (!field) return;
        if (field instanceof HTMLInputElement && savedField.type === "checkbox") {
          field.checked = Boolean(savedField.checked);
        }
        setNativeValue(field, savedField.value);
        dispatchFieldEvents(field);
      });
      renderDraftBadge(RESTORE_MESSAGE);
    }, delay);
  });

  window.setTimeout(() => {
    isRestoringAdminDraft = false;
    renderDraftBadge(RESTORE_MESSAGE);
  }, 2600);
}

function renderDraftBadge(message = "تغییرات ذخیره‌نشده پنل ادمین موقتاً روی همین دستگاه نگهداری شده است.") {
  if (!isAdminPath()) return;
  let badge = document.getElementById("admin-unsaved-draft-badge");
  if (!badge) {
    badge = document.createElement("div");
    badge.id = "admin-unsaved-draft-badge";
    badge.dir = "rtl";
    badge.style.position = "fixed";
    badge.style.left = "16px";
    badge.style.bottom = "16px";
    badge.style.zIndex = "390";
    badge.style.maxWidth = "420px";
    badge.style.border = "1px solid rgba(16, 185, 129, 0.35)";
    badge.style.borderRadius = "16px";
    badge.style.background = "rgba(236, 253, 245, 0.98)";
    badge.style.color = "#047857";
    badge.style.padding = "12px 14px";
    badge.style.fontSize = "12px";
    badge.style.fontWeight = "800";
    badge.style.lineHeight = "1.9";
    badge.style.boxShadow = "0 16px 40px rgba(15, 23, 42, 0.18)";
    document.body.appendChild(badge);
  }
  badge.textContent = message;
}

function showConfirm(onConfirm: () => void) {
  if (isRestoringAdminDraft) return;
  const previousOverlay = document.getElementById("admin-unsaved-guard-modal");
  previousOverlay?.remove();

  const overlay = document.createElement("div");
  overlay.id = "admin-unsaved-guard-modal";
  overlay.dir = "rtl";
  overlay.style.position = "fixed";
  overlay.style.inset = "0";
  overlay.style.zIndex = "400";
  overlay.style.display = "flex";
  overlay.style.alignItems = window.matchMedia("(min-width: 640px)").matches ? "center" : "flex-end";
  overlay.style.justifyContent = "center";
  overlay.style.overflowY = "auto";
  overlay.style.background = "rgba(2, 6, 23, 0.6)";
  overlay.style.backdropFilter = "blur(4px)";
  overlay.style.padding = window.matchMedia("(min-width: 640px)").matches ? "24px" : "12px 8px max(12px, env(safe-area-inset-bottom))";

  const backdropButton = document.createElement("button");
  backdropButton.type = "button";
  backdropButton.setAttribute("aria-label", "بستن پنجره تایید");
  backdropButton.style.position = "fixed";
  backdropButton.style.inset = "0";
  backdropButton.style.cursor = "default";
  backdropButton.style.border = "0";
  backdropButton.style.background = "transparent";

  const card = document.createElement("div");
  card.style.position = "relative";
  card.style.display = "flex";
  card.style.maxHeight = "calc(100dvh - 1.5rem)";
  card.style.width = "100%";
  card.style.maxWidth = "32rem";
  card.style.flexDirection = "column";
  card.style.overflow = "hidden";
  card.style.borderRadius = "16px";
  card.style.border = "1px solid #e2e8f0";
  card.style.background = "#ffffff";
  card.style.boxShadow = "0 25px 50px -12px rgba(15, 23, 42, 0.25)";
  card.style.fontFamily = "Tahoma, Arial, sans-serif";

  const header = document.createElement("div");
  header.style.display = "flex";
  header.style.flexShrink = "0";
  header.style.alignItems = "flex-start";
  header.style.justifyContent = "space-between";
  header.style.gap = "12px";
  header.style.borderBottom = "1px solid #f1f5f9";
  header.style.padding = "16px 20px";

  const headerStart = document.createElement("div");
  headerStart.style.display = "flex";
  headerStart.style.minWidth = "0";
  headerStart.style.alignItems = "flex-start";
  headerStart.style.gap = "12px";

  const iconBox = document.createElement("div");
  iconBox.style.display = "flex";
  iconBox.style.height = "40px";
  iconBox.style.width = "40px";
  iconBox.style.flexShrink = "0";
  iconBox.style.alignItems = "center";
  iconBox.style.justifyContent = "center";
  iconBox.style.borderRadius = "12px";
  iconBox.style.background = "#fff1f2";
  iconBox.style.color = "#e11d48";
  iconBox.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" x2="12" y1="8" y2="12"></line><line x1="12" x2="12.01" y1="16" y2="16"></line></svg>`;

  const titleWrap = document.createElement("div");
  titleWrap.style.minWidth = "0";

  const title = document.createElement("h3");
  title.textContent = "تغییرات ذخیره‌نشده دارید";
  title.style.margin = "0";
  title.style.color = "#0f172a";
  title.style.fontSize = "16px";
  title.style.fontWeight = "900";

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "بستن");
  closeButton.style.display = "flex";
  closeButton.style.height = "40px";
  closeButton.style.width = "40px";
  closeButton.style.flexShrink = "0";
  closeButton.style.alignItems = "center";
  closeButton.style.justifyContent = "center";
  closeButton.style.border = "0";
  closeButton.style.borderRadius = "8px";
  closeButton.style.background = "transparent";
  closeButton.style.color = "#94a3b8";
  closeButton.style.cursor = "pointer";
  closeButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>`;

  const body = document.createElement("div");
  body.style.minHeight = "0";
  body.style.flex = "1";
  body.style.overflowY = "auto";
  body.style.padding = "16px 20px";
  body.style.color = "#475569";
  body.style.fontSize = "14px";
  body.style.lineHeight = "1.9";
  body.textContent = "در پنل ادمین اطلاعاتی تغییر کرده که هنوز ذخیره نشده است. در صورت ادامه، تغییرات ذخیره‌نشده این بخش کنار گذاشته می‌شود.";

  const footer = document.createElement("div");
  footer.style.flexShrink = "0";
  footer.style.borderTop = "1px solid #f1f5f9";
  footer.style.padding = "16px 20px";

  const actions = document.createElement("div");
  actions.style.display = "flex";
  actions.style.flexDirection = window.matchMedia("(min-width: 640px)").matches ? "row" : "column-reverse";
  actions.style.gap = "8px";
  actions.style.justifyContent = "flex-end";

  const cancelButton = document.createElement("button");
  cancelButton.type = "button";
  cancelButton.textContent = "انصراف";
  cancelButton.style.height = "44px";
  cancelButton.style.borderRadius = "12px";
  cancelButton.style.border = "1px solid #e2e8f0";
  cancelButton.style.background = "#ffffff";
  cancelButton.style.color = "#475569";
  cancelButton.style.padding = "0 16px";
  cancelButton.style.fontSize = "14px";
  cancelButton.style.fontWeight = "900";
  cancelButton.style.cursor = "pointer";

  const confirmButton = document.createElement("button");
  confirmButton.type = "button";
  confirmButton.textContent = "خروج بدون ذخیره";
  confirmButton.style.height = "44px";
  confirmButton.style.borderRadius = "12px";
  confirmButton.style.border = "0";
  confirmButton.style.background = "#dc2626";
  confirmButton.style.color = "#ffffff";
  confirmButton.style.padding = "0 16px";
  confirmButton.style.fontSize = "14px";
  confirmButton.style.fontWeight = "900";
  confirmButton.style.cursor = "pointer";

  function close() {
    overlay.remove();
    document.removeEventListener("keydown", handleKeyDown);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") close();
  }

  backdropButton.addEventListener("click", close);
  closeButton.addEventListener("click", close);
  cancelButton.addEventListener("click", close);
  confirmButton.addEventListener("click", () => {
    clearStoredAdminDraft();
    close();
    onConfirm();
  });
  document.addEventListener("keydown", handleKeyDown);

  titleWrap.appendChild(title);
  headerStart.appendChild(iconBox);
  headerStart.appendChild(titleWrap);
  header.appendChild(headerStart);
  header.appendChild(closeButton);
  actions.appendChild(cancelButton);
  actions.appendChild(confirmButton);
  footer.appendChild(actions);
  card.appendChild(header);
  card.appendChild(body);
  card.appendChild(footer);
  overlay.appendChild(backdropButton);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
}

function shouldMarkDirty(buttonText: string) {
  return dirtyActionLabels.some((label) => buttonText.includes(label));
}

function shouldClearAfterClick(buttonText: string) {
  return safeSaveLabels.some((label) => buttonText.includes(label));
}

export function installAdminUnsavedGuard() {
  const globalWindow = window as typeof window & { [INSTALL_FLAG]?: boolean };
  if (globalWindow[INSTALL_FLAG]) return;
  globalWindow[INSTALL_FLAG] = true;

  function markDirtySoon() {
    if (!isAdminPath() || isRestoringAdminDraft) return;
    window.setTimeout(writeStoredAdminDraft, 80);
  }

  document.addEventListener("input", markDirtySoon, true);
  document.addEventListener("change", markDirtySoon, true);

  document.addEventListener(
    "click",
    (event) => {
      if (!isAdminPath()) return;
      const button = (event.target as HTMLElement).closest("button");
      if (!button) return;
      const text = button.textContent?.trim() ?? "";

      if (isRestoringAdminDraft) {
        return;
      }

      if (navigationLabels.has(text) && hasStoredAdminDraft()) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        showConfirm(() => window.setTimeout(() => button.click(), 40));
        return;
      }

      if (shouldClearAfterClick(text)) {
        window.setTimeout(clearStoredAdminDraft, 700);
        return;
      }

      if (shouldMarkDirty(text)) {
        markDirtySoon();
      }
    },
    true,
  );

  window.addEventListener("beforeunload", (event) => {
    if (!isAdminPath() || !hasStoredAdminDraft()) return;
    writeStoredAdminDraft();
    event.preventDefault();
    event.returnValue = "";
  });

  window.addEventListener("popstate", () => {
    if (!isAdminPath() || !hasStoredAdminDraft()) return;
    renderDraftBadge(RESTORE_MESSAGE);
  });

  [700, 1400, 2400].forEach((delay) => window.setTimeout(restoreStoredAdminDraft, delay));
}
