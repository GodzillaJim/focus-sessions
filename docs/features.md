# Features

Everything Focus Sessions does. The [README](../README.md) has the short version.

## Focus runs

- Choose a total length (quick presets, configurable) and start; the run is split into focus and break
  segments using your focus/break durations. Blocks run back to back, or wait for you to start each
  one (_Pause between blocks_)
- Pause, resume, skip to the next segment, or stop; the timer shows when the current segment and the whole
  run will end
- Synthesized notification sounds with in-settings preview, optional tick during the last 10 seconds,
  and Windows system notifications

## On the Windows taskbar

- Control a session without opening the window. The tray menu, the buttons under the taskbar thumbnail
  and the notifications offer the same choices as the app's own buttons: pause, resume, skip, stop
- The taskbar button fills with the current segment's progress, turning yellow while paused
- The jump list (right-click the taskbar button) has _Start focus_ and _Start a break_
- Notification buttons: _Skip the break_, _Start break_ or _Start focus_ when a block waits for you,
  and _5 more minutes_ of focus or rest
- Notifications show what the climber is doing: walking up for focus, resting at camp for a break or
  while a block waits for you, and at the summit when the session is done

## Crash recovery

- The active run is snapshotted every 5 seconds; if the app or PC goes down mid-session, the next launch
  offers to **Resume** the remaining segments or **Dismiss** the run, which is kept in history as interrupted

## History and insights

- A plain-language summary of today, a 12-week focus heatmap (arrow keys move between days), a
  timeline of any day, and your 30-day rhythm
- Streaks, average day start/end times and focus totals, computed from your local history
- Sessions, plans, daily history and timer runs are kept for 90 days

## More tools

- Countdown timer and stopwatch, which keep a history: each says when it last ended, so a timer that
  finished while you were away (or the computer slept) still tells you when, and lists earlier runs
- Challenges: multi-day goals tracked on a calendar
- Export and import all data, back up on demand, and restore any backup (Settings → Data)
- _Report a problem_ (settings or sidebar) opens a pre-filled GitHub issue and shows the log file to attach

## Updates

- The installed app checks GitHub Releases a little after launch and every few hours, downloads a new
  version in the background and installs it when you quit. Between sessions it offers to restart now.
  Settings → Data shows the version and has _Check for updates_. The portable `.exe` doesn't update
  itself

## Look and feel

- Three layouts: _Zen_ (just the timer), _Dashboard_ (tool rail, timer and today), _Command Center_
  (timer beside the session plan and today's sessions)
- The session is drawn as a mountain climb behind the timer: focus climbs, breaks are camps,
  and the light turns to sunset on the way to the summit. Longer sessions are bigger mountains.
  Settings → Appearance turns it off
- One calm style in light and dark: warm neutrals, a terracotta accent for focus and sage for
  breaks. It follows the Windows theme unless you pick one
- The app's background runs to the top of the window, with Windows' own minimise, maximise and close
  buttons drawn in its colours, so the title bar is light or dark with the rest of the app
- Lives in the system tray. Closing the window keeps it running there, or quits if you prefer
- Global shortcuts, from any app: **Ctrl+Shift+Alt+T** brings the window to the front,
  **Ctrl+Shift+Alt+S** starts (or resumes) a focus session
- In-app shortcuts: **Space** starts, pauses and resumes the focus timer, **Ctrl+1–4** switch tool,
  **Ctrl+S** settings, **Ctrl+H** history, **Esc** closes dialogs, and **?** lists them all
- Switching tools or layouts never interrupts a running session, countdown or stopwatch
