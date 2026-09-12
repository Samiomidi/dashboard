export interface ProjectCalendarReminder {
  id: string;
  ownerId: string;
  projectId: string;
  projectName: string;
  recipientUserIds?: string[];
  date: string;
  title: string;
  note: string;
  reminderOffsets?: number[];
  createdAt: string;
  completed?: boolean;
  completedByUserIds?: string[];
}

const STORAGE_KEY = "dashboard-project-calendar-reminders-v1";

export function readProjectCalendarReminders() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as ProjectCalendarReminder[];
  } catch {
    return [];
  }
}

export function writeProjectCalendarReminders(reminders: ProjectCalendarReminder[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
  window.dispatchEvent(new CustomEvent("dashboard:calendar-reminders"));
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dueProjectCalendarReminders(ownerId?: string) {
  const today = localDateKey();
  return readProjectCalendarReminders().filter((reminder) => {
    const offsets = reminder.reminderOffsets?.length ? reminder.reminderOffsets : [0];
    const target = new Date(`${reminder.date}T12:00:00`);
    const firstAlert = new Date(target);
    firstAlert.setDate(firstAlert.getDate() - Math.max(...offsets));
    const recipients = reminder.recipientUserIds?.length ? reminder.recipientUserIds : [reminder.ownerId];
    return !reminder.completed && localDateKey(firstAlert) <= today && (!ownerId || (recipients.includes(ownerId) && !(reminder.completedByUserIds ?? []).includes(ownerId)));
  });
}
