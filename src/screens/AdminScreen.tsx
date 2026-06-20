import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AdminImportReviewPanel } from "../components/admin/AdminImportReviewPanel";
import { ReportableSection } from "../components/feedback/ReportableSection";
import { ReadOnlyField, SelectField, TextField } from "../components/forms/Fields";
import { SettingsIcon } from "../components/icons";
import { Header } from "../components/layout/Header";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import type { AdminImportReview } from "../services/adminImportReviewService";
import type { PendingBugReportDraft } from "../services/bugReportService";
import type { DashboardData } from "../types/dashboard";
import {
  BugReportsAdminSection,
  ClientsAdminSection,
  ProjectsAdminSection,
  SimpleOptionsAdminSection,
} from "./AdminScreenSections";

export default function AdminScreen(props: any) {
  return <div>Temporary</div>;
}
