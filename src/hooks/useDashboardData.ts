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

function replaceProjectWithDraft(data: DashboardData, draft: ProjectRecord | null) {
  if (!draft) return normalizeAdminData(data);

  return normalizeAdminData({
    ...data,
    projects: data.projects.map((project) =>
      project.id === draft.id ? draft : project,
    ),
  });
}

export function useDashboardData({
  initialData,
  onRemoteDataLoaded,
}: UseDashboardDataOptions) {
  const initialTemporaryDraft = loadTemporaryDashboardDraft();
  const [dashboardData, setDashboardData] = useState(() =>
    replaceProjectWithDraft(initialData, initialTemporaryDraft),
  );
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => initialTemporaryDraft?.id ?? initialData.projects[0]?.id,
  );
  const [pendingDraft, setPendingDraftState] = useState<ProjectRecord | null>(initialTemporaryDraft);

  function setPendingDraft(nextDraft: ProjectRecord | null) {
    if (nextDraft) {
      writeTemporaryDashboardDraft(nextDraft);
    } else {
      clearTemporaryDashboardDraft();
    }

    setPendingDraftState(nextDraft);
  }

  useEffect(() => {
    fetch(`${DASHBOARD_DATA_API}?t=${Date.now()}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((remoteData) => {
        if (!remoteData) return;
        const normalized = normalizeAdminData(remoteData);
        const temporaryDraft = loadTemporaryDashboardDraft();
        const nextData = replaceProjectWithDraft(normalized, temporaryDraft);
        setDashboardData(nextData);
        setSelectedProjectId(temporaryDraft?.id ?? normalized.projects[0]?.id);
        if (temporaryDraft) setPendingDraftState(temporaryDraft);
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
    setDashboardData((current) => replaceProjectWithDraft(current, calculated));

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
