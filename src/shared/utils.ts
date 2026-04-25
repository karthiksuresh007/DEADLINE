import { DISTRACTING_DOMAINS, HONOR_RANKS, PRODUCTIVE_DOMAINS } from "./constants";
import type {
  DailyTabLog,
  DomainCategory,
  ExtensionState,
  FocusMode,
  FocusModeId,
  HonorTitle,
  ThemeSetting
} from "./types";

export function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getLocalDateKey(ts = Date.now()): string {
  const date = new Date(ts);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, "0")}m`;
  }

  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function formatCompactDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes}m`;
  }

  return `${hours}h ${minutes}m`;
}

export function extractDomain(rawUrl: string): string {
  if (!rawUrl) {
    return "Browser";
  }

  if (rawUrl.startsWith("chrome://") || rawUrl.startsWith("chrome-extension://")) {
    return "Browser";
  }

  if (rawUrl.startsWith("file://")) {
    return "Local Files";
  }

  try {
    const hostname = new URL(rawUrl).hostname.replace(/^www\./, "");
    const parts = hostname.split(".");
    if (parts.length <= 2) {
      return hostname;
    }

    return parts.slice(-2).join(".");
  } catch {
    return "Browser";
  }
}

export function isTrackableUrl(rawUrl?: string): boolean {
  if (!rawUrl) {
    return false;
  }

  return /^https?:\/\//.test(rawUrl) || rawUrl.startsWith("file://");
}

export function getDomainCategory(domain: string): DomainCategory {
  if (domain === "Browser" || domain === "Local Files") {
    return "browser";
  }

  if (DISTRACTING_DOMAINS.includes(domain)) {
    return "distracting";
  }

  if (PRODUCTIVE_DOMAINS.includes(domain)) {
    return "productive";
  }

  return "neutral";
}

export function getFocusMode(state: ExtensionState, focusModeId?: FocusModeId | null): FocusMode {
  const id = focusModeId ?? state.settings.defaultFocusModeId;
  return state.focusModes[id] ?? Object.values(state.focusModes)[0];
}

export function buildFocusModeBackground(accentColor: string): string {
  return `radial-gradient(circle at top, ${accentColor}2E, transparent 55%), linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0))`;
}

export function getTodayFocusedMs(state: ExtensionState, now = Date.now()): number {
  const key = getLocalDateKey(now);
  const currentDayDomainLogs = state.domainLogs[key] ?? [];
  return currentDayDomainLogs
    .filter((entry) => entry.category === "productive" || entry.category === "neutral")
    .reduce((total, entry) => total + entry.duration, 0);
}

export function getTodayDistractedMs(state: ExtensionState, now = Date.now()): number {
  const key = getLocalDateKey(now);
  return (state.domainLogs[key] ?? [])
    .filter((entry) => entry.category === "distracting")
    .reduce((total, entry) => total + entry.duration, 0);
}

export function getTopTabsForDate(state: ExtensionState, dateKey: string): DailyTabLog[] {
  return [...(state.dailyTabLogs[dateKey] ?? [])]
    .sort((left, right) => right.totalActiveMs - left.totalActiveMs)
    .slice(0, 5);
}

export function getHonorTitle(totalFocusedMs: number): HonorTitle {
  return [...HONOR_RANKS].reverse().find((rank) => totalFocusedMs >= rank.minMs)?.title ?? "Naive";
}

export function getHonorFlavor(totalFocusedMs: number): string {
  return [...HONOR_RANKS].reverse().find((rank) => totalFocusedMs >= rank.minMs)?.flavor ?? HONOR_RANKS[0].flavor;
}

export function getSessionMs(state: ExtensionState, now = Date.now()): number {
  const session = state.currentSession;
  if (!session) {
    return 0;
  }

  const liveDelta =
    !session.isPaused && session.activeTabStartTs != null ? Math.max(0, now - session.activeTabStartTs) : 0;

  return session.totalActiveMs + liveDelta;
}

export function getMotivationalMessage(state: ExtensionState, now = Date.now()): string {
  const todayFocusedMs = getTodayFocusedMs(state, now);
  const todayDistractedMs = getTodayDistractedMs(state, now);
  const sessionMs = getSessionMs(state, now);
  const topDistracting = getTopDistractingDomain(state, [getLocalDateKey(now)]);

  if (todayFocusedMs >= 8 * 60 * 60 * 1000) {
    return "8 hours focused. This is the top 0.1%.";
  }

  if (todayFocusedMs >= 4 * 60 * 60 * 1000) {
    return "Solid day. You earned it.";
  }

  if (state.currentSession && sessionMs < 5 * 60 * 1000) {
    return "Let's lock in. Timer is running.";
  }

  if (todayDistractedMs > todayFocusedMs && topDistracting) {
    return `${topDistracting.domain} took ${formatCompactDuration(topDistracting.totalMs)} from you today. Is that the trade-off?`;
  }

  if (state.streakData.currentStreak >= 7) {
    return "Consistency is compounding. Keep the streak alive.";
  }

  if (todayFocusedMs >= 2 * 60 * 60 * 1000) {
    return `You worked ${formatCompactDuration(todayFocusedMs)} today. The gap is closable.`;
  }

  if (todayFocusedMs < 60 * 60 * 1000 && todayDistractedMs > 0) {
    return `You've been online. Only ${formatCompactDuration(todayFocusedMs)} has been focused so far.`;
  }

  return "The next focused minute still counts. Start now.";
}

export function resolveTheme(theme: ThemeSetting): "light" | "dark" {
  if (theme === "system") {
    return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  }

  return theme;
}

export function sumSessionTabTime(
  sessionTabLogs: Record<string, { domain: string; totalActiveMs: number }>,
  domain: string
): number {
  return Object.values(sessionTabLogs)
    .filter((entry) => entry.domain === domain)
    .reduce((total, entry) => total + entry.totalActiveMs, 0);
}

export function getDateRangeKeys(days: number, endTs = Date.now()): string[] {
  const keys: string[] = [];
  const cursor = new Date(endTs);
  cursor.setHours(12, 0, 0, 0);

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(cursor);
    date.setDate(cursor.getDate() - offset);
    keys.push(getLocalDateKey(date.getTime()));
  }

  return keys;
}

export function getTopDistractingDomain(state: ExtensionState, dateKeys: string[]) {
  const totals = new Map<string, number>();

  dateKeys.forEach((key) => {
    (state.domainLogs[key] ?? [])
      .filter((entry) => entry.category === "distracting")
      .forEach((entry) => totals.set(entry.domain, (totals.get(entry.domain) ?? 0) + entry.duration));
  });

  return [...totals.entries()]
    .map(([domain, totalMs]) => ({ domain, totalMs }))
    .sort((left, right) => right.totalMs - left.totalMs)[0];
}
