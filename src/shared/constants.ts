import type { ExtensionState, FocusMode, FocusModeId, HonorTitle } from "./types";

export const EXTENSION_VERSION = "0.3.0";

export const DEFAULT_FOCUS_MODE: FocusModeId = "pomodoro";

export const PRODUCTIVE_DOMAINS = [
  "github.com",
  "docs.google.com",
  "notion.so",
  "figma.com",
  "openai.com",
  "chatgpt.com",
  "linear.app"
];

export const DISTRACTING_DOMAINS = [
  "youtube.com",
  "reddit.com",
  "instagram.com",
  "x.com",
  "twitter.com",
  "facebook.com",
  "netflix.com",
  "tiktok.com"
];

export const HONOR_RANKS: Array<{ title: HonorTitle; minMs: number; flavor: string }> = [
  { title: "Naive", minMs: 0, flavor: "The day is still young." },
  { title: "Learner", minMs: 30 * 60 * 1000, flavor: "Getting into the habit." },
  { title: "Grinder", minMs: 2 * 60 * 60 * 1000, flavor: "Putting in real work." },
  { title: "Beast", minMs: 4 * 60 * 60 * 1000, flavor: "You're built different." },
  { title: "Elite", minMs: 6 * 60 * 60 * 1000, flavor: "This is uncommon." },
  { title: "Musk Mode", minMs: 8 * 60 * 60 * 1000, flavor: "Are you even human?" }
];

function createFocusMode(mode: Omit<FocusMode, "backgroundStyle"> & { backgroundStyle?: string }): FocusMode {
  return {
    ...mode,
    backgroundStyle:
      mode.backgroundStyle ??
      `radial-gradient(circle at top, ${mode.accentColor}2E, transparent 55%), linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0))`
  };
}

export const DEFAULT_STATE: ExtensionState = {
  settings: {
    userName: null,
    defaultFocusModeId: DEFAULT_FOCUS_MODE,
    onboardingCompletedAt: null,
    idleThresholdMs: 180000,
    notificationIntervalMs: 1800000,
    streakThresholdMs: 1800000,
    dndStartHour: null,
    dndEndHour: null,
    theme: "system",
    floatingWidgetEnabled: false,
    floatingWidgetMode: "timer",
    floatingWidgetPosition: null,
    floatingWidgetWidth: null,
    soundEnabled: false,
    maxDailyNotifications: 8,
    version: EXTENSION_VERSION
  },
  focusModes: {
    "deep-work": createFocusMode({
      id: "deep-work",
      name: "Deep Work",
      isBuiltIn: true,
      timerType: "stopwatch",
      timerDurationMs: null,
      breakDurationMs: null,
      autoBreak: false,
      restrictedDomains: DISTRACTING_DOMAINS,
      notificationIntervalMs: 2700000,
      accentColor: "#F4D35E"
    }),
    pomodoro: createFocusMode({
      id: "pomodoro",
      name: "Pomodoro",
      isBuiltIn: true,
      timerType: "countdown",
      timerDurationMs: 1500000,
      breakDurationMs: 300000,
      autoBreak: true,
      restrictedDomains: ["reddit.com", "instagram.com", "x.com", "twitter.com"],
      notificationIntervalMs: 1500000,
      accentColor: "#FF7A00"
    }),
    "study-sprint": createFocusMode({
      id: "study-sprint",
      name: "Study Sprint",
      isBuiltIn: true,
      timerType: "countdown",
      timerDurationMs: 3000000,
      breakDurationMs: 600000,
      autoBreak: true,
      restrictedDomains: ["youtube.com", "reddit.com", "instagram.com", "x.com"],
      notificationIntervalMs: 3000000,
      accentColor: "#34D399"
    }),
    chill: createFocusMode({
      id: "chill",
      name: "Chill Work",
      isBuiltIn: true,
      timerType: "stopwatch",
      timerDurationMs: null,
      breakDurationMs: null,
      autoBreak: false,
      restrictedDomains: ["tiktok.com", "netflix.com"],
      notificationIntervalMs: 3600000,
      accentColor: "#7DD3FC"
    })
  },
  currentSession: null,
  domainLogs: {},
  sessionHistory: [],
  tasks: [],
  streakData: {
    currentStreak: 0,
    bestStreak: 0,
    lastActiveDate: "",
    freezesUsed: 0,
    history: {}
  },
  heatmapData: {},
  notifications: {
    sentTodayCount: 0,
    lastSentDateKey: null,
    lastSentTs: 0,
    suppressedTypes: []
  },
  sessionTabLogs: {},
  dailyTabLogs: {}
};

export const STORAGE_KEYS = Object.keys(DEFAULT_STATE) as Array<keyof ExtensionState>;
