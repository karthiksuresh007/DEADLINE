import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";

import { getDomainBreakdown, getDistractedMsForRange, getFocusedMsForRange, getHeatmapCells, getRealityAwarenessMessage } from "../shared/analytics";
import type { ExtensionState } from "../shared/types";
import {
  formatCompactDuration,
  getDateRangeKeys,
  getHonorFlavor,
  getHonorTitle,
  getLocalDateKey,
  getTopTabsForDate
} from "../shared/utils";
import { useExtensionStore } from "../popup/hooks/useExtensionStore";

type Period = "day" | "week";

export default function DashboardApp() {
  const { state, hydrate, isLoading } = useExtensionStore();
  const [period, setPeriod] = useState<Period>("day");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    void hydrate();
    const handleStorageChange = async (): Promise<void> => {
      await hydrate();
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    const timer = window.setInterval(() => setNow(Date.now()), 60000);

    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
      window.clearInterval(timer);
    };
  }, [hydrate]);

  const view = useMemo(() => buildDashboardView(state, period, now), [state, period, now]);

  return (
    <main className="min-h-screen px-6 py-6 text-snow">
      <div className="mx-auto max-w-7xl">
        <header className="rounded-[32px] border border-white/10 bg-panel/80 p-6 shadow-glow backdrop-blur">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <span className="inline-flex h-3 w-3 rounded-full bg-white shadow-[0_0_18px_rgba(255,255,255,0.95)]" />
                <span className="text-[11px] uppercase tracking-[0.26em] text-cloud">Deadline Dashboard</span>
              </div>
              <h1 className="mt-3 text-[40px] font-semibold tracking-[-0.06em]">Analytics with emotional weight.</h1>
              <p className="mt-2 max-w-3xl text-sm leading-7 text-cloud">{view.realityMessage}</p>
            </div>
            <div className="flex gap-2 rounded-2xl border border-white/10 bg-white/5 p-1">
              <PeriodButton label="Daily" isActive={period === "day"} onClick={() => setPeriod("day")} />
              <PeriodButton label="7 Days" isActive={period === "week"} onClick={() => setPeriod("week")} />
            </div>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-4">
            <MetricCard label="Focused" value={formatCompactDuration(view.focusedMs)} />
            <MetricCard label="Distracted" value={formatCompactDuration(view.distractedMs)} />
            <MetricCard label="Rank" value={view.honorTitle} subtext={view.honorFlavor} />
            <MetricCard label="Best streak" value={`${state.streakData.bestStreak} days`} />
          </div>
        </header>

        <section className="mt-6 grid gap-6 xl:grid-cols-[1.7fr,1fr]">
          <div className="rounded-[32px] border border-white/10 bg-panel/75 p-5">
            <SectionHeader
              title="52-week heatmap"
              subtitle="A permanent record of your consistency. Empty cells are as honest as full ones."
            />
            <div className="mt-5 overflow-x-auto">
              <div className="grid min-w-[760px] grid-flow-col grid-rows-7 gap-1">
                {view.heatmapCells.map((cell) => (
                  <div
                    key={cell.dateKey}
                    className={clsx(
                      "h-4 w-4 rounded-[5px] border border-white/5",
                      HEATMAP_CLASSNAMES[cell.level],
                      cell.isToday ? "ring-1 ring-white/40" : ""
                    )}
                    title={cell.label}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-[32px] border border-white/10 bg-panel/75 p-5">
            <SectionHeader title="Top tabs today" subtitle="The receipt is in the title, not the excuse." />
            <div className="mt-4 space-y-2">
              {view.topTabsToday.length === 0 ? (
                <EmptyState message="No tab detail yet. Use the extension for a little while and the dashboard will sharpen." />
              ) : (
                view.topTabsToday.map((tab) => (
                  <div key={`${tab.sessionId}-${tab.tabId}`} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                    <div className="truncate text-sm font-medium">{tab.title}</div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-cloud">
                      <span className="truncate">{tab.domain}</span>
                      <span>{formatCompactDuration(tab.totalActiveMs)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[1.2fr,0.8fr]">
          <div className="rounded-[32px] border border-white/10 bg-panel/75 p-5">
            <SectionHeader title="Domain breakdown" subtitle={period === "day" ? "Today, by domain." : "Last 7 days, by domain."} />
            <div className="mt-5 space-y-3">
              {view.domainRows.length === 0 ? (
                <EmptyState message="No browsing data yet in this period." />
              ) : (
                view.domainRows.map((row) => (
                  <div key={row.domain} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{row.domain}</div>
                        <div className="mt-1 text-xs uppercase tracking-[0.18em] text-cloud">{row.category}</div>
                      </div>
                      <div className="text-sm font-semibold">{formatCompactDuration(row.totalMs)}</div>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-white/5">
                      <div
                        className="h-2 rounded-full bg-white"
                        style={{ width: `${Math.max(6, Math.round((row.totalMs / (view.domainRows[0]?.totalMs ?? 1)) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-[32px] border border-white/10 bg-panel/75 p-5">
            <SectionHeader title="Reality awareness" subtitle="The product should feel honest before it feels analytical." />
            <div className="mt-4 rounded-[28px] border border-white/10 bg-white/5 p-5 text-sm leading-7 text-cloud">
              {view.realityMessage}
            </div>
            <div className="mt-4 grid gap-3">
              <InsightCard label="Current streak" value={`${state.streakData.currentStreak} days`} />
              <InsightCard label="Threshold" value={`${Math.round(state.settings.streakThresholdMs / 60000)} mins`} />
              <InsightCard label="Days tracked" value={`${Object.keys(state.heatmapData).length}`} />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function buildDashboardView(state: ExtensionState, period: Period, now: number) {
  const dateKeys = period === "day" ? [getLocalDateKey(now)] : getDateRangeKeys(7, now);
  const focusedMs = getFocusedMsForRange(state, dateKeys);
  const distractedMs = getDistractedMsForRange(state, dateKeys);
  const honorTitle = getHonorTitle(focusedMs);
  const honorFlavor = getHonorFlavor(focusedMs);
  const domainRows = getDomainBreakdown(state, dateKeys).slice(0, 8);
  const heatmapCells = getHeatmapCells(state, now, 52);
  const topTabsToday = getTopTabsForDate(state, getLocalDateKey(now));
  const realityMessage = getRealityAwarenessMessage(state, dateKeys);

  return {
    focusedMs,
    distractedMs,
    honorTitle,
    honorFlavor,
    domainRows,
    heatmapCells,
    topTabsToday,
    realityMessage
  };
}

function PeriodButton(props: { label: string; isActive: boolean; onClick: () => void }) {
  return (
    <button
      className={clsx(
        "rounded-xl px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] transition",
        props.isActive ? "bg-white text-ink" : "text-cloud hover:bg-white/5 hover:text-snow"
      )}
      onClick={props.onClick}
    >
      {props.label}
    </button>
  );
}

function MetricCard(props: { label: string; value: string; subtext?: string }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
      <div className="text-[11px] uppercase tracking-[0.2em] text-cloud">{props.label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-[-0.04em]">{props.value}</div>
      {props.subtext ? <div className="mt-1 text-sm text-cloud">{props.subtext}</div> : null}
    </div>
  );
}

function SectionHeader(props: { title: string; subtitle: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-[0.2em] text-cloud">{props.title}</div>
      <div className="mt-1 text-sm text-cloud">{props.subtitle}</div>
    </div>
  );
}

function InsightCard(props: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="text-[11px] uppercase tracking-[0.18em] text-cloud">{props.label}</div>
      <div className="mt-2 text-lg font-semibold">{props.value}</div>
    </div>
  );
}

function EmptyState(props: { message: string }) {
  return <div className="rounded-3xl border border-dashed border-white/10 p-4 text-sm leading-6 text-cloud">{props.message}</div>;
}

const HEATMAP_CLASSNAMES = {
  0: "bg-[#1A1D27]",
  1: "bg-[#1e3a2f]",
  2: "bg-[rgba(52,211,153,0.4)]",
  3: "bg-[rgba(52,211,153,0.7)]",
  4: "bg-[#34D399]"
} as const;
