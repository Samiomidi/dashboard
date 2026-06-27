import { useCallback, useEffect, useState } from "react";

export type AppMode = "admin" | "dashboard" | "home" | "inbox" | "reporting";

const routes: Record<string, AppMode> = {
  "/admin": "admin",
  "/": "home",
  "/home": "home",
  "/inbox": "inbox",
  "/dashboard": "dashboard",
  "/reporting": "reporting",
};

const paths: Record<AppMode, string> = {
  admin: "/admin/bug-reports",
  dashboard: "/dashboard",
  home: "/home",
  inbox: "/inbox",
  reporting: "/reporting",
};

function modeFromPath() {
  const rootPath = `/${window.location.pathname.split("/").filter(Boolean)[0] ?? ""}`;
  return routes[rootPath] ?? "home";
}

export function useDashboardRouting() {
  const [mode, setMode] = useState<AppMode>(modeFromPath);
  const [routeLoaderMode, setRouteLoaderMode] = useState<AppMode>(modeFromPath);

  const applyRoute = useCallback((nextMode: AppMode) => {
    setRouteLoaderMode(nextMode);
    setMode(nextMode);
  }, []);

  useEffect(() => {
    function handlePopState() {
      applyRoute(modeFromPath());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [applyRoute]);

  const navigate = useCallback((nextMode: AppMode) => {
    if (nextMode === mode) return;

    window.history.pushState({}, "", paths[nextMode]);
    applyRoute(nextMode);
  }, [applyRoute, mode]);

  return {
    isRouteLoading: false,
    mode,
    navigate,
    routeLoaderMode,
  };
}
