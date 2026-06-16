export const THEME_STORAGE_KEY = "dashboard-theme";

export function loadStoredTheme() {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

export function saveStoredTheme(theme: "dark" | "light") {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage failures and keep the UI responsive.
  }
}
