import clsx from "clsx";
import { useEffect, useMemo, useRef, useState } from "react";

import { getDomainBreakdown, getHeatmapCells, getRealityAwarenessMessage } from "../shared/analytics";
import type { ExtensionState, FocusMode, FocusModeId, NewFocusModeInput, Task, TimerType } from "../shared/types";
import {
  extractDomain,
  formatCompactDuration,
  formatDuration,
  getDateRangeKeys,
  getFocusMode,
  getHonorFlavor,
  getHonorTitle,
  getLocalDateKey,
  getMotivationalMessage,
  getSessionMs,
  getTodayDistractedMs,
  getTodayFocusedMs,
  getTopTabsForDate
} from "../shared/utils";
import { useExtensionStore } from "./hooks/useExtensionStore";

type PopupTab = "focus" | "review" | "modes";

type ModeFormState = {
  name: string;
  timerType: TimerType;
  timerDurationMinutes: string;
  breakDurationMinutes: string;
  restrictedDomains: string;
  accentColor: string;
};

type RitualCardModel =
  | {
      kind: "start";
      title: string;
      detail: string;
    }
  | {
      kind: "end";
      title: string;
      detail: string;
    }
  | null;

const INITIAL_MODE_FORM: ModeFormState = {
  name: "",
  timerType: "countdown",
  timerDurationMinutes: "25",
  breakDurationMinutes: "5",
  restrictedDomains: "",
  accentColor: "#34D399"
};

export default function App() {
  const { state, hydrate, send, isLoading } = useExtensionStore();
  const [activeTab, setActiveTab] = useState<PopupTab>("focus");
  const [taskDraft, setTaskDraft] = useState("");
  const [modeForm, setModeForm] = useState<ModeFormState>(INITIAL_MODE_FORM);
  const [now, setNow] = useState(Date.now());
  const [onboardingName, setOnboardingName] = useState("");
  const [onboardingModeId, setOnboardingModeId] = useState<FocusModeId>("pomodoro");
  const [onboardingWidgetEnabled, setOnboardingWidgetEnabled] = useState(true);
  const [blockedDomainDraft, setBlockedDomainDraft] = useState("");
  const [currentTabDomain, setCurrentTabDomain] = useState<string | null>(null);
  const previousRank = useRef<string | null>(null);
  const [rankPulse, setRankPulse] = useState(false);
  const isEmbedded = useMemo(() => new URLSearchParams(window.location.search).get("embedded") === "1", []);

  useEffect(() => {
    void hydrate();

    const handleStorageChange = async (): Promise<void> => {
      await hydrate();
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);

    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
      window.clearInterval(timer);
    };
  }, [hydrate]);

  useEffect(() => {
    if (state.settings.onboardingCompletedAt) {
      return;
    }

    setOnboardingName(state.settings.userName ?? "");
    setOnboardingModeId(state.settings.defaultFocusModeId);
  }, [
    state.settings.defaultFocusModeId,
    state.settings.onboardingCompletedAt,
    state.settings.userName
  ]);

  const view = useMemo(() => buildViewModel(state, now), [state, now]);

  useEffect(() => {
    setBlockedDomainDraft(view.focusMode.restrictedDomains.join(", "));
  }, [view.focusMode.id, view.focusMode.restrictedDomains]);

  useEffect(() => {
    const loadCurrentTabDomain = async (): Promise<void> => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        if (!tab?.url) {
          setCurrentTabDomain(null);
          return;
        }

        const domain = extractDomain(tab.url);
        setCurrentTabDomain(domain === "Browser" || domain === "Local Files" ? null : domain);
      } catch {
        setCurrentTabDomain(null);
      }
    };

    void loadCurrentTabDomain();
  }, []);

  useEffect(() => {
    if (previousRank.current && previousRank.current !== view.honorTitle) {
      setRankPulse(true);
      const timeout = window.setTimeout(() => setRankPulse(false), 1600);
      previousRank.current = view.honorTitle;
      return () => window.clearTimeout(timeout);
    }

    previousRank.current = view.honorTitle;
    return undefined;
  }, [view.honorTitle]);

  const submitTask = async (): Promise<void> => {
    if (!taskDraft.trim()) {
      return;
    }

    await send({ type: "ADD_TASK", text: taskDraft });
    setTaskDraft("");
    setActiveTab("focus");
  };

  const submitMode = async (): Promise<void> => {
    const payload = buildModePayload(modeForm);
    if (!payload) {
      return;
    }

    await send({ type: "CREATE_FOCUS_MODE", payload });
    setModeForm(INITIAL_MODE_FORM);
  };

  const saveBlockedDomains = async (): Promise<void> => {
    await send({
      type: "UPDATE_FOCUS_MODE_DOMAINS",
      focusModeId: view.focusMode.id,
      restrictedDomains: parseRestrictedDomains(blockedDomainDraft)
    });
  };

  const addCurrentSiteToBlockedList = (): void => {
    if (!currentTabDomain) {
      return;
    }

    const nextDomains = new Set(parseRestrictedDomains(blockedDomainDraft));
    nextDomains.add(currentTabDomain);
    setBlockedDomainDraft([...nextDomains].join(", "));
  };

  const blockCurrentSiteNow = async (): Promise<void> => {
    if (!currentTabDomain) {
      return;
    }

    const nextDomains = new Set(view.focusMode.restrictedDomains);
    nextDomains.add(currentTabDomain);

    await send({
      type: "UPDATE_FOCUS_MODE_DOMAINS",
      focusModeId: view.focusMode.id,
      restrictedDomains: [...nextDomains]
    });
  };

  const completeOnboarding = async (): Promise<void> => {
    await send({
      type: "UPDATE_SETTINGS",
      patch: {
        userName: onboardingName.trim() || null,
        defaultFocusModeId: onboardingModeId,
        floatingWidgetEnabled: onboardingWidgetEnabled,
        floatingWidgetMode: "timer",
        onboardingCompletedAt: Date.now()
      }
    });
  };

  const sessionActionLabel = !state.currentSession
    ? "Start focus"
    : state.currentSession.isPaused
      ? "Resume"
      : "Pause";

  const sessionActionType = !state.currentSession
    ? "START_SESSION"
    : state.currentSession.isPaused
      ? "RESUME_SESSION"
      : "PAUSE_SESSION";

  const showOnboarding = !isLoading && !state.settings.onboardingCompletedAt;
  const isCurrentSiteBlocked = currentTabDomain ? view.focusMode.restrictedDomains.includes(currentTabDomain) : false;

  return (
    <main className="relative min-h-[580px] overflow-hidden bg-transparent text-snow">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(circle_at_top,rgba(255,122,0,0.18),transparent_60%)]" />
      <div className={clsx("relative flex min-h-[580px] flex-col pb-5", isEmbedded ? "px-4 pt-4" : "px-5 pt-4")}>
        {showOnboarding ? (
          <OnboardingScreen
            focusModes={view.focusModes}
            isEmbedded={isEmbedded}
            modeId={onboardingModeId}
            name={onboardingName}
            widgetEnabled={onboardingWidgetEnabled}
            onComplete={() => void completeOnboarding()}
            onModeChange={setOnboardingModeId}
            onNameChange={setOnboardingName}
            onWidgetToggle={() => setOnboardingWidgetEnabled((current) => !current)}
          />
        ) : (
          <>
            {!isEmbedded ? (
              <header className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-3 w-3 rounded-full bg-white shadow-[0_0_18px_rgba(255,255,255,0.95)]" />
                    <span className="text-[11px] uppercase tracking-[0.26em] text-cloud">Deadline.</span>
                  </div>
                  <h1 className="mt-3 text-[30px] font-semibold tracking-[-0.06em]">
                    {state.settings.userName ? `Stay with it, ${state.settings.userName}.` : "Hold the line."}
                  </h1>
                  <p className="mt-2 max-w-[28rem] text-sm leading-6 text-cloud">{view.motivationalMessage}</p>
                </div>
                <div
                  className={clsx(
                    "rounded-[22px] border border-white/10 bg-white/5 px-3 py-3 text-right shadow-glow transition",
                    rankPulse ? "animate-pulse" : ""
                  )}
                >
                  <div className="text-[11px] uppercase tracking-[0.2em] text-cloud">Rank</div>
                  <div className="mt-1 text-lg font-semibold tracking-[-0.04em]">{view.honorTitle}</div>
                  <div className="text-xs text-cloud">{state.streakData.currentStreak} day streak</div>
                </div>
              </header>
            ) : null}

            <section
              className={clsx(
                "rounded-[30px] border border-white/10 bg-panel/85 p-5 shadow-glow backdrop-blur",
                isEmbedded ? "mt-0" : "mt-5"
              )}
            >
              <div
                className="rounded-[24px] border border-white/8 p-5"
                style={{ background: view.focusMode.backgroundStyle }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.24em] text-cloud">{view.ambientStateLabel}</div>
                    <div className="mt-2 text-xl font-semibold tracking-[-0.05em]">{view.focusMode.name}</div>
                    <div className="mt-2 text-sm text-cloud">{view.ambientStateDetail}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <InfoPill label="Today" value={formatCompactDuration(view.todayFocusedMs)} />
                    <span
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-xl font-semibold text-ink"
                      style={{ backgroundColor: view.focusMode.accentColor }}
                    >
                      .
                    </span>
                  </div>
                </div>

                <div className="mt-6 text-center font-mono text-[54px] tracking-[-0.08em]">{view.timerLabel}</div>

                <div className="mt-5 flex gap-3">
                  <button
                    className="flex-1 rounded-2xl border border-transparent px-4 py-3 text-sm font-semibold text-ink transition hover:brightness-110"
                    style={{ backgroundColor: view.focusMode.accentColor }}
                    onClick={() => void send({ type: sessionActionType })}
                  >
                    {sessionActionLabel}
                  </button>
                  <button
                    className={clsx(
                      "rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                      state.currentSession
                        ? "border-white/10 bg-white/5 text-snow hover:bg-white/10"
                        : "border-white/5 bg-white/3 text-cloud"
                    )}
                    disabled={!state.currentSession}
                    onClick={() => void send({ type: "END_SESSION" })}
                  >
                    Stop
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <CompactStat label="Drift" value={formatCompactDuration(view.todayDistractedMs)} />
                  <CompactStat label="Streak" value={`${state.streakData.currentStreak}d`} />
                  <CompactStat label="Rank" value={view.honorTitle} highlight={rankPulse} />
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  {view.focusModes.map((mode) => {
                    const isActive = view.focusMode.id === mode.id;

                    return (
                      <button
                        key={mode.id}
                        className={clsx(
                          "rounded-full border px-3 py-2 text-xs font-medium uppercase tracking-[0.18em] transition",
                          isActive
                            ? "border-transparent text-ink"
                            : "border-white/10 bg-white/5 text-cloud hover:bg-white/10 hover:text-snow"
                        )}
                        style={isActive ? { backgroundColor: mode.accentColor } : undefined}
                        onClick={() => void send({ type: "SET_FOCUS_MODE", focusModeId: mode.id })}
                      >
                        {mode.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {view.ritualCard ? <RitualCard card={view.ritualCard} /> : null}

            <div className="mt-4 flex gap-2 rounded-2xl border border-white/10 bg-white/5 p-1">
              <NavButton label="Focus" isActive={activeTab === "focus"} onClick={() => setActiveTab("focus")} />
              <NavButton label="Review" isActive={activeTab === "review"} onClick={() => setActiveTab("review")} />
              <NavButton label="Modes" isActive={activeTab === "modes"} onClick={() => setActiveTab("modes")} />
            </div>

            <section className="mt-4 flex-1 rounded-[28px] border border-white/10 bg-panel/70 p-4">
              {isLoading ? <LoadingState /> : null}

              {!isLoading && activeTab === "focus" ? (
                <div className="space-y-4">
                  <SectionHeader title="Focus cue" subtitle={view.motivationalMessage} />

                  <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] uppercase tracking-[0.18em] text-cloud">Next step</div>
                        <div className="mt-1 text-sm text-cloud">
                          {view.primaryTask ? "One clear task is enough." : "Give the session one concrete target."}
                        </div>
                      </div>
                      {view.openTasks.length > 0 ? (
                        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-cloud">
                          {view.openTasks.length} open
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-4 flex gap-2">
                      <input
                        className="flex-1 rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-snow outline-none placeholder:text-cloud/70 focus:border-white/30"
                        placeholder="Ship the onboarding copy"
                        value={taskDraft}
                        onChange={(event) => setTaskDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            void submitTask();
                          }
                        }}
                      />
                      <button
                        className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:brightness-105"
                        onClick={() => void submitTask()}
                      >
                        Add
                      </button>
                    </div>

                    <div className="mt-4 space-y-2">
                      {view.openTasks.length === 0 ? (
                        <EmptyState message="No task loaded. Start the timer anyway, then add the next thing before you drift." />
                      ) : (
                        view.openTasks.slice(0, 4).map((task, index) => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            emphasis={index === 0}
                            onToggle={() => void send({ type: "TOGGLE_TASK", taskId: task.id })}
                            onDelete={() => void send({ type: "DELETE_TASK", taskId: task.id })}
                          />
                        ))
                      )}
                    </div>

                    {view.completedTaskCount > 0 ? (
                      <div className="mt-3 text-xs text-cloud">{view.completedTaskCount} completed tasks are tucked away.</div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {!isLoading && activeTab === "review" ? (
                <div className="space-y-4">
                  <SectionHeader title="Reality check" subtitle={view.weekRealityMessage} />
                  <div className="grid grid-cols-2 gap-3">
                    <MetricCard label="Focused" value={formatCompactDuration(view.todayFocusedMs)} />
                    <MetricCard label="Distracted" value={formatCompactDuration(view.todayDistractedMs)} />
                  </div>

                  <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                    <SectionHeader title="Consistency" subtitle="Recent days, one square at a time." />
                    <div className="mt-4 grid grid-flow-col grid-rows-7 gap-1">
                      {view.heatmapPreview.map((cell) => (
                        <div
                          key={cell.dateKey}
                          className={clsx(
                            "h-3 w-3 rounded-[4px] border border-white/5",
                            HEATMAP_CLASSNAMES[cell.level],
                            cell.isToday ? "ring-1 ring-white/40" : ""
                          )}
                          title={cell.label}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <SectionHeader title="Top domains" subtitle="What has your browser been rewarding?" />
                    {view.weekDomains.length === 0 ? (
                      <EmptyState message="No weekly analytics yet. A few sessions will make this honest." />
                    ) : (
                      view.weekDomains.slice(0, 4).map((domain) => (
                        <DomainRow
                          key={domain.domain}
                          label={domain.domain}
                          value={domain.totalMs}
                          max={view.weekDomains[0]?.totalMs ?? 1}
                        />
                      ))
                    )}
                  </div>

                  <div className="space-y-2">
                    <SectionHeader title="Top tabs today" subtitle="Per-tab detail stays here, out of the main timer." />
                    {view.topTabs.length === 0 ? (
                      <EmptyState message="No tab history yet. Start a session and the browser will keep score quietly." />
                    ) : (
                      view.topTabs.map((tab) => (
                        <TopTabRow key={`${tab.sessionId}-${tab.tabId}`} title={tab.title} domain={tab.domain} time={tab.totalActiveMs} />
                      ))
                    )}
                  </div>

                  <button
                    className="w-full rounded-2xl border border-white/10 bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:brightness-105"
                    onClick={() =>
                      void chrome.tabs.create({
                        url: chrome.runtime.getURL("src/dashboard/index.html")
                      })
                    }
                  >
                    Open full dashboard
                  </button>
                </div>
              ) : null}

              {!isLoading && activeTab === "modes" ? (
                <div className="space-y-4">
                  <SectionHeader title="Current modes" subtitle="A few strong defaults beat a sea of options." />
                  <div className="space-y-2">
                    {view.focusModes.map((mode) => (
                      <ModeRow
                        key={mode.id}
                        mode={mode}
                        isActive={view.focusMode.id === mode.id}
                        onDelete={
                          mode.isBuiltIn
                            ? undefined
                            : () => void send({ type: "DELETE_FOCUS_MODE", focusModeId: mode.id })
                        }
                      />
                    ))}
                  </div>

                  <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                    <SectionHeader
                      title={`${view.focusMode.name} blocked sites`}
                      subtitle="Keep this list short and intentional. These rules define what the mode protects."
                    />
                    <div className="mt-4 flex gap-2">
                      <input
                        className="flex-1 rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-snow outline-none placeholder:text-cloud/70 focus:border-white/30"
                        placeholder="reddit.com, youtube.com"
                        value={blockedDomainDraft}
                        onChange={(event) => setBlockedDomainDraft(event.target.value)}
                      />
                      <button
                        className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:brightness-105"
                        onClick={() => void saveBlockedDomains()}
                      >
                        Save
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {view.focusMode.restrictedDomains.length === 0 ? (
                        <span className="text-sm text-cloud">No blocked sites yet for this mode.</span>
                      ) : (
                        view.focusMode.restrictedDomains.map((domain) => (
                          <button
                            key={domain}
                            className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs uppercase tracking-[0.16em] text-cloud transition hover:bg-white/10 hover:text-snow"
                            onClick={() =>
                              setBlockedDomainDraft(
                                view.focusMode.restrictedDomains.filter((value) => value !== domain).join(", ")
                              )
                            }
                            title={`Remove ${domain}`}
                          >
                            {domain} ×
                          </button>
                        ))
                      )}
                    </div>
                    <div className="mt-4 flex gap-2">
                      <button
                        className={clsx(
                          "rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                          currentTabDomain && !isCurrentSiteBlocked
                            ? "border-white/10 bg-white/5 text-snow hover:bg-white/10"
                            : "border-white/5 bg-white/3 text-cloud"
                        )}
                        disabled={!currentTabDomain || isCurrentSiteBlocked}
                        onClick={() => void blockCurrentSiteNow()}
                      >
                        {currentTabDomain
                          ? isCurrentSiteBlocked
                            ? `${currentTabDomain} already blocked`
                            : `Block ${currentTabDomain}`
                          : "Open a site to block it quickly"}
                      </button>
                      <button
                        className="rounded-2xl border border-white/10 bg-transparent px-4 py-3 text-sm font-semibold text-cloud transition hover:bg-white/5 hover:text-snow"
                        onClick={addCurrentSiteToBlockedList}
                        disabled={!currentTabDomain}
                      >
                        Add to draft
                      </button>
                      <button
                        className="rounded-2xl border border-white/10 bg-transparent px-4 py-3 text-sm font-semibold text-cloud transition hover:bg-white/5 hover:text-snow"
                        onClick={() => setBlockedDomainDraft(view.focusMode.restrictedDomains.join(", "))}
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                    <SectionHeader title="Create a custom mode" subtitle="Only add one if it changes how you work." />
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <LabeledField label="Name">
                        <input
                          className="w-full rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm text-snow outline-none placeholder:text-cloud/70"
                          placeholder="Deep Writing"
                          value={modeForm.name}
                          onChange={(event) => setModeForm((current) => ({ ...current, name: event.target.value }))}
                        />
                      </LabeledField>
                      <LabeledField label="Accent">
                        <input
                          className="h-11 w-full rounded-2xl border border-white/10 bg-transparent px-2 py-1"
                          type="color"
                          value={modeForm.accentColor}
                          onChange={(event) => setModeForm((current) => ({ ...current, accentColor: event.target.value }))}
                        />
                      </LabeledField>
                      <LabeledField label="Timer">
                        <select
                          className="w-full rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm text-snow outline-none"
                          value={modeForm.timerType}
                          onChange={(event) =>
                            setModeForm((current) => ({ ...current, timerType: event.target.value as TimerType }))
                          }
                        >
                          <option value="countdown">Countdown</option>
                          <option value="stopwatch">Stopwatch</option>
                        </select>
                      </LabeledField>
                      <LabeledField label="Work mins">
                        <input
                          className="w-full rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm text-snow outline-none"
                          type="number"
                          min="0"
                          value={modeForm.timerDurationMinutes}
                          onChange={(event) =>
                            setModeForm((current) => ({ ...current, timerDurationMinutes: event.target.value }))
                          }
                        />
                      </LabeledField>
                      <LabeledField label="Break mins">
                        <input
                          className="w-full rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm text-snow outline-none"
                          type="number"
                          min="0"
                          value={modeForm.breakDurationMinutes}
                          onChange={(event) =>
                            setModeForm((current) => ({ ...current, breakDurationMinutes: event.target.value }))
                          }
                        />
                      </LabeledField>
                      <LabeledField label="Blocked domains">
                        <input
                          className="w-full rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-sm text-snow outline-none placeholder:text-cloud/70"
                          placeholder="reddit.com, youtube.com"
                          value={modeForm.restrictedDomains}
                          onChange={(event) =>
                            setModeForm((current) => ({ ...current, restrictedDomains: event.target.value }))
                          }
                        />
                      </LabeledField>
                    </div>
                    <button
                      className="mt-4 w-full rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:brightness-105"
                      onClick={() => void submitMode()}
                    >
                      Create mode
                    </button>
                  </div>

                  <div className="rounded-3xl border border-dashed border-white/10 p-4 text-sm leading-6 text-cloud">
                    Floating timer shortcut: set <code>Alt+Shift+W</code> in Chrome extension shortcuts to summon or hide the browser-wide timer.
                  </div>
                </div>
              ) : null}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function buildViewModel(state: ExtensionState, now: number) {
  const focusModes = Object.values(state.focusModes).sort((left, right) => Number(right.isBuiltIn) - Number(left.isBuiltIn));
  const focusMode = getFocusMode(state, state.currentSession?.focusModeId ?? state.settings.defaultFocusModeId);
  const sessionMs = getSessionMs(state, now);
  const timerLabel =
    focusMode.timerType === "countdown" && focusMode.timerDurationMs
      ? formatDuration(Math.max(0, focusMode.timerDurationMs - sessionMs))
      : formatDuration(sessionMs);
  const todayFocusedMs = getTodayFocusedMs(state, now);
  const todayDistractedMs = getTodayDistractedMs(state, now);
  const honorTitle = getHonorTitle(todayFocusedMs);
  const openTasks = state.tasks.filter((task) => !task.completedAt && !task.isArchived);
  const completedTaskCount = state.tasks.filter((task) => Boolean(task.completedAt) && !task.isArchived).length;
  const weekKeys = getDateRangeKeys(7, now);
  const latestSession = state.sessionHistory[0] ?? null;
  const ritualCard = getRitualCard(state, latestSession, now);

  return {
    focusMode,
    focusModes,
    timerLabel,
    todayFocusedMs,
    todayDistractedMs,
    honorTitle,
    honorFlavor: getHonorFlavor(todayFocusedMs),
    motivationalMessage: getMotivationalMessage(state, now),
    primaryTask: openTasks[0] ?? null,
    openTasks,
    completedTaskCount,
    topTabs: getTopTabsForDate(state, getLocalDateKey(now)),
    weekDomains: getDomainBreakdown(state, weekKeys),
    weekRealityMessage: getRealityAwarenessMessage(state, weekKeys),
    heatmapPreview: getHeatmapCells(state, now, 8),
    ritualCard,
    ...getAmbientStateCopy(state, focusMode.name)
  };
}

function getAmbientStateCopy(state: ExtensionState, modeName: string) {
  if (!state.currentSession) {
    return {
      ambientStateLabel: "Ready when you are",
      ambientStateDetail: `The browser will quietly protect ${modeName.toLowerCase()} once you start.`
    };
  }

  if (state.currentSession.isPaused) {
    return {
      ambientStateLabel: "Session paused",
      ambientStateDetail: "Time is stopped. Resume when you want the browser to hold the line again."
    };
  }

  if (state.currentSession.activeTabStartTs == null) {
    return {
      ambientStateLabel: "Waiting for you",
      ambientStateDetail: "Deadline is active, but focus time only moves when a real tab has your attention."
    };
  }

  return {
    ambientStateLabel: "Session live",
    ambientStateDetail: "The timer is running. Stay on the one thing that matters."
  };
}

function getRitualCard(
  state: ExtensionState,
  latestSession: ExtensionState["sessionHistory"][number] | null,
  now: number
): RitualCardModel {
  if (state.currentSession && !state.currentSession.isPaused && now - state.currentSession.startTs <= 15000) {
    return {
      kind: "start",
      title: "Focus is live.",
      detail: state.settings.floatingWidgetEnabled
        ? "The floating bar is following you quietly across the browser."
        : "Summon the floating bar anytime with Alt+Shift+W."
    };
  }

  if (!state.currentSession && latestSession && now - latestSession.endTs <= 30 * 60 * 1000) {
    const lastMode = state.focusModes[latestSession.focusModeId]?.name ?? "Focus";
    return {
      kind: "end",
      title: `${formatCompactDuration(latestSession.totalActiveMs)} protected.`,
      detail: `${lastMode} is closed. Review it honestly, then start the next one when you're ready.`
    };
  }

  return null;
}

function buildModePayload(form: ModeFormState): NewFocusModeInput | null {
  const name = form.name.trim();
  if (!name) {
    return null;
  }

  const timerDurationMinutes = Number(form.timerDurationMinutes || 0);
  const breakDurationMinutes = Number(form.breakDurationMinutes || 0);
  const restrictedDomains = parseRestrictedDomains(form.restrictedDomains);

  return {
    name,
    timerType: form.timerType,
    timerDurationMs: form.timerType === "countdown" ? Math.max(1, timerDurationMinutes) * 60000 : null,
    breakDurationMs: breakDurationMinutes > 0 ? breakDurationMinutes * 60000 : null,
    autoBreak: breakDurationMinutes > 0,
    restrictedDomains,
    notificationIntervalMs: 30 * 60 * 1000,
    accentColor: form.accentColor
  };
}

function parseRestrictedDomains(value: string): string[] {
  return [...new Set(
    value
      .split(",")
      .map((item) => item.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, ""))
      .map((item) => item.replace(/^www\./, ""))
      .filter(Boolean)
  )];
}

function OnboardingScreen(props: {
  focusModes: FocusMode[];
  isEmbedded: boolean;
  modeId: FocusModeId;
  name: string;
  widgetEnabled: boolean;
  onComplete: () => void;
  onModeChange: (modeId: FocusModeId) => void;
  onNameChange: (value: string) => void;
  onWidgetToggle: () => void;
}) {
  return (
    <section className="rounded-[32px] border border-white/10 bg-panel/85 p-5 shadow-glow backdrop-blur">
      <div className="rounded-[26px] border border-white/10 bg-[radial-gradient(circle_at_top,rgba(255,122,0,0.18),transparent_55%),rgba(255,255,255,0.03)] p-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-3 w-3 rounded-full bg-white shadow-[0_0_18px_rgba(255,255,255,0.95)]" />
          <span className="text-[11px] uppercase tracking-[0.26em] text-cloud">Deadline.</span>
        </div>
        <h1 className="mt-4 text-[32px] font-semibold tracking-[-0.06em]">
          {props.isEmbedded ? "Make the browser feel focused." : "One minute to make Deadline yours."}
        </h1>
        <p className="mt-3 max-w-[30rem] text-sm leading-6 text-cloud">
          No setup rabbit hole. Pick the default mode, decide if you want the floating timer visible, and start.
        </p>

        <div className="mt-5 grid gap-4">
          <label className="block">
            <div className="mb-2 text-[11px] uppercase tracking-[0.18em] text-cloud">Name (optional)</div>
            <input
              className="w-full rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-snow outline-none placeholder:text-cloud/70 focus:border-white/30"
              placeholder="Tony"
              value={props.name}
              onChange={(event) => props.onNameChange(event.target.value)}
            />
          </label>

          <div>
            <div className="mb-2 text-[11px] uppercase tracking-[0.18em] text-cloud">Default mode</div>
            <div className="flex flex-wrap gap-2">
              {props.focusModes.map((mode) => (
                <button
                  key={mode.id}
                  className={clsx(
                    "rounded-full border px-3 py-2 text-xs font-medium uppercase tracking-[0.18em] transition",
                    props.modeId === mode.id
                      ? "border-transparent text-ink"
                      : "border-white/10 bg-white/5 text-cloud hover:bg-white/10 hover:text-snow"
                  )}
                  style={props.modeId === mode.id ? { backgroundColor: mode.accentColor } : undefined}
                  onClick={() => props.onModeChange(mode.id)}
                >
                  {mode.name}
                </button>
              ))}
            </div>
          </div>

          <button
            className={clsx(
              "flex items-center justify-between rounded-2xl border px-4 py-4 text-left transition",
              props.widgetEnabled ? "border-white/15 bg-white/7" : "border-white/10 bg-white/5"
            )}
            onClick={props.onWidgetToggle}
          >
            <span>
              <span className="block text-sm font-medium">Floating timer</span>
              <span className="mt-1 block text-sm text-cloud">A browser-wide reminder that keeps your session present.</span>
            </span>
            <span
              className={clsx(
                "inline-flex h-7 w-12 items-center rounded-full border p-1 transition",
                props.widgetEnabled ? "border-white/10 bg-white" : "border-white/10 bg-black/20"
              )}
            >
              <span
                className={clsx(
                  "h-5 w-5 rounded-full transition",
                  props.widgetEnabled ? "translate-x-5 bg-ink" : "translate-x-0 bg-white/70"
                )}
              />
            </span>
          </button>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-4 text-sm leading-6 text-cloud">
            Deadline reads the active tab title and URL during sessions to block distracting sites and build your review screen. It does not send browsing data anywhere.
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <button className="flex-1 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:brightness-105" onClick={props.onComplete}>
            Enter Deadline
          </button>
        </div>
      </div>
    </section>
  );
}

function RitualCard(props: { card: Exclude<RitualCardModel, null> }) {
  return (
    <section
      className={clsx(
        "mt-4 rounded-[24px] border p-4",
        props.card.kind === "start"
          ? "border-[#FF8A1A]/30 bg-[rgba(255,138,26,0.08)]"
          : "border-white/10 bg-white/5"
      )}
    >
      <div className="text-[11px] uppercase tracking-[0.2em] text-cloud">
        {props.card.kind === "start" ? "Session ritual" : "Completion ritual"}
      </div>
      <div className="mt-2 text-lg font-semibold tracking-[-0.04em]">{props.card.title}</div>
      <div className="mt-2 text-sm leading-6 text-cloud">{props.card.detail}</div>
    </section>
  );
}

function NavButton(props: { label: string; isActive: boolean; onClick: () => void }) {
  return (
    <button
      className={clsx(
        "flex-1 rounded-xl px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] transition",
        props.isActive ? "bg-white text-ink" : "text-cloud hover:bg-white/5 hover:text-snow"
      )}
      onClick={props.onClick}
    >
      {props.label}
    </button>
  );
}

function InfoPill(props: { label: string; value: string }) {
  return (
    <span className="inline-flex flex-col rounded-[18px] border border-white/10 bg-white/5 px-3 py-2 text-right">
      <span className="text-[10px] uppercase tracking-[0.18em] text-cloud">{props.label}</span>
      <span className="mt-1 text-sm font-semibold">{props.value}</span>
    </span>
  );
}

function CompactStat(props: { label: string; value: string; highlight?: boolean }) {
  return (
    <div
      className={clsx(
        "rounded-2xl border border-white/10 bg-white/5 px-3 py-3 transition",
        props.highlight ? "shadow-[0_0_24px_rgba(255,255,255,0.08)]" : ""
      )}
    >
      <div className="text-[10px] uppercase tracking-[0.18em] text-cloud">{props.label}</div>
      <div className="mt-1 truncate text-sm font-semibold">{props.value}</div>
    </div>
  );
}

function MetricCard(props: { label: string; value: string }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
      <div className="text-[11px] uppercase tracking-[0.22em] text-cloud">{props.label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-[-0.05em]">{props.value}</div>
    </div>
  );
}

function SectionHeader(props: { title: string; subtitle: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-[0.2em] text-cloud">{props.title}</div>
      <div className="mt-1 text-sm leading-6 text-cloud">{props.subtitle}</div>
    </div>
  );
}

function TopTabRow(props: { title: string; domain: string; time: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="truncate text-sm font-medium">{props.title}</div>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-cloud">
        <span className="truncate">{props.domain}</span>
        <span>{formatCompactDuration(props.time)}</span>
      </div>
    </div>
  );
}

function TaskRow(props: { task: Task; emphasis?: boolean; onToggle: () => void; onDelete: () => void }) {
  return (
    <div
      className={clsx(
        "flex items-center gap-3 rounded-2xl border p-3",
        props.emphasis ? "border-white/15 bg-white/8" : "border-white/10 bg-white/5"
      )}
    >
      <button
        className={clsx(
          "h-5 w-5 rounded-full border transition",
          props.task.completedAt ? "border-transparent bg-white" : "border-white/30 bg-transparent"
        )}
        onClick={props.onToggle}
      />
      <div className="min-w-0 flex-1">
        <div className={clsx("truncate text-sm", props.task.completedAt ? "text-cloud line-through" : "text-snow")}>
          {props.task.text}
        </div>
        <div className="mt-1 text-xs text-cloud">
          {props.emphasis && !props.task.completedAt ? "Now" : props.task.completedAt ? "Completed" : "Open"} ·{" "}
          {new Date(props.task.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>
      <button className="text-xs uppercase tracking-[0.18em] text-cloud hover:text-snow" onClick={props.onDelete}>
        Delete
      </button>
    </div>
  );
}

function DomainRow(props: { label: string; value: number; max: number }) {
  const width = props.max === 0 ? 0 : Math.max(8, Math.round((props.value / props.max) * 100));

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm">{props.label}</span>
        <span className="text-xs text-cloud">{formatCompactDuration(props.value)}</span>
      </div>
      <div className="mt-3 h-2 rounded-full bg-white/5">
        <div className="h-2 rounded-full bg-white" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function ModeRow(props: { mode: FocusMode; isActive: boolean; onDelete?: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
      <span
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold text-ink"
        style={{ backgroundColor: props.mode.accentColor }}
      >
        .
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{props.mode.name}</div>
        <div className="mt-1 text-xs text-cloud">
          {props.mode.timerType === "countdown" && props.mode.timerDurationMs
            ? `${Math.round(props.mode.timerDurationMs / 60000)} min countdown`
            : "Open-ended stopwatch"}{" "}
          · {props.mode.restrictedDomains.length} blocked domains
        </div>
      </div>
      {props.isActive ? <span className="text-[11px] uppercase tracking-[0.18em] text-cloud">Active</span> : null}
      {props.onDelete ? (
        <button className="text-xs uppercase tracking-[0.18em] text-cloud hover:text-snow" onClick={props.onDelete}>
          Remove
        </button>
      ) : null}
    </div>
  );
}

function LabeledField(props: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-2 text-[11px] uppercase tracking-[0.18em] text-cloud">{props.label}</div>
      {props.children}
    </label>
  );
}

function EmptyState(props: { message: string }) {
  return <div className="rounded-3xl border border-dashed border-white/10 p-4 text-sm leading-6 text-cloud">{props.message}</div>;
}

function LoadingState() {
  return <div className="rounded-3xl border border-white/10 bg-white/5 p-4 text-sm text-cloud">Loading Deadline state...</div>;
}

const HEATMAP_CLASSNAMES = {
  0: "bg-[#1A1D27]",
  1: "bg-[#1e3a2f]",
  2: "bg-[#34D399]/40",
  3: "bg-[#34D399]/70",
  4: "bg-[#34D399]"
} as const;
