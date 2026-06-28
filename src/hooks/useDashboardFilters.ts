import { useEffect, useMemo } from "react";
import {
  buildDashboardDropdowns,
  type DateRangeState,
  type FilterId,
  type FilterSelections,
  projectMatchesDateRange,
  projectValueByFilter,
  sanitizeSelections,
} from "../services/dashboardFilterService";
import type { DashboardData, ProjectRecord } from "../types/dashboard";

type UseDashboardFiltersOptions = {
  dashboardData: DashboardData;
  dateRange: DateRangeState;
  filterSelections: FilterSelections;
  selectedProject: ProjectRecord;
  selectedProjectId?: string;
  setFilterSelections: (nextSelections: FilterSelections) => void;
  setSelectedProjectId: (projectId: string) => void;
};

export function useDashboardFilters({
  dashboardData,
  dateRange,
  filterSelections,
  selectedProject,
  selectedProjectId,
  setFilterSelections,
  setSelectedProjectId,
}: UseDashboardFiltersOptions) {
  const baseDropdowns = useMemo(
    () => buildDashboardDropdowns(dashboardData),
    [dashboardData],
  );

  const sanitizedSelections = useMemo(
    () => sanitizeSelections(filterSelections, baseDropdowns),
    [filterSelections, baseDropdowns],
  );

  const dateFilteredProjects = useMemo(
    () =>
      dashboardData.projects.filter((project) =>
        projectMatchesDateRange(project, dateRange),
      ),
    [dashboardData.projects, dateRange],
  );

  const filterDropdowns = useMemo(
    () =>
      baseDropdowns.map((group) => {
        const faceted = new Set(
          dateFilteredProjects
            .filter((project) =>
              (Object.entries(sanitizedSelections) as [FilterId, string[]][])
                .every(([id, values]) =>
                  id === group.id ||
                  values.length === 0 ||
                  values.includes(projectValueByFilter(project, id)),
                ),
            )
            .map((project) => projectValueByFilter(project, group.id)),
        );

        return {
          ...group,
          options: group.options.filter((option) => faceted.has(option)),
        };
      }),
    [baseDropdowns, dateFilteredProjects, sanitizedSelections],
  );

  const filteredProjects = useMemo(
    () =>
      dateFilteredProjects.filter((project) =>
        (Object.entries(sanitizedSelections) as [FilterId, string[]][])
          .every(([id, values]) =>
            id === "projects"
              ? values.includes(projectValueByFilter(project, id))
              : values.length === 0 || values.includes(projectValueByFilter(project, id)),
          ),
      ),
    [dateFilteredProjects, sanitizedSelections],
  );

  const focusedProject =
    filteredProjects.find((project) => project.id === selectedProjectId) ??
    filteredProjects[0] ??
    selectedProject;

  useEffect(() => {
    const changed =
      JSON.stringify(filterSelections) !== JSON.stringify(sanitizedSelections);
    if (changed) setFilterSelections(sanitizedSelections);
  }, [filterSelections, sanitizedSelections, setFilterSelections]);

  useEffect(() => {
    if (selectedProjectId && filteredProjects.some((project) => project.id === selectedProjectId)) return;
    if (filteredProjects.length === 1 && filteredProjects[0].id !== selectedProjectId) {
      setSelectedProjectId(filteredProjects[0].id);
    } else if (filteredProjects.length !== 1 && selectedProjectId) {
      setSelectedProjectId("");
    }
  }, [filteredProjects, selectedProjectId, setSelectedProjectId]);

  useEffect(() => {
    if (sanitizedSelections.projects.length !== 1) return;

    const matchedProject = dashboardData.projects.find(
      (project) => project.name === sanitizedSelections.projects[0],
    );

    if (matchedProject?.id && matchedProject.id !== selectedProjectId) {
      setSelectedProjectId(matchedProject.id);
    }
  }, [dashboardData.projects, sanitizedSelections.projects, selectedProjectId, setSelectedProjectId]);

  return {
    baseDropdowns,
    filterDropdowns,
    filteredProjects,
    focusedProject,
    sanitizedSelections,
  };
}
