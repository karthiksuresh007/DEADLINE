import { DEFAULT_FOCUS_MODE, EXTENSION_VERSION } from "../shared/constants";
import { getStoredState, initializeStorage, patchState } from "../shared/storage";
import type {
  CurrentSession,
  DailyTabLog,
  ExtensionState,
  FocusMode,
  FocusModeId,
  NewFocusModeInput,
  PageStateResponse,
  RuntimeMessage,
  SessionHistoryItem,
  SessionTabLog,
  Settings,
  Task
} from "../shared/types";
import {
  buildFocusModeBackground,
  createId,
  extractDomain,
  formatCompactDuration,
  getDomainCategory,
  getFocusMode,
  getHonorTitle,
  getLocalDateKey,
  getMotivationalMessage,
  getTodayFocusedMs,
  isTrackableUrl
} from "../shared/utils";

const ACTIVE_TAB_DEBOUNCE_MS = 2000;
const HISTORY_LIMIT = 90;
const TAB_LOG_RETENTION_DAYS = 30;

chrome.runtime.onInstalled.addListener(() => {
  void bootstrapExtension();
});

chrome.runtime.onStartup.addListener(() => {
  void bootstrapExtension();
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  void handleTabActivated(activeInfo.tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  void handleTabUpdated(tabId, changeInfo, tab);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void handleTabRemoved(tabId);
});

chrome.windows.onFocusChanged.addListener((windowId) => {
  void handleWindowFocusChanged(windowId);
});

chrome.idle.onStateChanged.addListener((state) => {
  void handleIdleChanged(state);
});

chrome.alarms.onAlarm.addListener((alarm) => {
  void handleAlarm(alarm.name);
});

chrome.storage.onChanged.addListener(() => {
  void refreshBadge();
});

chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle_widget") {
    void toggleFloatingWidget();
  }
});

chrome.notifications.onClicked.addListener(() => {
  void openDashboardTab();
});

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  void handleMessage(message)
    .then((response) => sendResponse(response))
    .catch((error) => {
      console.error("Deadline runtime error", error);
      sendResponse({ error: error instanceof Error ? error.message : "Unknown error" });
    });

  return true;
});

async function bootstrapExtension(): Promise<void> {
  await initializeStorage();
  const state = await reconcileRuntimeState();
  await chrome.idle.setDetectionInterval(Math.max(60, Math.round(state.settings.idleThresholdMs / 1000)));
  await ensureAlarms();
  await refreshBadge(state);
  await notifyActiveTabToRefresh();
}

async function ensureAlarms(): Promise<void> {
  await chrome.alarms.clearAll();
  await chrome.alarms.create("tick", { periodInMinutes: 1 });
  await chrome.alarms.create("notification-check", { periodInMinutes: 30 });
  await chrome.alarms.create("streak-check", { periodInMinutes: 60 });
}

async function handleMessage(message: RuntimeMessage): Promise<ExtensionState | PageStateResponse | { ok: true }> {
  switch (message.type) {
    case "GET_STATE":
      return getStoredState();
    case "GET_PAGE_STATE":
      return getPageState(message.url, message.title);
    case "START_SESSION":
      return startSession(message.focusModeId);
    case "PAUSE_SESSION":
      return pauseSession();
    case "RESUME_SESSION":
      return resumeSession();
    case "END_SESSION":
      return endSession();
    case "SET_FOCUS_MODE":
      return setFocusMode(message.focusModeId);
    case "UPDATE_FOCUS_MODE_DOMAINS":
      return updateFocusModeDomains(message.focusModeId, message.restrictedDomains);
    case "ADD_TASK":
      return addTask(message.text);
    case "TOGGLE_TASK":
      return toggleTask(message.taskId);
    case "DELETE_TASK":
      return deleteTask(message.taskId);
    case "CREATE_FOCUS_MODE":
      return createFocusMode(message.payload);
    case "DELETE_FOCUS_MODE":
      return deleteFocusMode(message.focusModeId);
    case "UPDATE_SETTINGS":
      return updateSettings(message.patch);
    case "OPEN_POPUP":
      return getStoredState();
    default:
      return getStoredState();
  }
}

async function startSession(nextModeId?: FocusModeId): Promise<ExtensionState> {
  const state = await getStoredState();
  if (state.currentSession && !state.currentSession.isPaused) {
    return state;
  }

  if (state.currentSession?.isPaused) {
    return resumeSession();
  }

  const focusModeId = nextModeId ?? state.settings.defaultFocusModeId;
  const now = Date.now();
  const activeTab = await getCurrentActiveTab();
  const session: CurrentSession = {
    id: createId("session"),
    startTs: now,
    focusModeId,
    linkedTaskId: getFirstOpenTaskId(state.tasks),
    totalActiveMs: 0,
    activeTabDomain: activeTab?.url ? extractDomain(activeTab.url) : null,
    activeTabId: activeTab?.id ?? null,
    activeTabStartTs: activeTab?.id ? now : null,
    isPaused: false,
    pausedAt: null,
    totalPausedMs: 0,
    pomodoroCount: 0,
    isBreak: false
  };

  const nextState = structuredClone(state) as ExtensionState;
  nextState.currentSession = session;

  if (activeTab?.id != null) {
    upsertSessionTabLog(nextState, activeTab, now, true);
  }

  const persisted = await persistState(nextState);
  await notifyActiveTabToRefresh();
  return persisted;
}

async function pauseSession(): Promise<ExtensionState> {
  const state = await getStoredState();
  if (!state.currentSession || state.currentSession.isPaused) {
    return state;
  }

  const nextState = structuredClone(state) as ExtensionState;
  flushActiveTabDuration(nextState, Date.now(), false);
  if (!nextState.currentSession) {
    return state;
  }

  nextState.currentSession.isPaused = true;
  nextState.currentSession.pausedAt = Date.now();
  nextState.currentSession.activeTabId = null;
  nextState.currentSession.activeTabDomain = null;
  nextState.currentSession.activeTabStartTs = null;

  const persisted = await persistState(nextState);
  await notifyActiveTabToRefresh();
  return persisted;
}

async function resumeSession(): Promise<ExtensionState> {
  const state = await getStoredState();
  if (!state.currentSession) {
    return startSession();
  }

  if (!state.currentSession.isPaused) {
    return state;
  }

  const now = Date.now();
  const activeTab = await getCurrentActiveTab();
  const nextState = structuredClone(state) as ExtensionState;
  if (!nextState.currentSession) {
    return state;
  }

  nextState.currentSession.isPaused = false;
  nextState.currentSession.pausedAt = null;
  nextState.currentSession.activeTabId = activeTab?.id ?? null;
  nextState.currentSession.activeTabDomain = activeTab?.url ? extractDomain(activeTab.url) : null;
  nextState.currentSession.activeTabStartTs = activeTab?.id ? now : null;

  if (activeTab?.id != null) {
    upsertSessionTabLog(nextState, activeTab, now, true);
  }

  const persisted = await persistState(nextState);
  await notifyActiveTabToRefresh();
  return persisted;
}

async function endSession(): Promise<ExtensionState> {
  const state = await getStoredState();
  if (!state.currentSession) {
    return state;
  }

  const now = Date.now();
  const nextState = structuredClone(state) as ExtensionState;
  const session = nextState.currentSession;
  flushActiveTabDuration(nextState, now, false);

  const totalActiveMs = Object.values(nextState.sessionTabLogs)
    .filter((entry) => entry.sessionId === session?.id)
    .reduce((sum, entry) => sum + entry.totalActiveMs, 0);

  if (!session) {
    return state;
  }

  const sessionHistoryItem: SessionHistoryItem = {
    id: session.id,
    startTs: session.startTs,
    endTs: now,
    focusModeId: session.focusModeId,
    linkedTaskId: session.linkedTaskId,
    totalActiveMs: session.totalActiveMs,
    totalIdleMs: 0,
    overrideCount: 0,
    pomodoroCount: session.pomodoroCount
  };

  nextState.sessionHistory = [sessionHistoryItem, ...nextState.sessionHistory].slice(0, HISTORY_LIMIT);
  nextState.currentSession = null;
  nextState.sessionTabLogs = {};

  const persisted = await persistState(nextState);
  await notifyActiveTabToRefresh();
  return persisted;
}

async function setFocusMode(focusModeId: FocusModeId): Promise<ExtensionState> {
  const state = await getStoredState();
  const fallbackId = state.focusModes[focusModeId] ? focusModeId : state.settings.defaultFocusModeId;
  const nextState = structuredClone(state) as ExtensionState;
  nextState.settings.defaultFocusModeId = fallbackId;
  if (nextState.currentSession) {
    nextState.currentSession.focusModeId = fallbackId;
  }

  const persisted = await persistState(nextState);
  await notifyActiveTabToRefresh();
  return persisted;
}

async function updateFocusModeDomains(
  focusModeId: FocusModeId,
  restrictedDomains: string[]
): Promise<ExtensionState> {
  const state = await getStoredState();
  const mode = state.focusModes[focusModeId];
  if (!mode) {
    return state;
  }

  const nextState = structuredClone(state) as ExtensionState;
  nextState.focusModes[focusModeId] = {
    ...mode,
    restrictedDomains: normalizeDomains(restrictedDomains)
  };

  const persisted = await persistState(nextState);
  await notifyActiveTabToRefresh();
  return persisted;
}

async function addTask(text: string): Promise<ExtensionState> {
  const trimmed = text.trim();
  if (!trimmed) {
    return getStoredState();
  }

  const state = await getStoredState();
  const task: Task = {
    id: createId("task"),
    text: trimmed,
    createdAt: Date.now(),
    completedAt: null,
    linkedSessionIds: [],
    isArchived: false
  };

  return patchState({
    tasks: [task, ...state.tasks]
  });
}

async function toggleTask(taskId: string): Promise<ExtensionState> {
  const state = await getStoredState();
  const currentSessionId = state.currentSession?.id;

  return patchState({
    tasks: state.tasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            completedAt: task.completedAt ? null : Date.now(),
            linkedSessionIds:
              currentSessionId && !task.linkedSessionIds.includes(currentSessionId)
                ? [...task.linkedSessionIds, currentSessionId]
                : task.linkedSessionIds
          }
        : task
    )
  });
}

async function deleteTask(taskId: string): Promise<ExtensionState> {
  const state = await getStoredState();
  return patchState({
    tasks: state.tasks.filter((task) => task.id !== taskId)
  });
}

async function createFocusMode(payload: NewFocusModeInput): Promise<ExtensionState> {
  const state = await getStoredState();
  const id = slugifyModeName(payload.name);
  const mode: FocusMode = {
    id,
    name: payload.name.trim() || "Custom Mode",
    isBuiltIn: false,
    timerType: payload.timerType,
    timerDurationMs: payload.timerDurationMs,
    breakDurationMs: payload.breakDurationMs,
    autoBreak: payload.autoBreak,
    restrictedDomains: payload.restrictedDomains,
    notificationIntervalMs: payload.notificationIntervalMs,
    accentColor: payload.accentColor,
    backgroundStyle: buildFocusModeBackground(payload.accentColor)
  };

  return patchState({
    focusModes: {
      ...state.focusModes,
      [id]: mode
    },
    settings: {
      ...state.settings,
      defaultFocusModeId: id
    }
  });
}

async function deleteFocusMode(focusModeId: FocusModeId): Promise<ExtensionState> {
  const state = await getStoredState();
  const mode = state.focusModes[focusModeId];
  if (!mode || mode.isBuiltIn) {
    return state;
  }

  const nextFocusModes = { ...state.focusModes };
  delete nextFocusModes[focusModeId];

  const nextState = structuredClone(state) as ExtensionState;
  nextState.focusModes = nextFocusModes;

  if (nextState.settings.defaultFocusModeId === focusModeId) {
    nextState.settings.defaultFocusModeId = DEFAULT_FOCUS_MODE;
  }

  if (nextState.currentSession?.focusModeId === focusModeId) {
    nextState.currentSession.focusModeId = nextState.settings.defaultFocusModeId;
  }

  return persistState(nextState);
}

async function updateSettings(patch: Partial<Settings>): Promise<ExtensionState> {
  const state = await getStoredState();
  const nextState = await patchState({
    settings: {
      ...state.settings,
      ...patch
    }
  });

  if (patch.idleThresholdMs != null) {
    await chrome.idle.setDetectionInterval(Math.max(60, Math.round(nextState.settings.idleThresholdMs / 1000)));
  }

  return nextState;
}

async function toggleFloatingWidget(): Promise<void> {
  const state = await getStoredState();
  await patchState({
    settings: {
      ...state.settings,
      floatingWidgetEnabled: !state.settings.floatingWidgetEnabled
    }
  });
  await notifyActiveTabToRefresh();
}

async function handleTabActivated(tabId: number): Promise<void> {
  const state = await getStoredState();
  if (!state.currentSession || state.currentSession.isPaused) {
    return;
  }

  const nextState = structuredClone(state) as ExtensionState;
  const now = Date.now();
  flushActiveTabDuration(nextState, now, false);

  const tab = await chrome.tabs.get(tabId);
  activateTab(nextState, tab, now);
  await persistState(nextState);
  await notifyActiveTabToRefresh(tabId);
}

async function handleTabUpdated(
  tabId: number,
  changeInfo: chrome.tabs.TabChangeInfo,
  tab: chrome.tabs.Tab
): Promise<void> {
  const state = await getStoredState();
  const nextState = structuredClone(state) as ExtensionState;
  let hasChanges = false;
  const now = Date.now();

  if (state.currentSession && !state.currentSession.isPaused && state.currentSession.activeTabId === tabId) {
    if (changeInfo.url) {
      flushActiveTabDuration(nextState, now, false);
      activateTab(nextState, tab, now);
      hasChanges = true;
    } else if (changeInfo.title) {
      const existing = nextState.sessionTabLogs[String(tabId)];
      if (existing) {
        existing.title = changeInfo.title;
        existing.url = tab.url ?? existing.url;
        existing.domain = extractDomain(tab.url ?? existing.url);
        hasChanges = true;
      }
    }
  }

  if (changeInfo.title && nextState.sessionTabLogs[String(tabId)]) {
    nextState.sessionTabLogs[String(tabId)].title = changeInfo.title;
    hasChanges = true;
  }

  if (hasChanges) {
    await persistState(nextState);
    await notifyActiveTabToRefresh(tabId);
  }
}

async function handleTabRemoved(tabId: number): Promise<void> {
  const state = await getStoredState();
  if (!state.currentSession) {
    return;
  }

  const nextState = structuredClone(state) as ExtensionState;
  if (state.currentSession.activeTabId === tabId) {
    flushActiveTabDuration(nextState, Date.now(), false);
    if (nextState.currentSession) {
      nextState.currentSession.activeTabId = null;
      nextState.currentSession.activeTabStartTs = null;
      nextState.currentSession.activeTabDomain = null;
    }
  }

  if (nextState.sessionTabLogs[String(tabId)]) {
    nextState.sessionTabLogs[String(tabId)].lastFocusedTs = null;
  }

  await persistState(nextState);
}

async function handleWindowFocusChanged(windowId: number): Promise<void> {
  const state = await getStoredState();
  if (!state.currentSession || state.currentSession.isPaused) {
    return;
  }

  const nextState = structuredClone(state) as ExtensionState;
  const now = Date.now();
  flushActiveTabDuration(nextState, now, false);

  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    if (!nextState.currentSession) {
      return;
    }

    nextState.currentSession.activeTabId = null;
    nextState.currentSession.activeTabDomain = null;
    nextState.currentSession.activeTabStartTs = null;
    await persistState(nextState);
    return;
  }

  const activeTab = await getCurrentActiveTab();
  if (activeTab) {
    activateTab(nextState, activeTab, now);
    await persistState(nextState);
    await notifyActiveTabToRefresh(activeTab.id);
  }
}

async function handleIdleChanged(stateName: chrome.idle.IdleState): Promise<void> {
  const state = await getStoredState();
  if (!state.currentSession || state.currentSession.isPaused) {
    return;
  }

  const nextState = structuredClone(state) as ExtensionState;
  const now = Date.now();

  if (stateName === "active") {
    const activeTab = await getCurrentActiveTab();
    if (activeTab) {
      activateTab(nextState, activeTab, now);
      await persistState(nextState);
      await notifyActiveTabToRefresh(activeTab.id);
    }
    return;
  }

  flushActiveTabDuration(nextState, now, false);
  if (!nextState.currentSession) {
    return;
  }

  nextState.currentSession.activeTabId = null;
  nextState.currentSession.activeTabDomain = null;
  nextState.currentSession.activeTabStartTs = null;
  await persistState(nextState);
}

async function handleAlarm(name: string): Promise<void> {
  if (name === "tick") {
    await tickActiveSession();
    return;
  }

  if (name === "notification-check") {
    await sendReminderNotification();
    return;
  }

  if (name === "streak-check") {
    const state = await getStoredState();
    const nextState = structuredClone(state) as ExtensionState;
    evaluateStreak(nextState, Date.now());
    pruneOldTabLogs(nextState, Date.now());
    await persistState(nextState);
  }
}

async function tickActiveSession(): Promise<void> {
  const state = await getStoredState();
  if (!state.currentSession || state.currentSession.isPaused) {
    await refreshBadge();
    return;
  }

  const nextState = structuredClone(state) as ExtensionState;
  const now = Date.now();
  flushActiveTabDuration(nextState, now, true);
  evaluateStreak(nextState, now);

  if (nextState.currentSession?.activeTabId != null) {
    nextState.currentSession.activeTabStartTs = now;
    const activeLog = nextState.sessionTabLogs[String(nextState.currentSession.activeTabId)];
    if (activeLog) {
      activeLog.lastFocusedTs = now;
    }
  }

  await persistState(nextState);
  await refreshBadge(nextState);
  await notifyActiveTabToRefresh();
}

async function sendReminderNotification(): Promise<void> {
  const state = await getStoredState();
  if (!state.currentSession || state.currentSession.isPaused) {
    return;
  }

  if (!canSendNotification(state)) {
    return;
  }

  const todayFocusedMs = getTodayFocusedMs(state);
  const title = getHonorTitle(todayFocusedMs);
  const message = getMotivationalMessage(state);

  await chrome.notifications.create(createId("deadline_notice"), {
    type: "basic",
    iconUrl: "icons/icon-128.png",
    title: `Deadline. ${title}`,
    message
  });

  await patchState({
    notifications: {
      ...state.notifications,
      lastSentDateKey: getLocalDateKey(),
      lastSentTs: Date.now(),
      sentTodayCount: state.notifications.sentTodayCount + 1
    }
  });
}

async function reconcileRuntimeState(): Promise<ExtensionState> {
  const state = await getStoredState();
  const nextState = structuredClone(state) as ExtensionState;
  const now = Date.now();
  let hasChanges = false;

  if (nextState.settings.version !== EXTENSION_VERSION) {
    nextState.settings.version = EXTENSION_VERSION;
    hasChanges = true;
  }

  if (!nextState.focusModes[nextState.settings.defaultFocusModeId]) {
    nextState.settings.defaultFocusModeId = DEFAULT_FOCUS_MODE;
    hasChanges = true;
  }

  const todayKey = getLocalDateKey(now);
  if (nextState.notifications.lastSentDateKey !== todayKey) {
    nextState.notifications.sentTodayCount = 0;
    nextState.notifications.lastSentDateKey = todayKey;
    nextState.notifications.suppressedTypes = [];
    hasChanges = true;
  }

  pruneOldTabLogs(nextState, now);

  if (nextState.currentSession) {
    if (!nextState.focusModes[nextState.currentSession.focusModeId]) {
      nextState.currentSession.focusModeId = nextState.settings.defaultFocusModeId;
      hasChanges = true;
    }

    if (
      nextState.currentSession.linkedTaskId &&
      !nextState.tasks.some((task) => task.id === nextState.currentSession?.linkedTaskId)
    ) {
      nextState.currentSession.linkedTaskId = getFirstOpenTaskId(nextState.tasks);
      hasChanges = true;
    }

    if (nextState.currentSession.isPaused) {
      if (
        nextState.currentSession.activeTabId !== null ||
        nextState.currentSession.activeTabDomain !== null ||
        nextState.currentSession.activeTabStartTs !== null
      ) {
        nextState.currentSession.activeTabId = null;
        nextState.currentSession.activeTabDomain = null;
        nextState.currentSession.activeTabStartTs = null;
        hasChanges = true;
      }
    } else {
      const activeTab = await getCurrentActiveTab().catch(() => undefined);
      const nextTabId = activeTab?.id ?? null;
      const nextDomain = activeTab?.url ? extractDomain(activeTab.url) : null;
      const nextStartTs = activeTab?.id != null && isTrackableUrl(activeTab.url) ? now : null;

      if (
        nextState.currentSession.activeTabId !== nextTabId ||
        nextState.currentSession.activeTabDomain !== nextDomain ||
        nextState.currentSession.activeTabStartTs !== nextStartTs
      ) {
        nextState.currentSession.activeTabId = nextTabId;
        nextState.currentSession.activeTabDomain = nextDomain;
        nextState.currentSession.activeTabStartTs = nextStartTs;
        hasChanges = true;
      }

      if (activeTab?.id != null) {
        upsertSessionTabLog(nextState, activeTab, now, false);
        hasChanges = true;
      }
    }
  } else if (Object.keys(nextState.sessionTabLogs).length > 0) {
    nextState.sessionTabLogs = {};
    hasChanges = true;
  }

  if (!hasChanges) {
    return state;
  }

  return persistState(nextState);
}

async function getPageState(url: string, title: string): Promise<PageStateResponse> {
  const state = await getStoredState();
  const domain = extractDomain(url);
  const currentMode = state.currentSession ? getFocusMode(state, state.currentSession.focusModeId) : null;
  const isBlocked = Boolean(
    state.currentSession &&
      !state.currentSession.isPaused &&
      currentMode?.restrictedDomains.includes(domain)
  );
  const todayKey = getLocalDateKey();
  const spentTodayMs = (state.dailyTabLogs[todayKey] ?? [])
    .filter((entry) => entry.domain === domain || entry.title === title)
    .reduce((total, entry) => total + entry.totalActiveMs, 0);

  return {
    isBlocked,
    modeName: currentMode?.name ?? null,
    spentTodayMs,
    accentColor: currentMode?.accentColor ?? null,
    message: isBlocked
      ? "This tab is borrowing time from the session you said mattered."
      : getMotivationalMessage(state)
  };
}

function activateTab(state: ExtensionState, tab: chrome.tabs.Tab, now: number): void {
  if (!state.currentSession) {
    return;
  }

  state.currentSession.activeTabId = tab.id ?? null;
  state.currentSession.activeTabDomain = extractDomain(tab.url ?? "");
  state.currentSession.activeTabStartTs = tab.id != null && isTrackableUrl(tab.url) ? now : null;

  if (tab.id != null) {
    upsertSessionTabLog(state, tab, now, true);
  }
}

function upsertSessionTabLog(
  state: ExtensionState,
  tab: chrome.tabs.Tab,
  now: number,
  incrementVisit: boolean
): SessionTabLog {
  const tabId = tab.id ?? -1;
  const key = String(tabId);
  const existing = state.sessionTabLogs[key];
  const domain = extractDomain(tab.url ?? "");
  const entry: SessionTabLog = {
    tabId,
    title: tab.title || existing?.title || domain,
    url: tab.url ?? existing?.url ?? domain,
    domain,
    favicon: tab.favIconUrl ?? existing?.favicon ?? "",
    totalActiveMs: existing?.totalActiveMs ?? 0,
    lastFocusedTs: now,
    sessionId: state.currentSession?.id ?? existing?.sessionId ?? createId("session"),
    category: getDomainCategory(domain),
    visits: existing ? existing.visits + (incrementVisit ? 1 : 0) : 1
  };

  state.sessionTabLogs[key] = entry;
  return entry;
}

function flushActiveTabDuration(state: ExtensionState, now: number, keepActive: boolean): void {
  const session = state.currentSession;
  if (!session || session.isPaused || session.activeTabId == null || session.activeTabStartTs == null) {
    return;
  }

  const duration = now - session.activeTabStartTs;
  const activeLog = state.sessionTabLogs[String(session.activeTabId)];
  if (!activeLog) {
    return;
  }

  if (duration >= ACTIVE_TAB_DEBOUNCE_MS) {
    activeLog.totalActiveMs += duration;
    activeLog.lastFocusedTs = keepActive ? now : null;
    session.totalActiveMs += duration;
    appendToDomainLogs(state, activeLog.domain, activeLog.sessionId, session.focusModeId, activeLog.category, duration, now);
    appendToDailyTabLogs(state, activeLog, duration, now);
    if (activeLog.category !== "distracting") {
      const dateKey = getLocalDateKey(now);
      state.heatmapData[dateKey] = (state.heatmapData[dateKey] ?? 0) + duration;
    }
  }

  session.activeTabStartTs = keepActive ? now : null;
}

function appendToDomainLogs(
  state: ExtensionState,
  domain: string,
  sessionId: string,
  focusModeId: FocusModeId,
  category: SessionTabLog["category"],
  duration: number,
  now: number
): void {
  const key = getLocalDateKey(now);
  const domainLogs = [...(state.domainLogs[key] ?? [])];
  const existing = domainLogs.find(
    (entry) =>
      entry.domain === domain &&
      entry.sessionId === sessionId &&
      entry.focusModeId === focusModeId &&
      entry.category === category
  );

  if (existing) {
    existing.duration += duration;
  } else {
    domainLogs.push({
      domain,
      duration,
      sessionId,
      focusModeId,
      category
    });
  }

  state.domainLogs[key] = domainLogs;
}

function appendToDailyTabLogs(state: ExtensionState, activeLog: SessionTabLog, duration: number, now: number): void {
  const key = getLocalDateKey(now);
  const logs = [...(state.dailyTabLogs[key] ?? [])];
  const existing = logs.find((entry) => entry.tabId === activeLog.tabId && entry.sessionId === activeLog.sessionId);

  if (existing) {
    existing.title = activeLog.title;
    existing.domain = activeLog.domain;
    existing.favicon = activeLog.favicon;
    existing.totalActiveMs += duration;
    existing.visits = activeLog.visits;
  } else {
    const tabLog: DailyTabLog = {
      tabId: activeLog.tabId,
      title: activeLog.title,
      domain: activeLog.domain,
      favicon: activeLog.favicon,
      totalActiveMs: duration,
      sessionId: activeLog.sessionId,
      category: activeLog.category,
      visits: activeLog.visits
    };
    logs.push(tabLog);
  }

  state.dailyTabLogs[key] = logs.sort((left, right) => right.totalActiveMs - left.totalActiveMs);
}

function evaluateStreak(state: ExtensionState, now: number): void {
  const todayKey = getLocalDateKey(now);
  const focusedMs = getTodayFocusedMs(state, now);
  const metThreshold = focusedMs >= state.settings.streakThresholdMs;

  state.streakData.history[todayKey] = metThreshold;

  if (!metThreshold) {
    return;
  }

  if (state.streakData.lastActiveDate === todayKey) {
    return;
  }

  const previousDate = new Date(now);
  previousDate.setDate(previousDate.getDate() - 1);
  const previousKey = getLocalDateKey(previousDate.getTime());
  const continuesStreak = state.streakData.lastActiveDate === previousKey;

  state.streakData.currentStreak = continuesStreak ? state.streakData.currentStreak + 1 : 1;
  state.streakData.bestStreak = Math.max(state.streakData.bestStreak, state.streakData.currentStreak);
  state.streakData.lastActiveDate = todayKey;
}

function pruneOldTabLogs(state: ExtensionState, now: number): void {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - TAB_LOG_RETENTION_DAYS);
  const cutoffKey = getLocalDateKey(cutoff.getTime());

  state.dailyTabLogs = Object.fromEntries(
    Object.entries(state.dailyTabLogs).filter(([dateKey]) => dateKey >= cutoffKey)
  );
}

function canSendNotification(state: ExtensionState): boolean {
  const now = new Date();
  const { dndStartHour, dndEndHour, maxDailyNotifications, notificationIntervalMs } = state.settings;
  const todayKey = getLocalDateKey();

  if (state.notifications.lastSentDateKey && state.notifications.lastSentDateKey !== todayKey) {
    return true;
  }

  if (state.notifications.sentTodayCount >= maxDailyNotifications) {
    return false;
  }

  if (Date.now() - state.notifications.lastSentTs < notificationIntervalMs) {
    return false;
  }

  if (dndStartHour == null || dndEndHour == null) {
    return true;
  }

  const currentHour = now.getHours();
  if (dndStartHour <= dndEndHour) {
    return !(currentHour >= dndStartHour && currentHour < dndEndHour);
  }

  return !(currentHour >= dndStartHour || currentHour < dndEndHour);
}

function slugifyModeName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return base ? `${base}-${Math.random().toString(36).slice(2, 6)}` : createId("mode");
}

function normalizeDomains(values: string[]): string[] {
  return [...new Set(
    values
      .map((value) => value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, ""))
      .map((value) => value.replace(/^www\./, ""))
      .filter(Boolean)
  )];
}

function getFirstOpenTaskId(tasks: Task[]): string | null {
  return tasks.find((task) => !task.completedAt && !task.isArchived)?.id ?? null;
}

async function getCurrentActiveTab(): Promise<chrome.tabs.Tab | undefined> {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tabs[0];
}

async function persistState(state: ExtensionState): Promise<ExtensionState> {
  await chrome.storage.local.set({
    currentSession: state.currentSession,
    domainLogs: state.domainLogs,
    sessionHistory: state.sessionHistory,
    tasks: state.tasks,
    streakData: state.streakData,
    heatmapData: state.heatmapData,
    notifications: state.notifications,
    sessionTabLogs: state.sessionTabLogs,
    dailyTabLogs: state.dailyTabLogs,
    settings: state.settings,
    focusModes: state.focusModes
  });

  await refreshBadge(state);
  return state;
}

async function refreshBadge(state?: ExtensionState): Promise<void> {
  const currentState = state ?? (await getStoredState());
  if (currentState.currentSession && !currentState.currentSession.isPaused) {
    const totalMs = currentState.currentSession.totalActiveMs;

    await chrome.action.setBadgeBackgroundColor({ color: "#05070A" });
    await chrome.action.setBadgeText({ text: formatCompactDuration(totalMs).replace(" ", "") });
    return;
  }

  const streak = currentState.streakData.currentStreak;
  await chrome.action.setBadgeBackgroundColor({ color: "#FF7A00" });
  await chrome.action.setBadgeText({ text: streak > 0 ? `${streak}` : "" });
}

async function notifyActiveTabToRefresh(tabId?: number): Promise<void> {
  try {
    const resolvedTabId = tabId ?? (await getCurrentActiveTab())?.id;
    if (resolvedTabId == null) {
      return;
    }

    await chrome.tabs.sendMessage(resolvedTabId, { type: "REFRESH_PAGE_STATE" });
  } catch {
    // Ignore missing content scripts on unsupported pages.
  }
}

async function openDashboardTab(): Promise<void> {
  await chrome.tabs.create({
    url: chrome.runtime.getURL("src/dashboard/index.html")
  });
}
