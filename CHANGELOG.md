# Changelog

All notable changes to Focus Sessions. A release's section is written by hand, or by
`npm run release` from the Conventional Commits since the one before (see docs/releasing.md).

## [1.0.0](https://github.com/GodzillaJim/focus-sessions/compare/v0.4.2...v1.0.0) (2026-12-29)

The first full version: everything planned for it is in.

**Already using 0.4.2?** The app looks and works the same. It updates itself, and your history and
settings stay as they are.

### New here?

- **Say how long you have.** Two hours becomes focus blocks and breaks, and the app tells you when to
  switch
- **Watch the climb.** Focus gains height, breaks are camps, and a longer session is a bigger mountain
- **Leave it in the tray.** Control a session from the tray, the taskbar or a notification, without
  opening the window
- **Pick up where you left off.** It pauses when the computer sleeps, and offers to resume after a
  crash
- **See how it went.** Today in a sentence, a 12-week map and your 30-day rhythm
- **Keep it to yourself.** Everything stays on your computer. There's no account and no tracking

The [feature list](https://github.com/GodzillaJim/focus-sessions/blob/main/docs/features.md) has the
rest.

### Behind the scenes

- The window can no longer make six database calls the app never used, one of which could delete all
  history
- Security problems can be
  [reported privately](https://github.com/GodzillaJim/focus-sessions/security/advisories/new)
- There are guides to [contributing](https://github.com/GodzillaJim/focus-sessions/blob/main/CONTRIBUTING.md)
  and to [how the app is built](https://github.com/GodzillaJim/focus-sessions/blob/main/docs/architecture.md)

### Known limits

- The app isn't code-signed, so
  [Windows warns about it](https://github.com/GodzillaJim/focus-sessions#why-windows-warns-about-it)
  the first time. PCs with Smart App Control on may not run it at all
- The portable `.exe` doesn't update itself
- Sessions and timer runs are kept for 90 days
- A timer or stopwatch that's still running when you quit isn't saved in its history
- It hasn't had a full test with a screen reader yet

## [0.4.2](https://github.com/GodzillaJim/focus-sessions/compare/v0.4.1...v0.4.2) (2026-12-29)

### Fixed

- **Long sessions are told in hours.** Notifications and the end of a session say "4 hours" and
  "3 hours 20 minutes of focus" instead of "240 minutes" and "200 minutes of focus"

### Also new

- Focus Sessions has [a website](https://godzillajim.github.io/focus-sessions/): say how long you
  have, and it draws that session's climb

## [0.4.1](https://github.com/GodzillaJim/focus-sessions/compare/v0.4.0...v0.4.1) (2026-12-14)

### New

- **The climber on notifications.** Notifications about a session now show where the climber is:
  walking up while you focus, resting by the tent on a break, at the summit when the session is done.
  The pictures follow the app's light or dark theme. To go back to the hourglass, turn off _Show the
  session as a climb_ in Settings

## [0.4.0](https://github.com/GodzillaJim/focus-sessions/compare/v0.3.1...v0.4.0) (2026-12-14)

Missed the end of a timer? The app now remembers when it was.

### New

- **History for the Timer and Stopwatch.** Each now shows its last run: when it started, when it
  ended and how long it ran. _Earlier timers_ and _Earlier runs_ list the last 90 days, with the
  stopwatch's laps. Runs are in your exports and backups too
- The notification for a finished timer says what time it ended
- **A demo.** Start the app with `--demo` to look around with twelve weeks of made-up sessions. It
  never opens your own data
- **Uninstalling asks about your data.** Keep it for next time, or delete it. It's kept unless you
  say otherwise

### Fixed

- History's _finished as planned_ no longer goes past 100% when you finish your breaks
- A scrollbar no longer flashes while a layout appears

### Changed

- The project moved to [GodzillaJim/focus-sessions](https://github.com/GodzillaJim/focus-sessions).
  Copies that still use the old address keep getting updates

### Known limits

- A timer or stopwatch that's still running when you quit the app isn't saved in its history

## [0.3.1](https://github.com/GodzillaJim/focus-sessions/compare/v0.3.0...v0.3.1) (2026-12-12)

### New

- **The climb, in every layout.** Dashboard and Command Center now show it behind the timer too, not
  only Zen

### Fixed

- The Start menu shortcut stays on the installed app. Opening the portable version used to take it
  over, and an update then restarted the wrong copy. If yours was taken over, the app repairs it the
  next time you open it
- In Command Center, the timer stays in view when today's list of sessions is long

## [0.3.0](https://github.com/GodzillaJim/focus-sessions/compare/v0.2.0...v0.3.0) (2026-12-12)

A session is now a journey you can see, and the app sounds like itself.

### New

- **The climb.** In Zen, a climber heads up a mountain behind the timer. Focus climbs, breaks are
  camps, and the light turns to sunset on the way to the summit, where the flag goes up. In dark, a
  moon goes down instead. Longer sessions are bigger mountains. To turn it off: Settings →
  Appearance → _Show the session as a climb_
- **A kinder ending.** Stopping a session early now says _Done for now_, with the minutes you
  focused, instead of dropping back to the start
- **New sounds.** One soft bowl instead of a mix of pings and bells. Notes fall when a focus block
  ends and rise when the break is over. The old sounds are still there: Settings → Notifications →
  _Sound set_ → _Classic_. If you had picked your own sounds, you keep them

### Fixed

- The Timer and Stopwatch keep running when you change the layout
- A notification plays one sound, not two
- The Timer finishing no longer plays the sound for a finished focus session

### Faster

- With a session on screen, the app uses about a third of the processor time it did

### Known limits

- The installers aren't code-signed yet, so Windows SmartScreen warns on first run (_More info →
  Run anyway_)
- The portable `.exe` doesn't update itself

## [0.2.0](https://github.com/GodzillaJim/focus-sessions/releases/tag/v0.2.0) (2026-11-29)

The first public release: a quiet Windows focus timer.

### The timer

- Pick a length and start. A long session is split into focus blocks with breaks between them,
  which run back to back or wait for you (_Pause between blocks_)
- Pause, resume, skip and stop. The timer shows when the block and the session end
- Countdown timer, stopwatch, and multi-day Challenges with a one-click check-in for today
- Three layouts: _Zen_ (just the timer), _Dashboard_ and _Command Center_, with a welcome on first
  launch to choose one

### On Windows

- Runs in the tray. Closing the window keeps it running there, or quits if you prefer
- The taskbar button fills with the current block's progress. Buttons under its thumbnail,
  the jump list (_Start focus_, _Start a break_), the tray menu and notification buttons
  (_Skip the break_, _5 more minutes_) control a session without opening the window
- The title bar takes the app's light or dark theme
- Updates itself from GitHub Releases: downloads in the background and installs when you quit

### Your data

- Everything stays on this computer, in SQLite
- If the app or PC goes down mid-session, the next launch offers to resume it
- The timer stays right through sleep, hibernation and clock changes
- Export, import, back up and restore all data. A backup is made before every upgrade
- History: today in a sentence, a 12-week heatmap, a timeline of any day and your 30-day rhythm

### Look, feel and access

- One calm style in light and dark that follows Windows
- Keyboard first: Space, Ctrl+1–4, Ctrl+S, Ctrl+H, global shortcuts, and `?` lists them all
- WCAG 2.1 AA, checked with axe on every main screen in light and dark; no motion when Windows'
  animation effects are off

### Known limits

- The installers aren't code-signed yet, so Windows SmartScreen warns on first run (_More info →
  Run anyway_)
- The portable `.exe` doesn't update itself
