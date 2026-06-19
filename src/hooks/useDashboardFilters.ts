import { useEffect, useMemo } from "react";
import type { ColumnDef, ColumnFiltersState, FilterFn } from "@tanstack/react-table";
import {
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  buildDashboardDropdowns,
  projectMatchesDateRange,
  projectValueByFilter,
  sanitizeSelections,
} from "../services/dashboardFilterService";
import type { DashboardData, ProjectRecord } from "../types/dashboard";

type DateRange = {
  monthRange: [number, number];
  yearRange: [number, number];
};

type UseDashboardFiltersOptions = {
  dashboardData: DashboardData;
  dateRange: DateRange;
  filterSelections: ReturnType<typeof sanitizeSelections>;
  selectedProject: ProjectRecord;
  selectedProjectId?: string;
  setFilterSelections: (nextSelections: ReturnType<typeof sanitizeSelections>) => void;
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

  const arrayIncludesSome: FilterFn<ProjectRecord> = (row, columnId, filterValue) => {
    const values = Array.isArray(filterValue) ? filterValue : [];
    if (!values.length) return true;
    return values.includes(row.getValue(columnId));
  };

  const columnDefinitions = useMemo<ColumnDef<ProjectRecord>[]>(
    () => [
      { accessorFn: (row) => row.name, filterFn: arrayIncludesSome, id: "projects" },
      { accessorFn: (row) => row.status, filterFn: arrayIncludesSome, id: "status" },
      { accessorFn: (row) => row.clientType, filterFn: arrayIncludesSome, id: "clientType" },
      { accessorFn: (row) => row.client, filterFn: arrayIncludesSome, id: "client" },
      { accessorFn: (row) => row.manager, filterFn: arrayIncludesSome, id: "manager" },
      { accessorFn: (row) => row.costCenterCode, filterFn: arrayIncludesSome, id: "costCenter" },
    ],
    [],
  );

  const columnFilters = useMemo<ColumnFiltersState>(
    () =>
      (Object.entries(sanitizedSelections) as [keyof typeof sanitizedSelections, string[]][])
        .map(([id, value]) => ({ id, value })),
    [sanitizedSelections],
  );

  const facetingTable = useReactTable({
    columns: columnDefinitions,
    data: dateFilteredProjects,
    filterFns: { arrayIncludesSome },
    getCoreRowModel: getCoreRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getFilteredRowModel: getFilteredRowModel(),
    state: { columnFilters },
  });

  const filterDropdowns = useMemo(
    () =>
      baseDropdowns.map((group) => {
        const column = facetingTable.getColumn(group.id);
        const faceted = column
          ? [...column.getFacetedUniqueValues().keys()].map(String)
          : [];

        return {
          ...group,
          options: group.options.filter((option) => faceted.includes(option)),
        };
      }),
    [baseDropdowns, columnFilters, dateFilteredProjects, facetingTable],
  );

  const filteredProjects = useMemo(
    () =>
      dateFilteredProjects.filter((project) =>
        (Object.entries(sanitizedSelections) as [keyof typeof sanitizedSelections, string[]][])
          .every(([id, values]) =>
            values.length > 0 && values.includes(projectValueByFilter(project, id)),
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
    if (focusedProject?.id && focusedProject.id !== selectedProjectId) {
      setSelectedProjectId(focusedProject.id);
    }
  }, [focusedProject, selectedProjectId, setSelectedProjectId]);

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
