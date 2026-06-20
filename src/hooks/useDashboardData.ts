import { useEffect, useState } from "react";
import { deriveProject, normalizeAdminData } from "../services/dashboardDataService";
import {
  clearTemporaryDashboardDraft,
  DASHBOARD_DATA_API,
  loadTemporaryDashboardDraft,
  writeDashboardData,
  writeTemporaryDashboardDraft,
} from "../services/dashboardStorage";
import type { DashboardData, ProjectRecord } from "../types/dashboard";

type UseDashboardDataOptions = {
  initialData: DashboardData;
  onRemoteDataLoaded?: (data: DashboardData) => void;
};

export function useDashboardData({
  initialData,
  onRemoteDataLoaded,
}: UseDashboardDataOptions) {
  const [dashboardData, setDashboardData] = useState(initialData);
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => loadTemporaryDashboardDraft()?.id ?? initialData.projects[0]?.id,
  );
  const [pendingDraft, setPendingDraftState] = useState<ProjectRecord | null>(() => loadTemporaryDashboardDraft());

  function setPendingDraft(nextDraft: ProjectRecord | null) {
    if (nextDraft) {
      writeTemporaryDashboardDraft(nextDraft);
    } else {
      clearTemporaryDashboardDraft();
    }

    setPendingDraftState(nextDraft);
  }

  useEffect(() => {
    fetch(DASHBOARD_DATA_API)
      .then((response) => (response.ok ? response.json() : null))
      .then((remoteData) => {
        if (!remoteData) return;
        const normalized = normalizeAdminData(remoteData);
        setDashboardData(normalized);
        setSelectedProjectId(normalized.projects[0]?.id);
        onRemoteDataLoaded?.(normalized);
      })
      .catch(() => {});
  }, [onRemoteDataLoaded]);

  function persistData(nextData: DashboardData) {
    const normalized = normalizeAdminData(nextData);
    setPendingDraft(null);
    setDashboardData(normalized);
    setSelectedProjectId(normalized.projects[0]?.id);
    writeDashboardData(normalized).catch(() => {});
    return normalized;
  }

  function saveProject(nextProject: ProjectRecord) {
    const calculated = deriveProject(nextProject);

    setPendingDraft(calculated);
    setDashboardData((current) => {
      const normalized = normalizeAdminData({
        ...current,
        projects: current.projects.map((project) =>
          project.id === calculated.id ? calculated : project,
        ),
      });
      writeDashboardData(normalized).catch(() => {});
      return normalized;
    });

    setSelectedProjectId(calculated.id);
    return calculated;
  }

  return {
    dashboardData,
    pendingDraft,
    persistData,
    saveProject,
    selectedProjectId,
    setPendingDraft,
    setSelectedProjectId,
  };
}
