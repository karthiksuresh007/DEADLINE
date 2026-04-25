export type FocusModeId = string;

export type TimerType = "stopwatch" | "countdown";

export type DomainCategory = "productive" | "distracting" | "neutral" | "browser";

export type ThemeSetting = "light" | "dark" | "system";
export type FloatingWidgetMode = "logo" | "timer" | "panel";

export type HonorTitle = "Naive" | "Learner" | "Grinder" | "Beast" | "Elite" | "Musk Mode";

export interface Settings {
  userName: string | null;
  defaultFocusModeId: FocusModeId;
  onboardingCompletedAt: number | null;
  idleThresholdMs: number;
  notificationIntervalMs: number;
  streakThresholdMs: number;
  dndStartHour: number | null;
  dndEndHour: number | null;
  theme: ThemeSetting;
  floatingWidgetEnabled: boolean;
  floatingWidgetMode: FloatingWidgetMode;
  floatingWidgetPosition: {
    x: number;
    y: number;
  } | null;
  floatingWidgetWidth: number | null;
  soundEnabled: boolean;
  maxDailyNotifications: number;
  version: string;
}

export interface FocusMode {
  id: FocusModeId;
  name: string;
  isBuiltIn: boolean;
  timerType: TimerType;
  timerDurationMs: number | null;
  breakDurationMs: number | null;
  autoBreak: boolean;
  restrictedDomains: string[];
  notificationIntervalMs: number;
  accentColor: string;
  backgroundStyle: string;
}

export interface NewFocusModeInput {
  name: string;
  timerType: TimerType;
  timerDurationMs: number | null;
  breakDurationMs: number | null;
  autoBreak: boolean;
  restrictedDomains: string[];
  notificationIntervalMs: number;
  accentColor: string;
}

export interface CurrentSession {
  id: string;
  startTs: number;
  focusModeId: FocusModeId;
  linkedTaskId: string | null;
  totalActiveMs: number;
  activeTabDomain: string | null;
  activeTabId: number | null;
  activeTabStartTs: number | null;
  isPaused: boolean;
  pausedAt: number | null;
  totalPausedMs: number;
  pomodoroCount: number;
  isBreak: boolean;
}

export interface DomainLogEntry {
  domain: string;
  duration: number;
  sessionId: string;
  focusModeId: FocusModeId | null;
  category: DomainCategory;
}

export interface SessionHistoryItem {
  id: string;
  startTs: number;
  endTs: number;
  focusModeId: FocusModeId;
  linkedTaskId: string | null;
  totalActiveMs: number;
  totalIdleMs: number;
  overrideCount: number;
  pomodoroCount: number;
}

export interface Task {
  id: string;
  text: string;
  createdAt: number;
  completedAt: number | null;
  linkedSessionIds: string[];
  isArchived: boolean;
}

export interface StreakData {
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string;
  freezesUsed: number;
  history: Record<string, boolean>;
}

export interface NotificationState {
  sentTodayCount: number;
  lastSentDateKey: string | null;
  lastSentTs: number;
  suppressedTypes: string[];
}

export interface SessionTabLog {
  tabId: number;
  title: string;
  url: string;
  domain: string;
  favicon: string;
  totalActiveMs: number;
  lastFocusedTs: number | null;
  sessionId: string;
  category: DomainCategory;
  visits: number;
}

export interface DailyTabLog {
  tabId: number;
  title: string;
  domain: string;
  favicon: string;
  totalActiveMs: number;
  sessionId: string;
  category: DomainCategory;
  visits: number;
}

export interface ExtensionState {
  settings: Settings;
  focusModes: Record<string, FocusMode>;
  currentSession: CurrentSession | null;
  domainLogs: Record<string, DomainLogEntry[]>;
  sessionHistory: SessionHistoryItem[];
  tasks: Task[];
  streakData: StreakData;
  heatmapData: Record<string, number>;
  notifications: NotificationState;
  sessionTabLogs: Record<string, SessionTabLog>;
  dailyTabLogs: Record<string, DailyTabLog[]>;
}

export type RuntimeMessage =
  | { type: "START_SESSION"; focusModeId?: FocusModeId }
  | { type: "PAUSE_SESSION" }
  | { type: "RESUME_SESSION" }
  | { type: "END_SESSION" }
  | { type: "SET_FOCUS_MODE"; focusModeId: FocusModeId }
  | { type: "UPDATE_FOCUS_MODE_DOMAINS"; focusModeId: FocusModeId; restrictedDomains: string[] }
  | { type: "ADD_TASK"; text: string }
  | { type: "TOGGLE_TASK"; taskId: string }
  | { type: "DELETE_TASK"; taskId: string }
  | { type: "CREATE_FOCUS_MODE"; payload: NewFocusModeInput }
  | { type: "DELETE_FOCUS_MODE"; focusModeId: FocusModeId }
  | { type: "UPDATE_SETTINGS"; patch: Partial<Settings> }
  | { type: "GET_STATE" }
  | { type: "GET_PAGE_STATE"; url: string; title: string }
  | { type: "OPEN_POPUP" };

export interface PageStateResponse {
  isBlocked: boolean;
  modeName: string | null;
  spentTodayMs: number;
  accentColor: string | null;
  message: string;
}
