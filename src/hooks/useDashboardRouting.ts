import { useEffect, useState } from "react";

export type AppMode = "admin" | "dashboard" | "home" | "reporting";

const routes: Record<string, AppMode> = {
  "/admin": "admin",
  "/": "home",
  "/home": "home",
  "/dashboard": "dashboard",
  "/reporting": "reporting",
};

const paths: Record<AppMode, string> = {
  admin: "/admin/bug-reports",
  dashboard: "/dashboard",
  home: "/home",
  reporting: "/reporting",
};

function modeFromPath() {
  const rootPath = `/${window.location.pathname.split("/").filter(Boolean)[0] ?? ""}`;
  return routes[rootPath] ?? "home";
}

export function useDashboardRouting() {
  const [mode, setMode] = useState<AppMode>(modeFromPath);
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const [routeLoaderMode, setRouteLoaderMode] = useState<AppMode>(modeFromPath);

  function showRouteLoader(nextMode: AppMode) {
    setRouteLoaderMode(nextMode);
    setIsRouteLoading(true);
    window.setTimeout(() => {
      setMode(nextMode);
      setIsRouteLoading(false);
    }, 150);
  }

  useEffect(() => {
    function handlePopState() {
      showRouteLoader(modeFromPath());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function navigate(nextMode: AppMode) {
    if (nextMode === mode) return;

    window.history.pushState({}, "", paths[nextMode]);
    showRouteLoader(nextMode);
  }

  return {
    isRouteLoading,
    mode,
    navigate,
    routeLoaderMode,
  };
}
