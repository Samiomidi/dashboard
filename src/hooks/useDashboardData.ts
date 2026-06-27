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
  draftOwnerId: string;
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
  draftOwnerId,
  initialData,
  onRemoteDataLoaded,
}: UseDashboardDataOptions) {
  const initialTemporaryDraft = loadTemporaryDashboardDraft(draftOwnerId);
  const [finalData, setFinalData] = useState(() => normalizeAdminData(initialData));
  const [dashboardData, setDashboardData] = useState(() =>
    replaceProjectWithDraft(initialData, initialTemporaryDraft),
  );
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => initialTemporaryDraft?.id ?? initialData.projects[0]?.id,
  );
  const [pendingDraft, setPendingDraftState] = useState<ProjectRecord | null>(initialTemporaryDraft);

  function setPendingDraft(nextDraft: ProjectRecord | null) {
    if (nextDraft) {
      writeTemporaryDashboardDraft(draftOwnerId, nextDraft);
    } else {
      clearTemporaryDashboardDraft(draftOwnerId);
    }

    setPendingDraftState(nextDraft);
  }

  useEffect(() => {
    let active = true;
    fetch(`${DASHBOARD_DATA_API}?t=${Date.now()}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((remoteData) => {
        if (!active || !remoteData) return;
        const normalized = normalizeAdminData(remoteData);
        const temporaryDraft = loadTemporaryDashboardDraft(draftOwnerId);
        const nextData = replaceProjectWithDraft(normalized, temporaryDraft);
        setFinalData(normalized);
        setDashboardData(nextData);
        setSelectedProjectId(temporaryDraft?.id ?? normalized.projects[0]?.id);
        setPendingDraftState(temporaryDraft);
        onRemoteDataLoaded?.(normalized);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [draftOwnerId, onRemoteDataLoaded]);

  useEffect(() => {
    const temporaryDraft = loadTemporaryDashboardDraft(draftOwnerId);
    setPendingDraftState(temporaryDraft);
    setDashboardData(replaceProjectWithDraft(finalData, temporaryDraft));
    setSelectedProjectId(temporaryDraft?.id ?? finalData.projects[0]?.id);
  }, [draftOwnerId]);

  function persistData(nextData: DashboardData, preserveDraft = false) {
    const normalized = normalizeAdminData(nextData);
    if (!preserveDraft) setPendingDraft(null);
    setFinalData(normalized);
    setDashboardData(replaceProjectWithDraft(normalized, preserveDraft ? pendingDraft : null));
    setSelectedProjectId(preserveDraft && pendingDraft ? pendingDraft.id : normalized.projects[0]?.id);
    writeDashboardData(normalized).catch(() => {});
    return normalized;
  }

  function saveProject(nextProject: ProjectRecord) {
    const calculated = deriveProject(nextProject);

    setPendingDraft(calculated);
    setDashboardData(replaceProjectWithDraft(finalData, calculated));

    setSelectedProjectId(calculated.id);
    return calculated;
  }

  function discardDraft(projectId: string) {
    clearTemporaryDashboardDraft(draftOwnerId, projectId);
    const finalizedProject = finalData.projects.find((project) => project.id === projectId);
    setPendingDraftState(null);
    setDashboardData(finalData);
    setSelectedProjectId(projectId);
    return finalizedProject;
  }

  return {
    dashboardData,
    discardDraft,
    finalData,
    pendingDraft,
    persistData,
    saveProject,
    selectedProjectId,
    setPendingDraft,
    setSelectedProjectId,
  };
}
