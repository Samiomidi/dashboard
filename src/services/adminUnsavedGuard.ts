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
  document.getElementById("admin-unsaved-guard-modal")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "admin-unsaved-guard-modal";
  overlay.dir = "rtl";
  overlay.style.position = "fixed";
  overlay.style.inset = "0";
  overlay.style.zIndex = "420";
  overlay.style.display = "flex";
  overlay.style.alignItems = "center";
  overlay.style.justifyContent = "center";
  overlay.style.background = "rgba(15, 23, 42, 0.78)";
  overlay.style.backdropFilter = "blur(8px)";
  overlay.innerHTML = `
    <div style="width:min(92vw,460px);border-radius:24px;background:#fff;padding:22px;border:1px solid #fecaca;box-shadow:0 30px 80px rgba(0,0,0,.35);font-family:Tahoma,Arial,sans-serif;text-align:right">
      <h2 style="margin:0;color:#0f172a;font-size:18px;font-weight:900">تغییرات ذخیره‌نشده دارید</h2>
      <p style="margin:12px 0 0;color:#475569;font-size:13px;font-weight:700;line-height:2">در پنل ادمین اطلاعاتی تغییر کرده که هنوز ذخیره نشده است. اگر ادامه دهید، پیش‌نویس موقت کنار گذاشته می‌شود.</p>
      <div style="display:flex;gap:10px;margin-top:20px;justify-content:flex-end;flex-wrap:wrap">
        <button data-admin-guard-cancel type="button" style="height:40px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-weight:900;padding:0 16px;cursor:pointer">ادامه ویرایش</button>
        <button data-admin-guard-confirm type="button" style="height:40px;border-radius:12px;border:0;background:#dc2626;color:#fff;font-weight:900;padding:0 16px;cursor:pointer">خروج بدون ذخیره</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  overlay.querySelector("[data-admin-guard-cancel]")?.addEventListener("click", () => overlay.remove());
  overlay.querySelector("[data-admin-guard-confirm]")?.addEventListener("click", () => {
    clearStoredAdminDraft();
    overlay.remove();
    onConfirm();
  });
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
