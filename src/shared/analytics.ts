import type { DomainCategory, ExtensionState } from "./types";
import { formatCompactDuration, getDateRangeKeys, getLocalDateKey } from "./utils";

export interface DomainBreakdownRow {
  domain: string;
  totalMs: number;
  category: DomainCategory;
}

export interface HeatmapCell {
  dateKey: string;
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
  isToday: boolean;
}

export function getDomainBreakdown(state: ExtensionState, dateKeys: string[]): DomainBreakdownRow[] {
  const totals = new Map<string, DomainBreakdownRow>();

  dateKeys.forEach((key) => {
    (state.domainLogs[key] ?? []).forEach((entry) => {
      const existing = totals.get(entry.domain);
      if (existing) {
        existing.totalMs += entry.duration;
        return;
      }

      totals.set(entry.domain, {
        domain: entry.domain,
        totalMs: entry.duration,
        category: entry.category
      });
    });
  });

  return [...totals.values()].sort((left, right) => right.totalMs - left.totalMs);
}

export function getFocusedMsForRange(state: ExtensionState, dateKeys: string[]): number {
  return dateKeys.reduce((total, key) => total + (state.heatmapData[key] ?? 0), 0);
}

export function getDistractedMsForRange(state: ExtensionState, dateKeys: string[]): number {
  return dateKeys.reduce(
    (total, key) =>
      total +
      (state.domainLogs[key] ?? [])
        .filter((entry) => entry.category === "distracting")
        .reduce((sum, entry) => sum + entry.duration, 0),
    0
  );
}

export function getRealityAwarenessMessage(state: ExtensionState, dateKeys: string[]): string {
  const focusedMs = getFocusedMsForRange(state, dateKeys);
  const distractedMs = getDistractedMsForRange(state, dateKeys);
  const topDistracting = getDomainBreakdown(state, dateKeys).find((row) => row.category === "distracting");

  if (focusedMs >= 4 * 60 * 60 * 1000) {
    return "Solid day. You earned it.";
  }

  if (topDistracting && distractedMs > focusedMs) {
    return `${topDistracting.domain} took ${formatCompactDuration(topDistracting.totalMs)} from you in this window.`;
  }

  if (focusedMs >= 2 * 60 * 60 * 1000) {
    return `You focused for ${formatCompactDuration(focusedMs)}. The gap is closable.`;
  }

  return `Only ${formatCompactDuration(focusedMs)} has been focused in this window. There is still time to turn it.`;
}

export function getHeatmapCells(state: ExtensionState, endTs = Date.now(), weeks = 52): HeatmapCell[] {
  const totalDays = weeks * 7;
  const keys = getDateRangeKeys(totalDays, endTs);
  const todayKey = getLocalDateKey();

  return keys.map((dateKey) => {
    const minutes = Math.round((state.heatmapData[dateKey] ?? 0) / 60000);
    return {
      dateKey,
      minutes,
      level: getHeatLevel(minutes),
      label: `${dateKey} - ${formatCompactDuration(minutes * 60000)} focused`,
      isToday: dateKey === todayKey
    };
  });
}

function getHeatLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes >= 240) {
    return 4;
  }

  if (minutes >= 120) {
    return 3;
  }

  if (minutes >= 60) {
    return 2;
  }

  if (minutes > 0) {
    return 1;
  }

  return 0;
}
