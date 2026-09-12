import { useEffect, useState } from "react";
import { deriveProject, normalizeAdminData } from "../services/dashboardDataService";
import {
  clearTemporaryDashboardDraft,
  DASHBOARD_DATA_API,
  getDashboardWriteVersion,
  loadDashboardDataFromBrowser,
  loadTemporaryDashboardDraft,
  waitForPendingDashboardWrites,
  writeDashboardData,
  writeTemporaryDashboardDraft,
} from "../services/dashboardStorage";
import { OperationCatalog } from "../services/changeTracking/operationCatalog";
import { trackProjectChange } from "../services/changeTracking/tracker";
import type { DashboardData, ProjectRecord } from "../types/dashboard";
import type { ActorRef, OperationDefinition } from "../services/changeTracking/schema";

type UseDashboardDataOptions = {
  draftOwnerId: string;
  initialData: DashboardData;
  onRemoteDataLoaded?: (data: DashboardData) => void;
  trackingActor?: Partial<ActorRef>;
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
  trackingActor,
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
    const writeVersionAtStart = getDashboardWriteVersion();
    const browserData = loadDashboardDataFromBrowser();
    waitForPendingDashboardWrites()
      .then(() => fetch(`${DASHBOARD_DATA_API}?t=${Date.now()}`, { cache: "no-store" }))
      .then((response) => (response.ok ? response.json() : null))
      .then((remoteData) => {
        if (!active || !remoteData) return;
        if (getDashboardWriteVersion() !== writeVersionAtStart) return;
        const remoteTaskIds = new Set((remoteData.approvalTasks ?? []).map((task) => task.id));
        const recoverableTasks = (browserData?.approvalTasks ?? []).filter(
          (task) => task.status === "pending" && !remoteTaskIds.has(task.id),
        );
        const normalized = normalizeAdminData(recoverableTasks.length
          ? { ...remoteData, approvalTasks: [...(remoteData.approvalTasks ?? []), ...recoverableTasks] }
          : remoteData);
        const temporaryDraft = loadTemporaryDashboardDraft(draftOwnerId);
        const nextData = replaceProjectWithDraft(normalized, temporaryDraft);
        setFinalData(normalized);
        setDashboardData(nextData);
        setSelectedProjectId(temporaryDraft?.id ?? normalized.projects[0]?.id);
        setPendingDraftState(temporaryDraft);
        onRemoteDataLoaded?.(normalized);
        if (recoverableTasks.length) writeDashboardData(normalized).catch(() => {});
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

  function saveProject(
    nextProject: ProjectRecord,
    operation: OperationDefinition = OperationCatalog.Project.SaveDraft,
  ) {
    const calculated = deriveProject(nextProject);
    const trackedData = trackProjectChange(finalData, {
      actor: trackingActor,
      nextValue: calculated,
      operation,
      previousValue: finalData.projects.find((project) => project.id === calculated.id),
      projectId: calculated.id,
      projectName: calculated.name,
      skipIfNoChanges: true,
      source: "ui",
    }).data;

    setPendingDraft(calculated);
    setDashboardData(replaceProjectWithDraft(trackedData, calculated));

    setSelectedProjectId(calculated.id);
    return calculated;
  }

  function discardDraft(projectId: string) {
    clearTemporaryDashboardDraft(draftOwnerId, projectId);
    const finalizedProject = finalData.projects.find((project) => project.id === projectId);
    const trackedData = finalizedProject
      ? trackProjectChange(finalData, {
          actor: trackingActor,
          nextValue: finalizedProject,
          operation: OperationCatalog.Project.DiscardDraft,
          previousValue: pendingDraft ?? finalizedProject,
          projectId: finalizedProject.id,
          projectName: finalizedProject.name,
          skipIfNoChanges: false,
          source: "ui",
        }).data
      : finalData;
    setPendingDraftState(null);
    setDashboardData(trackedData);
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
