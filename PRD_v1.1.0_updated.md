# PRD: Deadline — Productivity Behavior Engine (Chrome Extension)

> **"You don't have time. You have a deadline."**

**Version:** 1.1.0  
**Status:** Draft — Ready for Engineering  
**Owner:** Product Team  
**Last Updated:** 2025-06 → Updated 2026-04 (Analytics + Tab Breakdown expanded)

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Goals & Non-Goals](#2-goals--non-goals)
3. [User Personas](#3-user-personas)
4. [User Journeys](#4-user-journeys)
5. [Feature Breakdown](#5-feature-breakdown)
   - 5.1 Time Tracking Engine
   - 5.2 Focus Modes
   - 5.3 Website Restriction System
   - 5.4 To-Do List
   - 5.5 Analytics Dashboard
   - 5.6 Streak & Heatmap System
   - 5.7 Honor Titles
   - 5.8 Motivational Engine
   - 5.9 Smart Notifications
   - 5.10 UI System
   - 5.11 Keyboard Shortcut System
   - 5.12 Addictive Engagement Features
   - 5.13 Reality Awareness Feature
   - **5.14 Per-Tab Time Breakdown (Tab Time Lens)**
6. [System Architecture](#6-system-architecture)
7. [Data Model](#7-data-model)
8. [Chrome API Usage Plan](#8-chrome-api-usage-plan)
9. [UX/UI Guidelines](#9-uxui-guidelines)
10. [Psychological Design Strategy](#10-psychological-design-strategy)
11. [Development Phases](#11-development-phases)
12. [Risks & Mitigations](#12-risks--mitigations)
13. [Future Expansion Ideas](#13-future-expansion-ideas)

---

## 1. Product Overview

**Deadline** is a Chrome Extension built as a behavior engine, not just a time tracker. Its fundamental job is to make users viscerally aware of how they spend every hour, push them into high-output focus states, and create addictive positive feedback loops that make productive behavior feel rewarding and identity-defining.

**Tagline:** *"You don't have time. You have a deadline."*

This name is not accidental. Every hour that passes is a deadline missed or a deadline met. The product embeds this urgency into every screen, every number, every message. Time is finite and visible — always.

The product operates at the intersection of behavioral psychology, real-time UI feedback, and lightweight gamification. It tracks time at the browser level — including a granular **per-tab breakdown** of every minute spent — enforces focus modes, restricts distracting websites, and surfaces insights that carry emotional weight — not dry statistics.

**Core Loop:**

```
Open browser → Start session → See real-time focus status →
Hit milestones → Earn identity rank → Feel loss aversion → Stay consistent → Build streak
```

**Positioning:** The product sits between a minimalist productivity timer (e.g., Toggl) and a behavioral nudge system (e.g., RescueTime + Habitica). It takes the best of both without the bloat of either.

**Stack:** Chrome Extension (Manifest V3) · React · TailwindCSS · Zustand · chrome.storage · chrome.tabs · chrome.notifications

---

## 2. Goals & Non-Goals

### Goals

- Track active browser time per domain, per session, and per individual tab (with tab title) with high accuracy.
- Offer multiple focus modes (Deep Work, Pomodoro, Chill, Custom) that meaningfully alter the experience.
- Block or interrupt distracting websites with a motivational overlay that feels persuasive, not punitive.
- Surface real-time and historical analytics that create emotional impact.
- Build a gamification layer (streaks, heatmaps, honor titles) that drives daily return.
- Deliver smart, context-aware notifications that increase engagement without causing fatigue.
- Maintain a minimal, fast, frictionless UI that requires zero onboarding.
- Work reliably across all tabs and windows, including after browser restarts.

### Non-Goals

- Deadline is NOT a full project management tool. Task features are lightweight by design.
- Deadline does NOT sync to the cloud in Phase 1. All data is local.
- Deadline does NOT track time outside the browser (desktop apps, AFK time).
- Deadline does NOT require user registration or accounts in Phase 1.
- Deadline does NOT integrate with external calendars, Notion, or Jira in Phase 1.
- Deadline is NOT a parental control tool and will not be positioned as one.

---

## 3. User Personas

### Persona A — "The Overwhelmed Student" (Primary)

- **Age:** 18–24
- **Context:** University student juggling coursework, side projects, and social media temptation.
- **Pain:** Sits at laptop for 6 hours but barely produces 90 minutes of real work.
- **Motivation:** Wants to feel in control, track real effort, and stop wasting time.
- **Behavior:** Susceptible to streaks, visual progress, and identity-driven language ("I'm a grinder").
- **Device Usage:** Chrome-heavy. Uses YouTube, Reddit, and Instagram as escape hatches.
- **Key Need:** Low-friction start, visual proof of focus, shame avoidance via loss aversion.

### Persona B — "The Remote Professional" (Secondary)

- **Age:** 26–38
- **Context:** Works from home in a knowledge-heavy role (engineering, design, writing, consulting).
- **Pain:** Context switching, distraction from Slack/social, difficulty deep-working without external structure.
- **Motivation:** Wants to protect Deep Work blocks, track billable or creative hours, and feel accomplished by EOD.
- **Behavior:** Responds to analytics, weekly trends, and realistic goals.
- **Device Usage:** Multi-tab, multi-window, Chrome as primary browser.
- **Key Need:** Reliable tracking across complex sessions, meaningful weekly analytics, Pomodoro structure.

### Persona C — "The Self-Optimizer" (Tertiary)

- **Age:** 22–35
- **Context:** Builder mentality — side hustler, founder, developer — obsessed with personal performance.
- **Pain:** Wants data-driven proof that effort is compounding. Distrusts vague productivity advice.
- **Motivation:** Metrics, streaks, heatmaps, and identity ranks that feel earned, not inflated.
- **Behavior:** Will push to hit "Musk Mode" just to see what it looks like. Will share heatmaps.
- **Device Usage:** Power user. Expects keyboard shortcuts and instant UI response.
- **Key Need:** Granular analytics, high-ceiling gamification, customization.

---

## 4. User Journeys

### Journey 1 — First Install (Onboarding)

```
Install from Chrome Web Store
→ Extension icon appears in toolbar
→ Popup opens automatically on first install
→ Single-screen onboarding: Name entry (optional) + Choose default focus mode
→ "Start Tracking" CTA — one click
→ Timer begins immediately
→ First motivational message fires after 5 minutes of activity
→ At 25 minutes: first streak milestone notification
```

**Edge Cases:**
- User closes popup without completing onboarding → default settings apply silently, tracking begins on next tab navigation.
- User opens multiple windows on install → tracking attaches to the active focused window only.

### Journey 2 — Daily Active Use

```
User opens Chrome
→ Extension auto-resumes tracking (if it was active)
→ Popup shows: current session time, today's total, current rank, active task
→ User sees motivational message based on current state
→ User starts a Pomodoro session → 25-min timer begins → websites restricted if configured
→ After 25 min: break notification fires → break timer begins
→ Break ends → nudge to restart appears
→ End of day: "Reality Awareness" message fires ("You focused for 3h 40m today. 🔥")
```

**Edge Cases:**
- User ignores restart nudge for 10+ minutes → escalating nudge with loss aversion message.
- User closes Chrome mid-session → session saved at last checkpoint; resume available on reopen.
- System clock changes (timezone, DST) → all timestamps stored in UTC; rendering adjusts client-side.

### Journey 3 — Blocked Website Visit

```
User navigates to reddit.com (blocked in current mode)
→ Page content is immediately overlaid (not redirected) with Deadline block screen
→ Screen shows: current session time + motivational message + "Override" option
→ Override requires clicking confirmation (2-step to prevent accidental bypasses)
→ Override grants 5-minute access → timer visible on overlay countdown
→ After 5 min: overlay reappears
```

**Edge Cases:**
- User opens blocked site in a new tab while on a different tab → overlay applies on tab focus.
- User is on a blocked site when focus mode starts → overlay fires immediately.
- User switches focus modes to one that doesn't block the site → overlay disappears.

### Journey 4 — Returning After Absence

```
User hasn't opened Chrome for 2 days
→ Streak broken — first popup message acknowledges this empathetically
→ Heatmap shows gap visually
→ "Restart your streak" CTA shown
→ User starts new session → streak counter resets to 1 → fresh motivation
```

**Edge Cases:**
- User used Chrome but never started a focus session → streak counts as broken regardless.
- User is in a timezone where midnight differs from server → all streak calculations use local midnight.

---

## 5. Feature Breakdown

### 5.1 Time Tracking Engine

**Description:** The core data collection layer. Tracks where time goes with tab-level and domain-level resolution.

**Behaviors:**

- On tab focus change: log end time for previous tab, start timestamp for new tab.
- On window blur (user switched to another application): pause active tab timer.
- On window focus regain: resume timer for the now-active tab.
- Idle detection: if no mouse/keyboard input for 3 minutes (configurable), pause timer and log as idle.
- On idle return: show brief "You were away for X minutes" message; do NOT auto-count idle time as active.
- Domain extraction: strip subdomains for tracking (e.g., `mail.google.com` → `google.com`). Configurable to full subdomain tracking.
- Session = continuous block of active browser usage without a gap > 30 minutes (configurable).
- Total time = sum of all active tab time within a calendar day (local midnight to midnight).

**Edge Cases:**

- Chrome internal pages (`chrome://`, `chrome-extension://`) → log as "Browser" category, not productive or distracting.
- PDF viewer, file:// pages → tracked as "Local Files" category.
- Multiple windows → only the window with OS-level focus is active at any time; background windows are paused.
- Rapid tab switching (< 2 seconds per tab) → debounce: only log time if tab is active for > 2 seconds.
- System sleep/hibernate → detect via large timestamp gap on service worker wake; log gap as idle.

**Data emitted per tab-visit:**

```ts
{
  domain: string,
  url: string,          // stored as domain only after processing
  startTs: number,      // epoch ms
  endTs: number,        // epoch ms
  duration: number,     // ms
  sessionId: string,
  focusModeId: string | null,
  isIdle: boolean
}
```

---

### 5.2 Focus Modes

**Description:** Named configurations that alter timer behavior, restriction lists, notifications, and UI appearance.

**Built-in Modes:**

| Mode | Timer | Breaks | Restriction Level | UI Accent |
|---|---|---|---|---|
| Deep Work | Stopwatch (up) | None enforced | High (strict) | Dark / Indigo |
| Pomodoro | 25-min countdown | 5-min auto | Medium | Orange / Amber |
| Study Sprint | 50-min countdown | 10-min auto | Medium | Teal |
| Chill Work | Stopwatch (up) | None | Low (warnings only) | Purple / Soft |
| Custom | User-defined | User-defined | User-defined | User-defined accent |

**Mode Properties (stored per mode):**

```ts
{
  id: string,
  name: string,
  timerType: "stopwatch" | "countdown",
  timerDurationMs: number | null,
  breakDurationMs: number | null,
  autoBreak: boolean,
  restrictedDomains: string[],
  notificationIntervalMs: number,
  accentColor: string,         // hex
  backgroundStyle: string      // "dark" | "light" | "gradient"
}
```

**Mode Switching:**

- User can switch modes from the popup at any time.
- Switching modes mid-session resets the session timer and applies new restrictions immediately.
- Confirm modal shown before switching during an active Pomodoro/countdown to prevent accidental resets.

**Custom Mode:**

- User sets: timer type, duration, break duration, restriction list, notification interval.
- Unlimited custom modes can be saved.
- Custom modes appear alongside built-in modes in the mode switcher.

**Edge Cases:**

- User switches to a less restrictive mode to bypass a block → allowed, but logged as a "mode override event." Analytics surface this.
- Countdown timer reaches 0 while browser is backgrounded → notification fires; popup badge updates on next open.
- User closes Chrome mid-countdown → on reopen, popup shows "Your session ended while you were away."

---

### 5.3 Website Restriction System

**Description:** Interrupts access to user-configured distracting websites during active focus modes, using a motivational overlay rather than a redirect.

**Implementation:**

- Content script injected into all pages on activation.
- When the current domain is in the active mode's restricted list AND a focus session is active:
  - Content script injects a full-viewport overlay (`position: fixed; z-index: 2147483647`).
  - Overlay covers page content but does not navigate away (prevents losing page state).
  - Page's scroll and interaction are blocked via `pointer-events: none` on body.

**Overlay Content:**

- Current session timer (live, ticking)
- Current honor title + rank
- A context-aware motivational message
- Three actions:
  - **"Back to Work"** → closes tab or goes back in history
  - **"Override (5 min)"** → starts a 5-minute grace period countdown visible in overlay corner
  - **"Edit Restrictions"** → opens extension popup to modify blocked sites

**Override Behavior:**

- Override requires a second click on a confirmation button to avoid accidental access.
- Overlay reappears after 5 minutes automatically (cannot be dismissed again for 10 minutes — configurable).
- Override events are logged and surfaced in analytics ("You bypassed 3 blocks today").

**Adding Sites to Block List:**

- From popup: type a domain or click "Block current site" button.
- From overlay: "Always block this site" toggle available.
- Domains stored per-mode.

**Edge Cases:**

- Page uses iframe to embed a blocked domain → iframe is also overlaid via content script.
- Restricted site loads before content script injects → brief flash of content is acceptable; overlay fires within < 300ms of DOMContentLoaded.
- User navigates to a blocked site via address bar while popup is open → popup closes, overlay fires on the tab.
- Restricted site uses `history.pushState` to change URL → content script listens to `popstate` and re-evaluates domain on each navigation.
- HTTPS mixed content pages → restriction applies to the top-level domain regardless.

---

### 5.4 To-Do List

**Description:** A minimal, frictionless task layer for anchoring focus sessions to intentional work.

**Features:**

- Add task: single text input, Enter to submit.
- Task list visible in popup (max 7 tasks displayed before scroll).
- Mark complete: checkbox → task moves to "Completed" section with strikethrough animation.
- Delete task: swipe gesture (mobile) or hover-reveal trash icon.
- Link task to session: "Focus on this" button starts/resumes the active session with task name displayed in the timer view.
- Max 20 active tasks at any time (encourage prioritization, not list bloat).
- Completed tasks archived daily; accessible in Analytics > Daily Summary.

**Task Data Structure:**

```ts
{
  id: string,
  text: string,
  createdAt: number,
  completedAt: number | null,
  linkedSessionIds: string[],
  isArchived: boolean
}
```

**Edge Cases:**

- Task linked to a session, then session is deleted → task still exists; linked session ID is orphaned gracefully (no crash).
- User adds 21st task → toast: "Keep it focused — complete something first." Block add until below 20.
- Task text longer than 120 characters → truncate in display with tooltip on hover.
- Task still "active" at midnight → carries over to next day automatically; timestamp preserved.

---

### 5.5 Analytics Dashboard

**Description:** A full-page, emotionally charged dashboard (expanded view) surfacing time-use insights across **day, week, month, and year**. The analytics experience is not a spreadsheet — it's a mirror. Every view must feel alive, visually distinct, and emotionally resonant. Users should feel something when they look at their data.

---

#### 🎨 Dashboard Visual Design Philosophy

The analytics dashboard is the most visual surface in the product. It uses:

- **Glassmorphism cards** — semi-transparent panels with blur backdrops, subtle borders, layered depth
- **Animated number counters** — all totals count up from 0 on first render (250ms ease-out)
- **Gradient fills on charts** — area charts use vertical gradient (accent color → transparent) for visual weight
- **Color-coded time categories** with consistent tokens across every chart type:
  - 🟢 Productive — `#34D399` (green)
  - 🔴 Distracting — `#F87171` (red)
  - 🟡 Neutral — `#FBBF24` (amber)
  - ⚫ Idle — `#8B90A7` (muted)
- **Top-of-page "Insight Card"** — a single bold statement about the selected time period, styled like a quote with an icon. This is the first thing users read.
- **Period Switcher** — prominent pill tabs at the top: `Day | Week | Month | Year`. Switching periods triggers a smooth cross-fade animation (150ms).

---

#### 📅 Period Switcher

```
[ Day ]  [ Week ]  [ Month ]  [ Year ]
```

- Active tab has accent background + white text.
- Each period remembers the user's last selected sub-range (e.g., "last week" vs. "this week").
- Navigation arrows (`‹` / `›`) let users step back/forward through periods.
- "Today", "This Week", "This Month", "This Year" are always the default landing ranges.

---

#### ☀️ Daily View

**Insight Card:**
> *"You focused for 3h 42m today. That's your best Tuesday in 3 weeks."*

**Panels:**

**1. Hourly Timeline (Hero Chart)**
- Area chart spanning the full day (00:00 → 23:59), broken into 1-hour blocks.
- Each block is color-coded by dominant activity (productive/distracting/idle).
- Hover tooltip: "2:00 PM — 48m focused, 12m distracted."
- Current time shown as a live pulsing vertical line.
- Sessions are overlaid as thick horizontal bars above the timeline.

**2. Focus vs. Distraction Split (Donut Chart)**
- Center label: total browser time.
- Three arcs: Productive / Distracting / Neutral.
- Animated on render (arcs grow from 0° to final position, 400ms).
- Below chart: "Session Quality Score" — ratio of focused to total time, shown as a letter grade (A → F) with color (A = green, F = red).

**3. Top Sites Today (Ranked List)**
- Top 5 domains ranked by time spent.
- Each row: favicon + domain name + colored time bar + time label + category badge.
- Bars animate left-to-right on render.
- A "shame callout" on the #1 distracting site: *"YouTube took 1h 06m from you today — 22% of your day."*
- Expandable to show top 10.

**4. Sessions Timeline**
- Vertical list of today's sessions (start time, duration, focus mode, linked task).
- Each session is a pill — color matches the focus mode's accent color.
- Clicking a session expands it to show per-tab breakdown for that session (links to 5.14).

**5. Reality Awareness Panel (pinned top)**

Dynamic, emotionally weighted insight based on today's data:

| Condition | Message |
|---|---|
| Focused > 4h | "Solid day. You earned it." |
| Focused 2–4h | "You worked 2h 40m today. The gap is closable." |
| Focused < 1h | "You've been online for 5h. Only 38 minutes were focused." |
| High distraction | "Reddit took 1h 22m from you today. Is that the trade-off?" |
| First session | "Day 1. The only direction from here is up." |

---

#### 📆 Weekly View

**Insight Card:**
> *"Your best day this week was Wednesday — 5h 12m focused. Your worst was Monday — 34m."*

**Panels:**

**1. 7-Day Focus Bar Chart (Hero Chart)**
- One vertical bar per day (Mon–Sun).
- Each bar is split into stacked segments: focused (green) / distracted (red) / idle (grey).
- Hover: day label, total time, quality score.
- Bars animate up from the baseline on first render.
- Current day's bar pulses subtly (live data, still in progress).
- **Comparison overlay toggle:** "vs. Last Week" — overlays last week's focused time as a faint outline bar behind each current bar.

**2. Weekly Summary Stats Row**
- Four glassmorphism stat cards in a row:
  - 🔥 **Total Focused** — e.g., `18h 34m`
  - 📈 **vs. Last Week** — e.g., `+2h 11m ↑` (green) or `−45m ↓` (red)
  - 🏆 **Best Day** — e.g., `Wednesday`
  - 💀 **Most Distracted Day** — e.g., `Monday`
- Each card animates in with a staggered 80ms delay.

**3. Most Time Spent On — This Week**
- Ranked list of top domains consumed this week.
- Sorted by total time. Category-tagged.
- Visual: horizontal gradient bar per site, proportional to total weekly time.
- Callout for #1 distracting site: *"Reddit: 3h 44m this week. That's half a workday."*

**4. Day-by-Day Quality Scores**
- Mini scorecards for each day showing: date, total focused time, quality grade.
- Color-coded background (green day = great, red day = rough).
- Clicking a day navigates to that day's Daily View.

**5. Weekly Goal Progress (if goal set)**
- Circular progress ring showing weekly focused time vs. weekly goal.
- Center: `18h 34m / 25h goal`.
- Color changes: red → yellow → green as progress increases.

---

#### 🗓️ Monthly View

**Insight Card:**
> *"April was your best month yet — 62h focused, beating March by 11 hours."*

**Panels:**

**1. GitHub-Style Heatmap (Hero, Full Width)**
- Full month grid (all days of the month in a calendar layout, not just a row strip).
- Each cell = one day. Intensity = focused minutes.
  - 0 min → `#1A1D27` (empty)
  - 1–30 min → `#1e3a2f`
  - 31–60 min → `#34D399` at 30% opacity
  - 1–2h → `#34D399` at 60% opacity
  - 2–4h → `#34D399` at 85% opacity
  - 4h+ → `#34D399` (full accent — "darkest green")
- Hover tooltip: "[Date] — Xh Ym focused · Quality: B+"
- Clicking a cell navigates to that day's Daily View.
- Weekend days have a slightly muted background to distinguish work patterns.

**2. Monthly Summary Stats Row**
- Four stat cards: Total Focused / vs. Last Month / Productive Days Count / Streak High This Month
- Animated counter on render.

**3. Most Time Spent On — This Month**
- Top 10 domains for the month, with total time and percentage of all browser time.
- Visual: proportional horizontal bars.
- Category breakdown pie: "This month: 58% productive, 29% distracting, 13% neutral."
- Callout: *"You spent 6h 20m on YouTube this month. That's 2 full movies."* (relatable time-cost framing)

**4. Monthly Projection Card** *(requires 7+ days of data)*
- Shows current pace → extrapolated monthly total.
- Example: "At your current pace: **48h focused this month**. That's 6 full workdays."
- Progress bar: current vs. projected vs. monthly goal (if set).
- Appears with a subtle shimmer animation to draw attention.

**5. Focus Pattern Heatmap (Time-of-Day × Day-of-Week)**
- 7 columns (Mon–Sun) × 24 rows (hours of the day).
- Each cell's intensity = average focused minutes in that slot across the month.
- Shows "peak productivity windows" — users can see they're sharpest at 9–11 AM on Tuesdays.
- Label: *"Your power hours: Tuesday 9 AM–11 AM."*

---

#### 📊 Yearly View *(NEW)*

**Insight Card:**
> *"In 2025, you focused for 412 hours. That's 17 full 24-hour days of deep work."*

**Panels:**

**1. 52-Week Strip Heatmap (Hero, Full Width)**
- Classic GitHub contribution chart — 52 columns (weeks) × 7 rows (days).
- Color intensity = focused minutes per day (same 5-tier palette as monthly view).
- Hover tooltip: "[Date] — Xh Ym focused"
- Clicking a cell navigates to that day's Daily View.
- Month labels shown above columns (Jan, Feb, Mar…).
- Streak runs are highlighted with a subtle underline glow.

**2. Monthly Breakdown Bar Chart**
- 12 bars — one per month — showing total focused hours.
- Each bar is solid accent color; hovering shows the month's stats.
- "Best Month" bar has a crown emoji label above it.
- "vs. Previous Year" toggle: overlays last year's monthly bars as faint outlines (if data exists).

**3. Yearly Summary Stats Row**
- Six glassmorphism cards:
  - 📅 **Total Days Tracked**
  - ⏱️ **Total Focused Hours**
  - 🔥 **Longest Streak**
  - 🏆 **Best Month**
  - 💀 **Worst Month**
  - 🌟 **Musk Mode Days** (days with 8h+ focus)
- Cards appear with a staggered cascade animation.

**4. Most Time Spent On — This Year (Top Sites Leaderboard)**
- Top 10 domains across the full year, ranked by total hours.
- Each row: favicon + domain + total time + % of all browser time + category badge.
- Visual: animated horizontal bars with gradient fill.
- **Big callout card** for #1 site overall:
  > *"🏆 Most visited site this year: YouTube · 47h 32m · That's 2,852 minutes."*
- **Biggest surprise callout** for #1 unintentional distracting site:
  > *"⚠️ Top time sink: Reddit · 31h 14m. What could you have built with that time?"*

**5. Year-in-Review Personality Card**
- A single animated card summarizing the user's year in human terms.
- Generated from their data patterns:
  - *"You're a Morning Grinder — 74% of your focus time happens before noon."*
  - *"Your most productive month was October. Your weakest was February."*
  - *"You maintained a 7-day streak 4 times this year. Your record is 23 days."*
- This card is **shareable** — tap to copy a pre-formatted summary or generate a PNG.

**6. Year-Over-Year Comparison** *(if 2+ years of data exist)*
- Side-by-side stat table: This Year vs. Last Year.
- Fields: Total Focused, Avg Daily Focus, Longest Streak, Musk Mode Days, Top Distracting Site.

---

#### 🔄 Shared Behaviors Across All Views

- **Period navigation:** `‹` / `›` arrows to step backward/forward through periods.
- **Export button (top right):** Download current view's data as JSON or CSV.
- **Live mode on Daily View:** Data refreshes every 60 seconds without a full page reload.
- **Empty states:** No data for a period → illustrated empty state with "No sessions in this period" and a CTA to start tracking. Never show 0-bars or error states.
- **Partial periods:** Weekly/monthly/yearly views on partial data (e.g., today is April 5) show data available with clear labels ("April so far — 5 days").
- **Timezone changes:** Historical data preserved with original timestamps; display recomputes to current TZ.

---

#### 📦 Data Requirements for Yearly View

Yearly analytics require longer data retention than per-tab logs:

- `domainLogs` — retained indefinitely (domain + duration only; small footprint ~10KB/month)
- `sessionHistory` — retained for 365 days; older sessions summarized into `monthlyAggregates`
- `dailyTabLogs` — retained for 30 days (detailed); after 30 days, per-tab detail is dropped; domain totals are preserved in `domainLogs`
- `heatmapData` — retained indefinitely (1 entry per day, ~20 bytes each — trivial)
- `yearlyAggregates` (new key): pre-computed monthly rollups for the year view, computed lazily on first yearly view open and cached with a 1-hour TTL

```ts
// yearlyAggregates
Record<string, {            // keyed by YYYY
  months: Array<{
    month: number,          // 1–12
    totalFocusedMs: number,
    totalDistractedMs: number,
    totalIdleMs: number,
    sessionCount: number,
    streakHigh: number,
    muskModeDays: number,
    topDomains: Array<{ domain: string, totalMs: number, category: string }>
  }>
}>
```

---

### 5.6 Streak & Heatmap System

**Description:** Visual reinforcement of daily consistency through streaks and a GitHub-style contribution heatmap.

**Streak Rules:**

- A day "counts" if the user logs at least 30 minutes of focused time (configurable: 15–120 min).
- Streak increments at local midnight if the threshold was met.
- Streak breaks if threshold is not met on any day.
- "Streak freeze" (grace feature, Phase 2): one missed day per 7-day streak doesn't break it.

**Streak Display:**

- Current streak: large number with flame icon in popup header.
- Best streak: shown in analytics.
- Streak broken: empathetic message + "Restart" CTA. Streak counter shows 0 but yesterday's count shown as "Best: X days."

**Heatmap:**

- 52-week grid (GitHub-style), shown in Analytics dashboard.
- Each cell = one day. Color intensity based on focused hours:
  - 0 min → empty/grey
  - 1–60 min → light color
  - 1–2h → medium color
  - 2–4h → strong color
  - 4h+ → darkest/accent color
- Hover tooltip: "[Date] — Xh Ym focused"
- Clicking a cell navigates to that day's Daily View.

**Edge Cases:**

- User installs extension mid-week → heatmap shows all prior days of that week as grey; no retroactive data.
- User switches timezone (travel) → streak threshold evaluated against local midnight of current timezone.
- Streak counter visible when extension is closed? → Yes: badge on extension icon shows current streak number when active, otherwise the timer count.

---

### 5.7 Honor Titles (Gamification Layer)

**Description:** A dynamic identity system that assigns the user a rank based on focused hours worked per day. Updates in real-time.

**Rank Thresholds (daily focused time):**

| Rank | Threshold | Flavor Text |
|---|---|---|
| Naive | 0 – 29 min | "The day is still young." |
| Learner | 30 min – 1h 59m | "Getting into the habit." |
| Grinder | 2h – 3h 59m | "Putting in real work." |
| Beast | 4h – 5h 59m | "You're built different." |
| Elite | 6h – 7h 59m | "This is uncommon." |
| Musk Mode | 8h+ | "Are you even human?" |

**Display:**

- Shown prominently in popup header below name/greeting.
- Animated rank-up transition when threshold is crossed (subtle glow + text swap).
- Sound effect on rank-up (optional, user-configurable, default off).
- Rank shown in website block overlay.
- Rank shown in end-of-day summary notification.

**Reset:**

- Rank resets at local midnight to "Naive" regardless of yesterday's rank.
- This is intentional: every day is a fresh competition with yourself.

**Edge Cases:**

- User has a very long session that crosses midnight → session ends at midnight; new session starts day 2. Rank resets at midnight, not session end.
- Idle time during a counted session → idle time is subtracted. Rank reflects only active focused time.

---

### 5.8 Motivational Engine

**Description:** Context-aware motivational messages that feel personal and situational, not generic.

**Trigger Contexts:**

| Trigger | Example Message |
|---|---|
| Session start | "Let's lock in. Timer is running." |
| 25 min focused | "25 solid minutes. The zone is real." |
| 1 hour focused | "One hour down. Most people stopped 30 minutes ago." |
| First break taken | "Smart move. Break now, go harder after." |
| Long idle detected | "You drifted. It happens. Come back." |
| Returning after 2+ days away | "The streak broke. Now build a better one." |
| Reached Musk Mode | "8 hours focused. This is the top 0.1%." |
| Heavy distraction use | "3 websites took 2 hours from you today. Worth it?" |
| End of day, low focus | "Today wasn't great. Tomorrow is a clean slate." |
| Session with task linked | "Working on: [Task Name]. Let's get it done." |

**Rules:**

- Maximum 1 motivational message per 10 minutes in the popup.
- Notifications follow the configured notification interval (default 30 min).
- Messages are never repeated consecutively in the same session.
- Messages are stored in a categorized pool; engine selects based on context + randomness.
- No external API calls for messages — all content is bundled.

**Edge Cases:**

- User has been idle for 45 minutes → message is "idle"-category, not "milestone"-category.
- User in Chill mode → tone adjusts: softer, less intense language.
- User just broke a 14-day streak → use empathy-first message pool, not motivational-push pool.

---

### 5.9 Smart Notifications

**Description:** Push notifications via Chrome's Notifications API that increase engagement without causing annoyance.

**Notification Types:**

| Type | Trigger | Example |
|---|---|---|
| Encouragement | Every N minutes of active focus | "45 minutes strong. Keep the chain going." |
| Reminder | After idle > threshold | "Hey — you've been away 15 minutes. Session is paused." |
| Reality Check | Per-hour summary | "You've been online 2h. 35 min was focused. Flip the ratio?" |
| Milestone | Rank-up, streak increment, session PB | "New record! Longest session: 2h 12m." |
| Break Prompt | Pomodoro timer end | "Pomodoro done. Take 5 minutes. You earned it." |
| Streak Alert | Approaching midnight, threshold not met | "You're 22 min away from keeping your streak alive." |

**Configuration:**

- User sets notification interval: 15 / 30 / 60 / 90 minutes (default 30).
- User can disable specific notification types independently.
- "Do Not Disturb" hours: configurable window (e.g., no notifications after 10PM).
- Max 8 notifications per day to prevent fatigue (configurable ceiling).

**Edge Cases:**

- User dismisses a notification immediately → schedule next at normal interval; do not fire another within 5 minutes.
- Chrome not focused when notification fires → notification appears in OS notification center.
- User has OS notifications blocked → extension detects this and surfaces a one-time in-popup banner prompting them to enable notifications.
- Streak Alert fires → if user starts a session within 5 minutes of the alert, acknowledge it: "Streak saved. 🔥"

---

### 5.10 UI System

**Description:** Three UI surfaces with consistent design language, transitions, and theme support.

**Surfaces:**

**1. Popup (480×580px, standard Chrome popup):**
- Header: greeting + rank title + streak count
- Session timer (large, central)
- Today's focused time + distraction time
- Active task (if set)
- Focus mode selector
- Quick-add task field
- Navigation: Timer | Tasks | Analytics | Settings

**2. Mini Widget (floating, draggable):**
- 200×80px pill
- Shows: session timer + focus mode indicator + pause/resume button
- Lives over all browser pages when activated
- Draggable to any corner
- Click expands to full popup

**3. Expanded Dashboard (full browser tab):**
- Analytics views (Daily / Weekly / Monthly)
- Heatmap
- Task history
- Settings page

**Theme System:**

- Light / Dark / System (default: System)
- Accent color per focus mode (auto-applied)
- User override: solid color background or gradient options
- All colors defined as CSS custom properties

**Animations:**

- Timer digits: smooth number roll (not instant flip)
- Rank-up: subtle glow pulse on title text
- Tab transitions in popup: slide animation (< 200ms)
- Overlay appearance: fade in over 150ms
- Streak increment: brief confetti burst (< 30 particles, lightweight)

**Edge Cases:**

- Popup opened while mini widget is active → both coexist; widget reflects popup changes in real-time via shared state.
- Window width < 360px → popup degrades gracefully; no horizontal scroll.
- High-contrast OS mode → ensure all text meets WCAG AA contrast minimums.

---

### 5.11 Keyboard Shortcut System

**Shortcuts:**

| Action | Default Shortcut |
|---|---|
| Open/toggle popup | `Alt+Shift+F` |
| Start / Pause session | `Alt+Shift+S` |
| Toggle mini widget | `Alt+Shift+W` |
| Open analytics dashboard | `Alt+Shift+A` |

**Notes:**

- All shortcuts configurable via `chrome://extensions/shortcuts`.
- Shortcuts work on any Chrome page including new tab.
- Shortcuts do not work on `chrome://` system pages (Chrome API limitation — document this in UI).
- If shortcut conflicts with another extension, user is notified on first conflict detection.

---

### 5.12 Reality Awareness Feature

**Description:** Emotionally impactful time-use summaries that make the cost of distraction concrete.

**Formats:**

- In-popup summary bar (always visible, updates live):
  - "Focused: 2h 14m | Distracted: 1h 40m | Idle: 32m"
- Analytics panel callout (per-day):
  - "YouTube took 1h 22m from you. That's 1.7% of your entire week."
- Monthly projection card:
  - "At this pace: 24h focused this month. That's 3 full workdays."
- Weekly trend:
  - "This week: 11h focused vs. last week: 14h. Down 21%."

**Rules:**

- Never display negative language without a path forward (always pair with a CTA or positive framing).
- Do not display distracting time in a shaming tone — keep it matter-of-fact + forward-looking.
- Monthly projections only appear after 7+ days of data.

---

### 5.14 Per-Tab Time Breakdown (Tab Time Lens)

**Description:** A granular, always-accessible view of exactly how much time was spent on every individual tab — not just today, but across any time period: **day, week, month, or year**. This is one of the most psychologically impactful features — because users can see, in precise minutes, where every hour went. Not just domains. Actual tabs, with titles. And not just today — patterns across time reveal the true shape of attention habits.

**Why This Matters:**

Generic domain-level tracking tells you "YouTube: 1h 20m." Tab-level tracking tells you:

- `YouTube — Lo-Fi Hip Hop Radio` → 14m *(background music — acceptable)*
- `YouTube — Minecraft Speedrun World Record` → 1h 6m *(this is the problem)*

The difference between a domain and a tab title is the difference between vague guilt and specific accountability. And showing this pattern across a week, month, or year transforms isolated incidents into visible behavior patterns.

---

**What Is Tracked Per Tab:**

```ts
{
  tabId: number,
  title: string,              // document.title at time of last focus
  url: string,                // full URL (stored, not displayed in full)
  domain: string,             // extracted domain
  favicon: string,            // favicon URL for display
  totalActiveMs: number,      // cumulative active time this tab was focused
  lastFocusedTs: number,      // timestamp of last time this tab became active
  sessionId: string,
  category: "productive" | "distracting" | "neutral" | "browser",
  visits: number              // how many times the user switched to this tab
}
```

---

**Where It Appears:**

**1. Popup — "Today's Tabs" Quick View (tab in popup nav):**

- Scrollable list of all tabs opened today, sorted by time spent (descending).
- Each row shows:
  - Favicon + tab title (truncated to 48 chars)
  - Time spent (e.g., `1h 06m`)
  - Color-coded bar (green = productive, red = distracting, grey = neutral)
  - Visit count badge (e.g., `×7` — how many times they returned to this tab)
- Tabs are grouped by domain with a collapsible chevron.
- Shows current session by default; toggle to "Today" to see all sessions.

---

**2. Analytics Dashboard — Tab Breakdown Panel (with Period Switcher):**

This is the main per-tab analytics surface. It mirrors the period switcher from the Analytics Dashboard (5.5) — users can view tab-level data for **Day / Week / Month / Year**.

---

**🕐 Tab Breakdown — Daily View**

- Full per-tab table with sortable columns: **Title | Domain | Time | Visits | Category | Focus Mode**.
- Filter by: category, focus mode active during visit, session.
- Search by tab title or domain.
- Visual: horizontal bar chart per tab — proportional to total browser time that day.
- **"Today's Top Offender" callout:**
  > *"⚠️ `YouTube — Minecraft Speedrun` took 22% of your day."*
- Live pulsing indicator on the currently active tab.
- All other tabs show static totals from storage (updated every 60 seconds).

---

**📅 Tab Breakdown — Weekly View**

- Shows the top tabs across the last 7 days.
- **Aggregation:** Tabs from the same domain with similar titles (e.g., same YouTube video) are deduplicated by title match. Different videos are tracked separately.
- Columns: **Title | Domain | Total Time (7d) | Days Appeared | Avg Daily Time | Category**.
- **"Most Revisited Tab" badge:** Tab opened on the most days this week.
- **"Time Sink of the Week" callout:**
  > *"⚠️ You returned to Twitter 34 times this week — 4.9 times per day on average."*
- Visual: Mini sparkline per tab showing daily time distribution across the 7 days (M-T-W-T-F-S-S), so users can see if their distraction is concentrated on certain days.

---

**🗓️ Tab Breakdown — Monthly View**

- Top 20 tabs by total time across the month.
- Columns: **Title | Domain | Total Time (month) | Days Active | Peak Day | Category**.
- **"Monthly Tab Leaderboard"** — styled like a ranked podium:
  - 🥇 #1 tab (most time this month) — large highlighted card
  - 🥈 #2 and 🥉 #3 — medium cards
  - #4–20 — compact list rows
- Visual: Heatmap bar per tab — each of the month's days represented as a tiny colored cell, showing which days the tab was visited (intensity = time spent).
- **Category Breakdown Bar** for the top domain: "YouTube this month — 4h background music, 6h content consumption."
- Callout: *"You spent 10h 22m on YouTube this month. That's 3.4% of your waking hours."*

---

**📊 Tab Breakdown — Yearly View** *(NEW)*

- Top 30 tabs by total time across the year.
- **Note:** Detailed tab titles are only retained for 30 days. Beyond that, tab data is rolled up to domain-level. The yearly view shows:
  - **Full title detail** for the last 30 days.
  - **Domain-level rollup** (no tab titles, but domain + category) for older periods.
  - A banner explains this: *"Tab titles older than 30 days are summarized by domain to protect storage limits."*
- Columns: **Domain (or Tab Title if available) | Total Time (year) | Months Active | Peak Month | Category**.
- **"Year's Biggest Time Investments" — Top 3 Productive Tabs:** A highlight card for the top 3 productive domains of the year (e.g., `docs.google.com`, `github.com`, `notion.so`).
- **"Year's Biggest Time Costs" — Top 3 Distracting Domains:** A separate highlight card.
  > *"⚠️ Reddit: 31h 14m this year across 278 visits. That's the equivalent of 4 full workdays."*
- Visual: Monthly bar chart per domain — 12 mini bars showing how usage evolved across the year. Reveals patterns like "YouTube spikes every weekend."

---

**3. Block Overlay:**

- When blocking a site, the overlay shows: *"You've spent 1h 06m on this tab today."*
- During weekly/monthly view mode (if user has opened Dashboard recently): also shows *"This week: 4h 22m on YouTube."*
- This is the most direct version of per-tab accountability — shown at the exact moment of temptation.

---

**4. Session End Summary (end-of-session modal/notification):**

- Top 3 tabs by time during the session, with emoji category label:
  - 🟢 `docs.google.com — Project Proposal` → 42m
  - 🔴 `YouTube — Minecraft Speedrun` → 31m
  - 🟡 `Twitter — Home` → 14m

---

**Tab Title Capture Rules:**

- Tab title is captured on every `chrome.tabs.onActivated` and `chrome.tabs.onUpdated` event.
- If title is empty or generic (e.g., "New Tab", "Loading…") → display domain name instead.
- Titles are stored as-is; no PII scrubbing is applied in Phase 1 (all data is local).
- If title contains sensitive patterns (e.g., matches `password`, `banking`, `account`) → display domain only, mask title. Configurable.

---

**Visit Count Logic:**

- Increments each time a tab receives focus (not on page reload).
- A tab revisited 10+ times with short durations is flagged with a **"Tab Hopper"** indicator — signals distraction behavior.
- In the weekly view: a site with 30+ visits/week gets flagged with a **"Compulsive Revisit"** badge.

---

**Real-Time Live View:**

- In the popup "Tabs" view, the currently active tab has a live pulsing indicator and a real-time updating timer.
- All other tabs show static totals from storage (updated every 60 seconds via `tick` alarm).

---

**Edge Cases:**

- Tab is closed before its time is fully written → background worker writes pending time on `chrome.tabs.onRemoved`.
- Tab title changes mid-visit (e.g., YouTube changes title to video name after load) → update title on `chrome.tabs.onUpdated` with `changeInfo.title`; keep the latest title as canonical.
- Multiple tabs of same domain → each tracked independently by `tabId`. Domain-level view aggregates them; tab-level view shows each separately.
- Pinned tabs (Gmail, calendar) → tracked normally; shown with 📌 indicator in tab list.
- Tab opened but never focused (background open) → not tracked. Time tracking only begins on actual focus.
- User has 80+ tabs open → tab list is virtualized (windowed rendering); no performance degradation.
- Incognito tabs → not tracked by default (Chrome restricts extension access to incognito unless explicitly granted). Show a banner: *"Incognito tabs are not tracked."*
- Tab with `chrome://` or `chrome-extension://` URL → tracked under "Browser" category; title shown as "Browser Page."
- Weekly/monthly/yearly views with no data for some periods → show graceful empty cells, not errors.

---

**Data Storage:**

Tab-level data is stored per-session in `sessionTabLogs` and aggregated into `dailyTabLogs` at midnight or session end:

```ts
// sessionTabLogs (live, current session)
Record<string, TabLog>   // keyed by tabId (as string)

// dailyTabLogs (keyed by YYYY-MM-DD)
Record<string, TabLog[]> // array of all tab logs for that day
```

Retention policy:
- `dailyTabLogs` (full tab titles + per-tab detail): **30 days**
- After 30 days: tab detail is dropped; domain totals roll up into `domainLogs` (already indefinite)
- Yearly tab view uses `domainLogs` for periods > 30 days ago

Estimated storage: ~50KB per week of typical use.

---

**Psychological Design Note:**

The tab title is the receipt. Generic domain tracking lets users rationalize. "I was on YouTube for an hour" can mean background music. But showing `YouTube — Minecraft Speedrun World Record → 1h 06m` makes the choice undeniable. And seeing this pattern persist across a week, a month, or a year transforms a single incident into a behavioral truth. This feature is the single most honest mirror in the entire product — which makes it the most powerful tool for lasting behavior change.

---

## 6. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Chrome Extension                         │
│                                                                 │
│  ┌─────────────────────┐     ┌─────────────────────────────┐   │
│  │   Background         │     │   Content Scripts           │   │
│  │   Service Worker     │     │   (injected per-tab)        │   │
│  │                      │     │                             │   │
│  │  - Tab event mgmt    │◄───►│  - Block overlay            │   │
│  │  - Idle detection    │     │  - Mini widget              │   │
│  │  - Timer management  │     │  - Idle activity listeners  │   │
│  │  - Notification mgr  │     │  - Domain extraction        │   │
│  │  - Streak evaluation │     └─────────────────────────────┘   │
│  │  - Alarm scheduling  │                                       │
│  └──────────┬───────────┘                                       │
│             │ chrome.storage.local (read/write)                 │
│  ┌──────────▼───────────────────────────────────────────────┐  │
│  │                  chrome.storage.local                     │  │
│  │  (sessions, settings, streaks, tasks, modes, heatmap)    │  │
│  └──────────┬───────────────────────────────────────────────┘  │
│             │                                                    │
│  ┌──────────▼───────────┐     ┌─────────────────────────────┐  │
│  │   Popup (React)       │     │  Dashboard Tab (React)      │  │
│  │   480×580px           │     │  Full analytics page        │  │
│  │   Zustand store       │◄───►│  Zustand store (shared)    │  │
│  │   Reads/writes        │     │  Chart rendering            │  │
│  │   storage via msgs    │     │  Heatmap component          │  │
│  └──────────────────────┘     └─────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

**Communication Flow:**

- Content scripts ↔ Background: `chrome.runtime.sendMessage` / `chrome.runtime.onMessage`
- Popup ↔ Background: `chrome.runtime.sendMessage` for actions; `chrome.storage.onChanged` for live updates
- Alarms: `chrome.alarms` for periodic checks (idle, streak eval, notification intervals)
- State persistence: all state written to `chrome.storage.local`; Zustand store is hydrated from storage on mount and is authoritative in-memory

**Manifest V3 Constraints:**

- Service worker is stateless between invocations; all state lives in `chrome.storage`
- No long-running background connections; use alarms for periodic work
- `host_permissions` required for content script injection

---

## 7. Data Model

All data stored in `chrome.storage.local`. Keys are namespaced.

### `settings`

```ts
{
  userName: string | null,
  defaultFocusModeId: string,
  idleThresholdMs: number,           // default: 180000 (3 min)
  notificationIntervalMs: number,     // default: 1800000 (30 min)
  streakThresholdMs: number,          // default: 1800000 (30 min)
  dndStartHour: number | null,        // 0–23
  dndEndHour: number | null,
  theme: "light" | "dark" | "system",
  soundEnabled: boolean,
  maxDailyNotifications: number,      // default: 8
  version: string
}
```

### `focusModes`

```ts
Record<string, {
  id: string,
  name: string,
  isBuiltIn: boolean,
  timerType: "stopwatch" | "countdown",
  timerDurationMs: number | null,
  breakDurationMs: number | null,
  autoBreak: boolean,
  restrictedDomains: string[],
  notificationIntervalMs: number,
  accentColor: string,
  backgroundStyle: string
}>
```

### `currentSession`

```ts
{
  id: string,
  startTs: number,
  focusModeId: string,
  linkedTaskId: string | null,
  activeTabDomain: string | null,
  activeTabStartTs: number | null,
  isPaused: boolean,
  pausedAt: number | null,
  totalPausedMs: number,
  pomodoroCount: number,
  isBreak: boolean
} | null
```

### `domainLogs` (keyed by `YYYY-MM-DD`)

```ts
Record<string, Array<{
  domain: string,
  duration: number,         // ms
  sessionId: string,
  focusModeId: string | null,
  category: "productive" | "distracting" | "neutral" | "browser"
}>>
```

### `sessionHistory`

```ts
Array<{
  id: string,
  startTs: number,
  endTs: number,
  focusModeId: string,
  linkedTaskId: string | null,
  totalActiveMs: number,
  totalIdleMs: number,
  overrideCount: number,
  pomodoroCount: number
}>
```

Maximum: last 90 days of sessions. Older sessions are summarized into `monthlyAggregates`.

### `tasks`

```ts
Array<{
  id: string,
  text: string,
  createdAt: number,
  completedAt: number | null,
  linkedSessionIds: string[],
  isArchived: boolean
}>
```

### `streakData`

```ts
{
  currentStreak: number,
  bestStreak: number,
  lastActiveDate: string,     // YYYY-MM-DD local
  freezesUsed: number,
  history: Record<string, boolean>  // YYYY-MM-DD → met threshold
}
```

### `heatmapData`

```ts
Record<string, number>  // YYYY-MM-DD → focused minutes
```

### `yearlyAggregates` (keyed by `YYYY`)

Pre-computed monthly rollups for the Yearly View. Lazily computed on first yearly dashboard open; cached with a 1-hour TTL.

```ts
Record<string, {
  months: Array<{
    month: number,            // 1–12
    totalFocusedMs: number,
    totalDistractedMs: number,
    totalIdleMs: number,
    sessionCount: number,
    streakHigh: number,
    muskModeDays: number,     // days with 8h+ focused time
    topDomains: Array<{
      domain: string,
      totalMs: number,
      category: "productive" | "distracting" | "neutral" | "browser"
    }>
  }>
}>
```

### `notifications`

```ts
{
  sentTodayCount: number,
  lastSentTs: number,
  suppressedTypes: string[]
}
```

### `sessionTabLogs` (live — current session only)

```ts
Record<string, {           // keyed by tabId (string)
  tabId: number,
  title: string,
  url: string,
  domain: string,
  favicon: string,
  totalActiveMs: number,
  lastFocusedTs: number,
  sessionId: string,
  category: "productive" | "distracting" | "neutral" | "browser",
  visits: number
}>
```

Cleared on session end and merged into `dailyTabLogs`.

### `dailyTabLogs` (keyed by `YYYY-MM-DD`)

```ts
Record<string, Array<{
  tabId: number,
  title: string,
  domain: string,
  favicon: string,
  totalActiveMs: number,
  sessionId: string,
  category: "productive" | "distracting" | "neutral" | "browser",
  visits: number
}>>
```

Retained for 30 days. Older entries are purged on the next midnight `streak-check` alarm.

### Storage Budget Estimate

| Key | Estimated Size |
|---|---|
| settings | < 1KB |
| focusModes | < 5KB |
| currentSession | < 1KB |
| domainLogs (indefinite, domain totals only) | ~250KB |
| sessionHistory (365 days) | ~100KB |
| sessionTabLogs (live) | ~5KB |
| dailyTabLogs (30 days, full detail) | ~200KB |
| yearlyAggregates (lazy cache) | ~20KB |
| tasks | ~10KB |
| streakData + heatmapData | ~10KB |
| **Total** | **< 600KB** |

`chrome.storage.local` limit is 10MB. Well within bounds.

---

## 8. Chrome API Usage Plan

### `chrome.tabs`

| Use | Listener / Method |
|---|---|
| Detect active tab change | `chrome.tabs.onActivated` |
| Get URL + title of active tab | `chrome.tabs.get(tabId)` |
| Detect tab URL change | `chrome.tabs.onUpdated` (filter: `url`) |
| Capture tab title change | `chrome.tabs.onUpdated` (filter: `title`) |
| Flush tab log on close | `chrome.tabs.onRemoved` |

### `chrome.windows`

| Use | Listener / Method |
|---|---|
| Detect window focus change | `chrome.windows.onFocusChanged` |
| Handle `WINDOW_ID_NONE` (all windows blurred) | Stop all timers |

### `chrome.idle`

| Use | Method |
|---|---|
| Poll idle state | `chrome.idle.queryState(thresholdSeconds, callback)` |
| Respond to idle transitions | `chrome.idle.onStateChanged` |

Idle threshold set to match user setting (default 180s).

### `chrome.alarms`

| Alarm Name | Interval | Purpose |
|---|---|---|
| `tick` | 60 seconds | Write current session duration to storage |
| `notification-check` | User-configured interval | Evaluate and fire scheduled notifications |
| `streak-check` | Every 60 minutes | Check if local date has changed; evaluate streak |
| `idle-check` | 30 seconds | Supplement `chrome.idle.onStateChanged` for reliability |

**Note:** MV3 alarms have minimum 1-minute interval. `tick` is the primary persistence clock; in-memory timer is authoritative during a session.

### `chrome.notifications`

| Use | Method |
|---|---|
| Fire notification | `chrome.notifications.create(id, options)` |
| Clear old notification | `chrome.notifications.clear(id)` |
| Handle click | `chrome.notifications.onClicked` → open popup |

Notification options: `type: "basic"`, icon required (128×128px).

### `chrome.storage`

- All state: `chrome.storage.local`
- Settings sync (Phase 3): `chrome.storage.sync` for cross-device settings (< 100KB quota)

### `chrome.scripting`

| Use | Method |
|---|---|
| Inject content script | `chrome.scripting.executeScript` |
| Remove content script | Not needed — scripts check state on each nav event |

Declare content script in `manifest.json` with `"run_at": "document_idle"` and `"all_frames": false`.

### `chrome.action`

| Use | Method |
|---|---|
| Update badge text (streak) | `chrome.action.setBadgeText` |
| Update badge color | `chrome.action.setBadgeBackgroundColor` |
| Open popup programmatically | Not possible in MV3 — badge click opens popup natively |

### Permissions Required

```json
{
  "permissions": [
    "tabs",
    "storage",
    "notifications",
    "idle",
    "alarms",
    "scripting",
    "activeTab"
  ],
  "host_permissions": ["<all_urls>"],
  "optional_permissions": ["bookmarks"]
}
```

---

## 9. UX/UI Guidelines

### Design Principles

- **One-glance readability:** User must extract the most important info (session time, rank, today's total) within 1 second of opening popup.
- **Zero tutorial required:** Features must be discoverable by exploring the UI, not reading docs.
- **Emotional first, analytical second:** Show how you feel about the data before showing the data.
- **Motion with purpose:** Every animation must communicate state change, not just decorate.
- **Density without clutter:** Fit maximum useful info without visual noise.

### Typography

- Primary font: `Inter` (variable weight, loaded locally)
- Timer display: Monospace (`JetBrains Mono` or system monospace) to prevent layout shift during number changes
- Minimum readable font size: 12px
- Timer size in popup: 48px; mini widget: 28px

### Color System

```
Background (dark):     #0F1117
Surface:               #1A1D27
Surface elevated:      #22263A
Text primary:          #F1F3F9
Text secondary:        #8B90A7
Accent (default):      #6C63FF  (overridden per mode)
Success:               #34D399
Warning:               #FBBF24
Danger:                #F87171
Streak/Fire:           #FF6B35
```

Modes override `--color-accent` CSS variable. All accent-driven colors derive from this single variable.

### Component Specifications

**Timer Display:**
- Format: `HH:MM:SS` for sessions > 1 hour; `MM:SS` otherwise
- Color changes: green → yellow → orange as distracted time increases relative to focused time
- Paused state: timer digits dim to 50% opacity + "PAUSED" label

**Focus Mode Switcher:**
- Horizontal pill tabs in popup
- Active mode has accent background
- Switching: animated slide transition

**Block Overlay:**
- Full-viewport fixed div
- Background: dark semi-transparent (rgba(0,0,0,0.92)) + blur(4px) on content
- Content centered vertically and horizontally
- Timer visible at top-right corner (always)
- All interactive elements keyboard-accessible

**Mini Widget:**
- Rounded pill: 200×72px
- Draggable via mousedown + mousemove on header area
- Position persisted to `localStorage` per-session (not `chrome.storage` — performance)
- Collapsed by default; expands on hover to show task name

### Accessibility

- All interactive elements: minimum 44×44px touch target
- Focus rings on all keyboard-interactive elements
- `aria-live` region on timer for screen reader announcements
- Color is never the sole means of conveying information (pair with icon or text)
- High-contrast mode: respect `prefers-contrast: more`

---

## 10. Psychological Design Strategy

### Core Psychological Mechanisms

**1. Loss Aversion (Kahneman & Tversky)**

Streak loss hurts more than gain feels good. Design explicitly exploits this:

- Streak counter is always visible, even when the extension popup is unopened (badge).
- Streak alert fires 1 hour before midnight if threshold not yet met: "Your 7-day streak ends in 58 minutes."
- Breaking a streak shows a visible gap in the heatmap that never goes away — permanent record of the miss.

**2. Identity Reinforcement**

People act consistently with who they believe they are. Honor titles make identity explicit:

- Language is identity-first: "You are a Grinder" not "You worked 3 hours."
- Rank rests daily so the climb is always fresh — users wake up as "Naive" and work to reclaim their peak.
- The system asks: "What rank will you hit today?" The answer requires effort.

**3. Progress Visibility (Zeigarnik Effect)**

Incomplete tasks and partial progress create cognitive tension that motivates completion:

- The session timer is always counting — it's never done until you stop.
- Heatmap shows partially filled weeks; the empty cells of the current week are visible always.
- "Focused: 3h 42m / Goal: 4h" progress bar creates an almost-there pull.

**4. Real-Time Feedback**

Delay kills motivation. Deadline provides instant, continuous feedback:

- Every minute of focus is visible immediately in the timer.
- Rank changes happen live — crossing the Grinder threshold at 2h is announced immediately.
- No waiting until end of day for stats.

**5. Social Proof (Internal)**

Users compare against their own past, not others (avoids demotivation from social comparison):

- "Your best session ever: 2h 14m" framing creates a personal benchmark.
- "Last week you hit Grinder on 4 days. This week: 2 so far."

**6. Variable Reward (Slot Machine Principle)**

Motivational messages are varied and not 100% predictable — users don't know exactly what they'll get, which maintains engagement:

- Message pools rotate; same message won't repeat within 48 hours.
- Milestone messages are richer and rarer (only fire at meaningful thresholds).

**7. Reduced Friction at Point of Action**

Every friction point between intention and action must be minimized:

- Timer starts in one click from popup (no mode selection required to begin — default mode auto-applies).
- Block overlay "Back to Work" button is large and primary; override is small and secondary.
- Keyboard shortcut (`Alt+Shift+S`) means starting a session never requires opening the popup.

### Engagement Loop Design

```
Day Starts → Open browser → Badge shows streak count (commitment trigger)
↓
Start session (1 click) → Timer visible → Real-time rank tracking begins
↓
Hit milestones → Rank-ups → Notifications → Motivational messages
↓
Day ends → End-of-day summary → Streak updates → Heatmap cell fills
↓
Next morning → Streak visible → Loss aversion pulls user back
```

### Avoiding Dark Patterns

- Notifications have a daily cap and a DND window — we never spam.
- Block overrides are always available — restriction is persuasive, not controlling.
- Reality awareness messages are honest but never demeaning.
- Gamification serves behavior change, not time-on-extension.

---

## 11. Development Phases

### Phase 1 — MVP (Weeks 1–6)

**Goal:** Functional, shippable extension with core tracking and focus mode capabilities.

**Features Included:**

- Time tracking engine (active tab, window focus, idle detection)
- **Per-tab time tracking: capture tab title, domain, favicon, and active time per tabId into `sessionTabLogs`**
- Default Pomodoro and Deep Work modes (no custom modes yet)
- Basic website blocking with overlay (no override timer yet)
- **Block overlay shows "You've spent Xm on this tab today" using live tab log data**
- Popup UI: timer, today's total, focus mode switcher
- **Popup "Tabs" view: simple list of top 5 tabs by time today (title + time spent)**
- Minimal to-do list (add/complete/delete)
- Streak counter (number only, no heatmap)
- 3 honor titles: Naive, Grinder, Beast
- Static motivational messages (no context engine)
- Basic notifications (session reminders only)
- Dark mode only
- Keyboard shortcut to open popup

**Technical Scope:**

- `manifest.json` (MV3) with all required permissions
- Background service worker: tab/window/title listeners, alarm tick, storage writes
- `sessionTabLogs` written on every `onActivated`, `onUpdated` (title), and `onRemoved` event
- Content script: block overlay (static, no override); reads `sessionTabLogs` to show per-tab time
- Popup: React + TailwindCSS + Zustand, hydrated from `chrome.storage`
- `chrome.storage.local` schema: sessions, settings, tasks, streak, sessionTabLogs, dailyTabLogs
- Build system: Vite + crx plugin for extension packaging

**Deliverables:**

- Extension installable via `chrome://extensions` in dev mode
- Tracking works correctly across tab switches and window blur
- Blocking works on a configured domain during an active session
- Timer visible and accurate in popup
- Streak increments correctly on 30-minute threshold
- All three honor titles display correctly

**Exit Criteria:** A user can install the extension, start a session, be blocked from a distracting site, and view their streak and today's time — all without reading any documentation.

---

### Phase 2 — Core Feature Completion (Weeks 7–12)

**Goal:** Complete all core features, add gamification depth, and polish the UX.

**Features Added:**

- All 6 honor titles with animated rank-up transitions
- Context-aware motivational engine (trigger-based message pools)
- Full notification system (all types, configurable intervals, DND hours)
- Website block overlay with override timer (5-minute grace, 2-step confirmation)
- Override event logging
- Analytics dashboard (Daily view, domain breakdown)
- GitHub-style heatmap (52-week grid)
- Mini floating widget
- Custom focus modes (user-defined timer, restrictions, accent color)
- Light/Dark/System theme toggle
- Task linking to sessions
- Reality Awareness panel in popup and analytics

**Technical Scope:**

- Analytics component built as a separate tab (`dashboard.html`), opened via `chrome.tabs.create`
- Heatmap: pure CSS grid component, data from `heatmapData` storage key
- Motivational engine: JSON message pools with context tags, evaluated in background worker
- Override timer: content script maintains a `setInterval` for the 5-minute countdown; communicates to background via messaging
- Custom modes: stored in `focusModes` storage key; mode editor UI in Settings tab of popup

**Deliverables:**

- Full popup UI with all 4 tabs functional
- Analytics dashboard renders correctly for 1-day and 7-day data
- Heatmap renders and tooltips work
- Override flow works end-to-end
- All 6 rank titles display and animate correctly
- Theme switching works without flicker

**Exit Criteria:** All features from the Core Features specification are implemented and functional. A user can use the extension daily for a week and find value in it without hitting any dead ends.

---

### Phase 3 — Behavioral Depth & Polish (Weeks 13–18)

**Goal:** Deepen the psychological engagement layer, add weekly/monthly analytics, and prepare for public distribution.

**Features Added:**

- Weekly, monthly, and yearly analytics views
- Monthly projection card (requires 7+ days of data)
- Streak freeze mechanic (1 per 7-day streak)
- Reality Awareness panel: weekly trend comparison
- Sound effects (opt-in): rank-up chime, session start click, break bell
- Streak alert notification (fires 1 hour before midnight if threshold not met)
- Keyboard shortcuts for session control (start/pause via shortcut)
- `chrome.storage.sync` for settings sync across devices
- Badge text: shows current streak count when no session active; shows session timer during active session
- Confetti animation on streak milestone (7-day, 30-day)
- Export data as JSON (for power users)

**Technical Scope:**

- Monthly analytics: aggregate from `domainLogs` keyed by month; lazy-computed on first access
- Yearly analytics: aggregate from `domainLogs` keyed by year into `yearlyAggregates`; lazy-computed and cached for 1 hour; older tab detail (> 30 days) uses domain-level rollup only
- Streak alert: evaluated in `streak-check` alarm; fires only if today's focused time < threshold AND local time > 23:00
- Sound effects: loaded as data URIs in content script to avoid CORS; triggered via Web Audio API
- Data export: serializes `chrome.storage.local` to JSON blob, triggers download via `URL.createObjectURL`
- `chrome.storage.sync`: settings only (< 8KB); session data stays local

**Deliverables:**

- All four analytics time views (day/week/month/year) functional with real data
- Streak alerts fire correctly in timezone-edge tests
- Settings sync verified across two Chrome profiles
- Extension submitted to Chrome Web Store (pending review)

**Exit Criteria:** Extension is publicly listed on Chrome Web Store. No crash bugs in a 30-day dogfooding period.

---

### Phase 4 — Scale & Ecosystem (Weeks 19–26)

**Goal:** Make Deadline a complete productivity platform with social features, deeper customization, and integration potential.

**Features Added:**

- Shareable heatmap: generate a PNG/SVG of the user's heatmap to share on social media
- Weekly email summary (optional, requires no backend — generated as HTML file download)
- AI-generated weekly insight (via local LLM API call, optional)
- Goal setting: set daily focused-time goal; progress bar visible in popup
- Focus categories: tag domains as "Productive", "Learning", "Creative", "Distraction" — analytics break down by category
- Team/shared heatmap (requires simple backend — deferred to Phase 4B)
- Whitelist mode: allow-only specified sites during focus (opposite of blocklist)
- New Tabs integration: replace new tab with Deadline summary widget
- Pomodoro history: visual timeline of pomodoros in a day
- Advanced idle settings: configurable per-mode idle threshold

**Technical Scope:**

- Shareable heatmap: render heatmap in an offscreen `<canvas>`, export as PNG via `canvas.toDataURL()`
- Goal setting: stored in `settings`; evaluated in real-time in background worker
- Domain categories: user-tagged, stored in `settings.domainCategories` map
- New Tab override: register `chrome_url_overrides.newtab` in manifest; requires user opt-in prompt on first new tab open
- Whitelist mode: invert block logic in content script — block all except explicitly allowed domains

**Deliverables:**

- Shareable heatmap image export working
- Goal progress visible in popup
- New Tab replacement functional (opt-in)
- 10,000 active users milestone (stretch goal)

---

## 12. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Service worker killed mid-session (MV3 limitation) | High | Medium | Persist session to storage every 60 seconds via `tick` alarm; reconstruct on next SW activation |
| Chrome idle API inconsistencies (false positives) | Medium | Low | Implement secondary idle check in content script via `mousemove`/`keydown` listeners with debounce |
| Content script injection fails on some pages | Medium | Medium | Catch all injection errors; log gracefully; do not crash SW |
| `chrome.storage` write-storm from rapid tab switching | Medium | Low | Debounce storage writes; write only on `tick` alarm or session state change events |
| Streak calculation error on timezone change | Medium | High | All streaks calculated against local midnight using `Intl.DateTimeFormat`; validate in unit tests across UTC±12 |
| Extension review rejection (host_permissions policy) | Low | High | Provide clear user benefit statement in store listing; all host access is for content script injection only (blocking) |
| User data loss on storage corruption | Low | High | Implement daily `chrome.storage.local` backup key; can restore last 24h state |
| Performance degradation from heavy analytics computation | Low | Medium | Lazy-compute analytics on dashboard open; cache results for 5 minutes; use Web Worker for heavy aggregation |
| Users bypassing blocks too easily | High | Low | Two-step override with friction; log and surface overrides in analytics; cannot fully prevent but can make visible |
| Motivational messages becoming stale/annoying | Medium | Medium | Large message pool (50+ per category), 48-hour repeat prevention, user ability to disable message types |

---

## 13. Future Expansion Ideas

**Integration Layer:**
- Notion integration: push completed work sessions as Notion database entries
- Google Calendar: import calendar events as scheduled focus blocks; auto-start session at event start
- Toggl/Clockify sync: push session data for billing/reporting

**AI Features:**
- Smart scheduling: analyze past peak-productivity hours and suggest optimal focus windows
- Distraction pattern detection: identify which distracting sites correlate with specific triggers (time of day, day of week)
- Personalized message generation: use on-device small model to generate unique motivational messages

**Social / Community:**
- Team accountability: share heatmaps with a group; see combined team focus hours
- Public profiles: opt-in profile page with heatmap and stats (requires backend)
- Leaderboards: weekly focus hours among opted-in users

**Platform Expansion:**
- Firefox port (Manifest V3 compatibility is ~80% aligned)
- Safari extension (requires native wrapper)
- Mobile companion app: view stats and manage settings from iOS/Android

**Advanced Behavioral Features:**
- "Cost per hour" calculator: user inputs hourly rate; show "You wasted $240 today" framing
- Habit stacking: attach Deadline sessions to physical habit cues (morning coffee alert)
- Mood logging: quick emoji check-in after each session; correlate mood with productivity

**Monetization (if applicable):**
- Deadline Free: core tracking, Pomodoro, 1 custom mode, 30-day history
- Deadline Pro: unlimited custom modes, advanced analytics, cloud sync, data export, heatmap sharing
- Deadline Teams: shared dashboards, team accountability, admin controls

---

*Document End — Deadline PRD v1.0.0*
