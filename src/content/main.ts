import type { ExtensionState, FloatingWidgetMode, PageStateResponse, RuntimeMessage, Settings } from "../shared/types";
import { formatCompactDuration, formatDuration, getFocusMode, getSessionMs } from "../shared/utils";

const OVERLAY_ID = "deadline-block-overlay";
const WIDGET_ID = "deadline-floating-widget";
const PANEL_ID = "deadline-floating-panel";
const PANEL_BACKDROP_ID = "deadline-floating-panel-backdrop";
const MIN_MARGIN = 16;
const LOGO_SIZE = 68;
const TIMER_HEIGHT = 72;
const TIMER_MIN_WIDTH = 220;
const TIMER_MAX_WIDTH = 420;

let lastUrl = window.location.href;
let lastState: ExtensionState | null = null;
let dragState:
  | {
      pointerId: number;
      startX: number;
      startY: number;
      originX: number;
      originY: number;
      moved: boolean;
    }
  | null = null;
let resizeState:
  | {
      pointerId: number;
      startX: number;
      startWidth: number;
      resized: boolean;
    }
  | null = null;

void refreshUiState();
window.addEventListener("focus", () => {
  void refreshUiState();
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && lastState?.settings.floatingWidgetMode === "panel") {
    void closeFloatingPanelToTimer();
  }
});
window.addEventListener("resize", () => {
  if (!lastState?.settings.floatingWidgetEnabled) {
    return;
  }

  void persistWidgetPosition(getClampedPosition(getWidgetPosition()));
  updateFloatingWidget();
  updateFloatingPanelPosition();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    void refreshUiState();
  }
});

setInterval(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    void refreshUiState();
    return;
  }

  updateFloatingWidget();
}, 1000);

chrome.storage.onChanged.addListener(() => {
  void refreshUiState();
});

chrome.runtime.onMessage.addListener((message: { type?: string }) => {
  if (message.type === "REFRESH_PAGE_STATE") {
    void refreshUiState();
  }
});

async function refreshUiState(): Promise<void> {
  if (!/^https?:|^file:/.test(window.location.protocol)) {
    return;
  }

  try {
    const [pageState, extensionState] = await Promise.all([getPageState(), getExtensionState()]);
    lastState = extensionState;

    if (pageState.isBlocked) {
      renderOverlay(pageState);
    } else {
      removeOverlay();
    }

    renderFloatingWidget();
  } catch {
    removeOverlay();
    removeFloatingWidget();
  }
}

async function getPageState(): Promise<PageStateResponse> {
  return (await chrome.runtime.sendMessage({
    type: "GET_PAGE_STATE",
    url: window.location.href,
    title: document.title
  } satisfies RuntimeMessage)) as PageStateResponse;
}

async function getExtensionState(): Promise<ExtensionState> {
  return (await chrome.runtime.sendMessage({ type: "GET_STATE" } satisfies RuntimeMessage)) as ExtensionState;
}

async function patchSettings(patch: Partial<Settings>): Promise<void> {
  await chrome.runtime.sendMessage({
    type: "UPDATE_SETTINGS",
    patch
  } satisfies RuntimeMessage);
}

function renderOverlay(state: PageStateResponse): void {
  const existing = document.getElementById(OVERLAY_ID);
  if (existing) {
    updateOverlay(existing, state);
    return;
  }

  const overlay = document.createElement("div");
  overlay.id = OVERLAY_ID;
  overlay.setAttribute("style", getOverlayStyles(state.accentColor));
  overlay.innerHTML = getOverlayMarkup(state);
  bindOverlayActions(overlay);
  document.documentElement.appendChild(overlay);
}

function updateOverlay(element: HTMLElement, state: PageStateResponse): void {
  element.setAttribute("style", getOverlayStyles(state.accentColor));
  element.innerHTML = getOverlayMarkup(state);
  bindOverlayActions(element);
}

function bindOverlayActions(root: HTMLElement): void {
  const backButton = root.querySelector<HTMLButtonElement>("[data-action='back']");
  const checkButton = root.querySelector<HTMLButtonElement>("[data-action='check']");

  backButton?.addEventListener("click", () => {
    window.history.back();
  });

  checkButton?.addEventListener("click", () => {
    void refreshUiState();
  });
}

function removeOverlay(): void {
  document.getElementById(OVERLAY_ID)?.remove();
}

function renderFloatingWidget(): void {
  if (!lastState?.settings.floatingWidgetEnabled) {
    removeFloatingWidget();
    return;
  }

  const existing = document.getElementById(WIDGET_ID);
  if (!existing) {
    const widget = document.createElement("div");
    widget.id = WIDGET_ID;
    widget.setAttribute("style", getWidgetShellStyles());
    widget.innerHTML = getWidgetMarkup();
    bindWidgetActions(widget);
    document.documentElement.appendChild(widget);
  }

  updateFloatingWidget();

  if (lastState.settings.floatingWidgetMode === "panel") {
    renderFloatingPanel();
  } else {
    removeFloatingPanel();
  }
}

function bindWidgetActions(widget: HTMLElement): void {
  widget.addEventListener("pointerdown", handleWidgetPointerDown);

  widget.addEventListener("click", (event) => {
    if (dragState?.moved || resizeState?.resized) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    const target = event.target as HTMLElement | null;
    const action = target?.closest<HTMLElement>("[data-action]")?.dataset.action;

    if (action === "collapse-logo") {
      event.stopPropagation();
      void setWidgetMode("logo");
      return;
    }

    if (action === "collapse-timer") {
      event.stopPropagation();
      void setWidgetMode("timer");
      return;
    }

    if (action === "close-widget") {
      event.stopPropagation();
      void patchSettings({ floatingWidgetEnabled: false });
      return;
    }

    if (action === "resize-widget") {
      event.stopPropagation();
      return;
    }

    const mode = lastState?.settings.floatingWidgetMode ?? "timer";
    if (mode === "logo") {
      void setWidgetMode("timer");
      return;
    }

    if (mode === "timer") {
      void setWidgetMode("panel");
      return;
    }

    void setWidgetMode("timer");
  });
}

function handleWidgetPointerDown(event: PointerEvent): void {
  const widget = document.getElementById(WIDGET_ID);
  const target = event.target as HTMLElement | null;
  if (target?.closest("[data-action='resize-widget']")) {
    handleResizePointerDown(event);
    return;
  }

  if (!(widget instanceof HTMLElement) || target?.closest("[data-action]")) {
    return;
  }

  const position = getWidgetPosition();
  dragState = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    originX: position.x,
    originY: position.y,
    moved: false
  };

  widget.setPointerCapture(event.pointerId);
  widget.addEventListener("pointermove", handleWidgetPointerMove);
  widget.addEventListener("pointerup", handleWidgetPointerUp);
  widget.addEventListener("pointercancel", handleWidgetPointerUp);
}

function handleResizePointerDown(event: PointerEvent): void {
  const widget = document.getElementById(WIDGET_ID);
  if (!(widget instanceof HTMLElement)) {
    return;
  }

  const mode = lastState?.settings.floatingWidgetMode ?? "timer";
  if (mode === "logo") {
    return;
  }

  resizeState = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startWidth: widget.getBoundingClientRect().width,
    resized: false
  };

  event.preventDefault();
  event.stopPropagation();
  widget.setPointerCapture(event.pointerId);
  widget.addEventListener("pointermove", handleResizePointerMove);
  widget.addEventListener("pointerup", handleResizePointerUp);
  widget.addEventListener("pointercancel", handleResizePointerUp);
}

function handleWidgetPointerMove(event: PointerEvent): void {
  const widget = document.getElementById(WIDGET_ID);
  if (!(widget instanceof HTMLElement) || !dragState || event.pointerId !== dragState.pointerId) {
    return;
  }

  const nextPosition = getClampedPosition({
    x: dragState.originX + (event.clientX - dragState.startX),
    y: dragState.originY + (event.clientY - dragState.startY)
  });

  if (Math.abs(event.clientX - dragState.startX) > 4 || Math.abs(event.clientY - dragState.startY) > 4) {
    dragState.moved = true;
  }

  applyWidgetPosition(widget, nextPosition);
  updateFloatingPanelPosition();
}

function handleWidgetPointerUp(event: PointerEvent): void {
  const widget = document.getElementById(WIDGET_ID);
  if (!(widget instanceof HTMLElement) || !dragState || event.pointerId !== dragState.pointerId) {
    return;
  }

  widget.releasePointerCapture(event.pointerId);
  widget.removeEventListener("pointermove", handleWidgetPointerMove);
  widget.removeEventListener("pointerup", handleWidgetPointerUp);
  widget.removeEventListener("pointercancel", handleWidgetPointerUp);

  const position = getClampedPosition(getWidgetPosition());
  void persistWidgetPosition(position);

  // Let the click handler see that a drag occurred before resetting.
  window.setTimeout(() => {
    dragState = null;
  }, 0);
}

function handleResizePointerMove(event: PointerEvent): void {
  const widget = document.getElementById(WIDGET_ID);
  if (!(widget instanceof HTMLElement) || !resizeState || event.pointerId !== resizeState.pointerId) {
    return;
  }

  const nextWidth = clampWidth(resizeState.startWidth + (event.clientX - resizeState.startX));
  if (Math.abs(event.clientX - resizeState.startX) > 4) {
    resizeState.resized = true;
  }

  widget.style.width = `${nextWidth}px`;
  const position = getClampedPositionForWidth(getWidgetPosition(), nextWidth);
  applyWidgetPosition(widget, position);
  updateFloatingPanelPosition();
}

function handleResizePointerUp(event: PointerEvent): void {
  const widget = document.getElementById(WIDGET_ID);
  if (!(widget instanceof HTMLElement) || !resizeState || event.pointerId !== resizeState.pointerId) {
    return;
  }

  widget.releasePointerCapture(event.pointerId);
  widget.removeEventListener("pointermove", handleResizePointerMove);
  widget.removeEventListener("pointerup", handleResizePointerUp);
  widget.removeEventListener("pointercancel", handleResizePointerUp);

  const width = clampWidth(widget.getBoundingClientRect().width);
  const position = getClampedPositionForWidth(getWidgetPosition(), width);
  applyWidgetPosition(widget, position);
  void patchSettings({
    floatingWidgetWidth: width,
    floatingWidgetPosition: position
  });

  window.setTimeout(() => {
    resizeState = null;
  }, 0);
}

function updateFloatingWidget(): void {
  const widget = document.getElementById(WIDGET_ID);
  if (!(widget instanceof HTMLElement) || !lastState?.settings.floatingWidgetEnabled) {
    return;
  }

  const content = widget.querySelector<HTMLElement>("[data-role='widget-content']");
  if (!content) {
    return;
  }

  const focusMode = getFocusMode(lastState, lastState.currentSession?.focusModeId ?? lastState.settings.defaultFocusModeId);
  const sessionMs = getSessionMs(lastState, Date.now());
  const timerLabel =
    focusMode.timerType === "countdown" && focusMode.timerDurationMs
      ? formatDuration(Math.max(0, focusMode.timerDurationMs - sessionMs))
      : formatDuration(sessionMs);
  const mode = lastState.settings.floatingWidgetMode;
  const timerWidth = clampWidth(lastState.settings.floatingWidgetWidth ?? 256);
  const session = lastState.currentSession;
  const isLive = Boolean(session && !session.isPaused);
  const isWaiting = Boolean(isLive && session?.activeTabStartTs == null);
  const isFreshStart = Boolean(isLive && nowMinus(session?.startTs) <= 15000);

  widget.style.width = mode === "logo" ? `${LOGO_SIZE}px` : `${timerWidth}px`;
  widget.style.borderRadius = mode === "logo" ? "999px" : "24px";
  widget.style.padding = mode === "logo" ? "10px" : "10px 12px";
  widget.style.borderColor =
    isFreshStart || mode === "panel"
      ? "rgba(255,255,255,0.18)"
      : isWaiting
        ? "rgba(255,255,255,0.12)"
        : "rgba(255,255,255,0.1)";
  widget.style.boxShadow =
    mode === "panel"
      ? "0 20px 56px rgba(0,0,0,0.30), 0 0 0 1px rgba(255,255,255,0.05) inset"
      : isFreshStart
        ? `0 22px 56px rgba(0,0,0,0.26), 0 0 28px ${focusMode.accentColor}35, 0 0 0 1px rgba(255,255,255,0.04) inset`
        : isWaiting
          ? "0 18px 46px rgba(0,0,0,0.18), 0 0 0 1px rgba(255,255,255,0.03) inset"
          : "0 18px 46px rgba(0,0,0,0.24), 0 0 0 1px rgba(255,255,255,0.03) inset";
  widget.style.background =
    isFreshStart
      ? `radial-gradient(circle at top left, ${focusMode.accentColor}33, transparent 34%), linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03) 34%, rgba(255,255,255,0.01)), rgba(10,12,18,0.44)`
      : isWaiting
        ? "radial-gradient(circle at top left, rgba(255,255,255,0.10), transparent 34%), linear-gradient(180deg, rgba(255,255,255,0.07), rgba(255,255,255,0.02) 34%, rgba(255,255,255,0.01)), rgba(10,12,18,0.36)"
        : "radial-gradient(circle at top left, rgba(255,255,255,0.14), transparent 34%), linear-gradient(180deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02) 34%, rgba(255,255,255,0.01)), rgba(10,12,18,0.42)";

  content.innerHTML =
    mode === "logo"
      ? getLogoModeMarkup(focusMode.accentColor)
      : getTimerModeMarkup({
          accentColor: focusMode.accentColor,
          timerLabel,
          modeName: isWaiting ? "Waiting" : session?.isPaused ? "Paused" : focusMode.name,
          isPanelOpen: mode === "panel"
        });

  applyWidgetPosition(
    widget,
    getClampedPositionForWidth(lastState.settings.floatingWidgetPosition ?? getDefaultPosition(), mode === "logo" ? LOGO_SIZE : timerWidth)
  );
  updateFloatingPanelPosition();
}

function nowMinus(value?: number | null): number {
  return value == null ? Number.POSITIVE_INFINITY : Date.now() - value;
}

function renderFloatingPanel(): void {
  if (!lastState?.settings.floatingWidgetEnabled || lastState.settings.floatingWidgetMode !== "panel") {
    return;
  }

  renderFloatingPanelBackdrop();

  const existing = document.getElementById(PANEL_ID);
  if (existing) {
    updateFloatingPanelPosition();
    return;
  }

  const panel = document.createElement("div");
  panel.id = PANEL_ID;
  panel.setAttribute("style", getPanelStyles());
  panel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,0.08);background:rgba(255,255,255,0.03);">
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="display:inline-flex;width:10px;height:10px;border-radius:999px;background:#fff;box-shadow:0 0 14px rgba(255,255,255,0.9);"></span>
        <span style="font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:rgba(241,243,249,0.68);">Deadline.</span>
      </div>
      <button data-action="panel-close" style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border:none;border-radius:999px;background:rgba(255,255,255,0.06);color:#F1F3F9;font-size:16px;line-height:1;cursor:pointer;">×</button>
    </div>
    <iframe
      src="${chrome.runtime.getURL("src/popup/index.html?embedded=1")}"
      style="width:480px;height:580px;border:none;background:transparent;"
      title="Deadline popup"
    ></iframe>
  `;

  panel.querySelector<HTMLButtonElement>("[data-action='panel-close']")?.addEventListener("click", () => {
    void closeFloatingPanelToTimer();
  });

  document.documentElement.appendChild(panel);
  updateFloatingPanelPosition();
}

function renderFloatingPanelBackdrop(): void {
  const existing = document.getElementById(PANEL_BACKDROP_ID);
  if (existing) {
    return;
  }

  const backdrop = document.createElement("button");
  backdrop.id = PANEL_BACKDROP_ID;
  backdrop.type = "button";
  backdrop.setAttribute("aria-label", "Close Deadline panel");
  backdrop.setAttribute("style", getPanelBackdropStyles());
  backdrop.addEventListener("click", () => {
    void closeFloatingPanelToTimer();
  });
  document.documentElement.appendChild(backdrop);
}

function updateFloatingPanelPosition(): void {
  const panel = document.getElementById(PANEL_ID);
  const widget = document.getElementById(WIDGET_ID);
  if (!(panel instanceof HTMLElement) || !(widget instanceof HTMLElement)) {
    return;
  }

  const widgetRect = widget.getBoundingClientRect();
  const panelWidth = 480;
  const panelHeight = 638;
  let left = widgetRect.right - panelWidth;
  let top = widgetRect.top - panelHeight - 12;

  if (left < MIN_MARGIN) {
    left = MIN_MARGIN;
  }

  if (left + panelWidth > window.innerWidth - MIN_MARGIN) {
    left = window.innerWidth - panelWidth - MIN_MARGIN;
  }

  if (top < MIN_MARGIN) {
    top = Math.min(window.innerHeight - panelHeight - MIN_MARGIN, widgetRect.bottom + 12);
  }

  panel.style.left = `${left}px`;
  panel.style.top = `${Math.max(MIN_MARGIN, top)}px`;
}

function removeFloatingPanel(): void {
  document.getElementById(PANEL_ID)?.remove();
  document.getElementById(PANEL_BACKDROP_ID)?.remove();
}

function removeFloatingWidget(): void {
  document.getElementById(WIDGET_ID)?.remove();
  removeFloatingPanel();
}

async function setWidgetMode(mode: FloatingWidgetMode): Promise<void> {
  await patchSettings({ floatingWidgetMode: mode });
}

async function closeFloatingPanelToTimer(): Promise<void> {
  await setWidgetMode("timer");
}

async function persistWidgetPosition(position: { x: number; y: number }): Promise<void> {
  await patchSettings({
    floatingWidgetPosition: position
  });
}

function getWidgetPosition(): { x: number; y: number } {
  const widget = document.getElementById(WIDGET_ID);
  if (!(widget instanceof HTMLElement)) {
    return lastState?.settings.floatingWidgetPosition ?? getDefaultPosition();
  }

  return {
    x: parseFloat(widget.style.left || "0"),
    y: parseFloat(widget.style.top || "0")
  };
}

function getClampedPosition(position: { x: number; y: number }): { x: number; y: number } {
  const mode = lastState?.settings.floatingWidgetMode ?? "timer";
  const width = mode === "logo" ? LOGO_SIZE : clampWidth(lastState?.settings.floatingWidgetWidth ?? 256);
  return getClampedPositionForWidth(position, width);
}

function getClampedPositionForWidth(position: { x: number; y: number }, width: number): { x: number; y: number } {
  const mode = lastState?.settings.floatingWidgetMode ?? "timer";
  const height = mode === "logo" ? LOGO_SIZE : TIMER_HEIGHT;

  return {
    x: Math.min(Math.max(MIN_MARGIN, position.x), window.innerWidth - width - MIN_MARGIN),
    y: Math.min(Math.max(MIN_MARGIN, position.y), window.innerHeight - height - MIN_MARGIN)
  };
}

function applyWidgetPosition(widget: HTMLElement, position: { x: number; y: number }): void {
  widget.style.left = `${position.x}px`;
  widget.style.top = `${position.y}px`;
}

function getDefaultPosition(): { x: number; y: number } {
  const mode = lastState?.settings.floatingWidgetMode ?? "timer";
  const width = mode === "logo" ? LOGO_SIZE : clampWidth(lastState?.settings.floatingWidgetWidth ?? 256);
  const height = mode === "logo" ? LOGO_SIZE : TIMER_HEIGHT;

  return {
    x: window.innerWidth - width - 24,
    y: window.innerHeight - height - 24
  };
}

function clampWidth(width: number): number {
  return Math.min(TIMER_MAX_WIDTH, Math.max(TIMER_MIN_WIDTH, Math.round(width)));
}

function getOverlayMarkup(state: PageStateResponse): string {
  return `
    <div style="max-width: 520px; width: min(92vw, 520px); padding: 32px; border-radius: 28px; border: 1px solid rgba(255,255,255,0.12); background: rgba(15,17,23,0.96); box-shadow: 0 24px 80px rgba(0,0,0,0.45); color: #F1F3F9; font-family: Inter, system-ui, sans-serif;">
      <div style="display: inline-flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 999px; background: rgba(255,255,255,0.06); color: #A8B0C3; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase;">
        <span style="display: inline-flex; width: 10px; height: 10px; border-radius: 999px; background: ${state.accentColor ?? "#FF7A00"}; box-shadow: 0 0 18px ${state.accentColor ?? "#FF7A00"};"></span>
        ${state.modeName ?? "Focus"} active
      </div>
      <h1 style="margin: 20px 0 12px; font-size: clamp(28px, 4vw, 44px); line-height: 1; letter-spacing: -0.04em;">This site is closed.</h1>
      <p style="margin: 0; font-size: 16px; line-height: 1.6; color: #D8DDEA;">${state.message}</p>
      <div style="margin-top: 24px; padding: 18px; border-radius: 20px; background: rgba(255,255,255,0.05);">
        <div style="font-size: 12px; color: #A8B0C3; text-transform: uppercase; letter-spacing: 0.14em;">Today on this tab</div>
        <div style="margin-top: 6px; font-size: 32px; font-weight: 700; letter-spacing: -0.05em;">${formatCompactDuration(state.spentTodayMs)}</div>
      </div>
      <div style="display: flex; gap: 12px; margin-top: 24px;">
        <button data-action="back" style="border: none; border-radius: 14px; padding: 14px 18px; background: ${state.accentColor ?? "#FF7A00"}; color: #05070A; font-weight: 700; cursor: pointer;">Go back</button>
        <button data-action="check" style="border: 1px solid rgba(255,255,255,0.15); border-radius: 14px; padding: 14px 18px; background: transparent; color: #F1F3F9; font-weight: 600; cursor: pointer;">Check again</button>
      </div>
    </div>
  `;
}

function getOverlayStyles(accentColor: string | null): string {
  return `
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background:
      radial-gradient(circle at top, ${accentColor ?? "#FF7A00"}26, transparent 30%),
      rgba(5, 7, 10, 0.82);
    backdrop-filter: blur(10px);
  `;
}

function getWidgetShellStyles(): string {
  return `
    position: fixed;
    left: 0;
    top: 0;
    z-index: 2147483645;
    display: inline-flex;
    align-items: center;
    cursor: pointer;
    user-select: none;
    position: fixed;
    overflow: hidden;
    transition: width 160ms ease, border-radius 160ms ease, padding 160ms ease, transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
    border: 1px solid rgba(255,255,255,0.1);
    background:
      radial-gradient(circle at top left, rgba(255,255,255,0.14), transparent 34%),
      linear-gradient(180deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02) 34%, rgba(255,255,255,0.01)),
      rgba(10,12,18,0.42);
    box-shadow: 0 18px 46px rgba(0,0,0,0.24), 0 0 0 1px rgba(255,255,255,0.03) inset;
    backdrop-filter: blur(22px) saturate(160%);
    -webkit-backdrop-filter: blur(22px) saturate(160%);
    color: #F1F3F9;
    font-family: Inter, system-ui, sans-serif;
  `;
}

function getWidgetMarkup(): string {
  return `
    <div style="position:absolute;inset:1px;border-radius:inherit;background:linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03) 28%, rgba(255,255,255,0.00) 60%);pointer-events:none;"></div>
    <div data-role="widget-content" style="position:relative;z-index:1;display:flex;align-items:center;gap:10px;width:100%;min-width:0;"></div>
  `;
}

function getLogoModeMarkup(accentColor: string): string {
  return `
    <div style="display:flex;align-items:center;justify-content:center;width:100%;">
      <span style="display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;border-radius:999px;background:${accentColor};color:#05070A;font-size:24px;font-weight:800;box-shadow:0 0 18px ${accentColor}55;">.</span>
    </div>
  `;
}

function getTimerModeMarkup(input: {
  accentColor: string;
  timerLabel: string;
  modeName: string;
  isPanelOpen: boolean;
}): string {
  return `
    <button
      data-action="collapse-logo"
      title="Collapse to logo"
      style="border:1px solid rgba(255,255,255,0.06);background:rgba(255,255,255,0.06);display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:999px;padding:0;cursor:pointer;flex:0 0 auto;box-shadow:inset 0 1px 0 rgba(255,255,255,0.08);"
    >
      <span style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:999px;background:${input.accentColor};color:#05070A;font-size:18px;font-weight:800;box-shadow:0 0 14px ${input.accentColor}44;">.</span>
    </button>
    <span style="display:flex;flex-direction:column;align-items:flex-start;justify-content:center;min-width:0;flex:1 1 auto;">
      <span style="font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:rgba(241,243,249,0.5);line-height:1.2;">${input.modeName}</span>
      <span style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:24px;line-height:1.05;letter-spacing:-0.08em;color:#F1F3F9;font-variant-numeric:tabular-nums;">${input.timerLabel}</span>
    </span>
    <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:34px;flex:0 0 auto;color:rgba(241,243,249,${input.isPanelOpen ? "0.82" : "0.38"});font-size:14px;">${input.isPanelOpen ? "▾" : "▸"}</span>
    <span
      data-action="resize-widget"
      title="Resize timer"
      style="display:inline-flex;align-items:center;justify-content:center;align-self:stretch;width:10px;cursor:ew-resize;flex:0 0 auto;position:relative;"
    >
      <span style="display:block;width:1px;height:20px;background:rgba(241,243,249,0.14);border-radius:999px;"></span>
    </span>
  `;
}

function getPanelStyles(): string {
  return `
    position: fixed;
    z-index: 2147483646;
    width: 480px;
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 28px;
    overflow: hidden;
    background: rgba(15,17,23,0.98);
    box-shadow: 0 28px 80px rgba(0,0,0,0.45);
    backdrop-filter: blur(20px);
  `;
}

function getPanelBackdropStyles(): string {
  return `
    position: fixed;
    inset: 0;
    z-index: 2147483644;
    border: none;
    background: transparent;
    padding: 0;
    margin: 0;
    cursor: default;
  `;
}
