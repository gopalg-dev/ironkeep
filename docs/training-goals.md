# Exercise training goals

The mobile app ports the current web implementation of per-exercise Progress / Maintain.
Open Plan, expand a day, select an exercise, and use Training goal below Muscle.
Older plans and backups default to Progress. There is no automatic change to rep ranges or weights.

Maintain removes plateau alerts, next-weight-step hints, and automatic extra-set offers. It
excludes Holding from report attention and labels a Holding lift as Maintaining in Stats. Declines,
recovery signals, logged sets, prefill, and manually chosen plan changes remain available.
Matching normalized names and logging modes across the current plan share an explicitly edited
goal. Editing another day offers Plan and today when it changes the active day's goal. Sync keeps
completed sets. Switching back to Progress restores the normal offer eligibility checks.

Goals are optional fields in the existing plan and workout JSON. No schema migration or workout
rewrite is needed. Backup validation accepts them; spreadsheet import/export uses Training goal.
Legacy spreadsheets remain valid. Invalid goal values produce an import warning.

The Guide explains that a plateau does not prove a lifetime limit, rep ranges do not need to
increase indefinitely, and stable performance alone does not require a lighter week.

## Verification

- All 363 Jest tests pass across 43 suites, including SQLite persistence, active set preservation,
  cross-day goal changes, stale extra-set rejection, backup round trips, report/alert filtering,
  declining performance, retained recovery signals, and spreadsheet compatibility.
- `bun run check` passes: Expo Doctor 20/20, app/scripts TypeScript, Biome, and colour/contrast checks.
- Expo's required dependency alignment updated eight packages within the existing SDK 58 line.
  Duplicate installed copies of expo-constants were removed; a frozen-lockfile install and Doctor
  then passed. No SDK-major upgrade or app-data migration was introduced.
- Offline Android x86_64 preview builds successfully. Four complete goal-change Maestro runs
  pass at 360/412 dp in light/dark: cross-day sync, preserved completed sets, Holding/Maintaining,
  retained Slipping, hidden automatic offers, Zen labels, restart persistence and switching back.
- Four action-layout Maestro runs pass on the final preview at the same widths/themes. They verify
  the saved workout survives an APK update and the previously clipped swap control is fully visible
  and opens its picker. Action groups now wrap within the workout card.
- Synthetic backup import passed through the app's file picker. Initial emulator system/launcher
  ANRs were cleared before the successful runs; no app crash occurred in these checks.
- Native screenshots and machine-independent results are in `testing/training-goals/`.
  Tests used only disposable emulator data; physical-device release installation was not performed.
- Local artboards and rendered references are updated. Shared Claude canvas publication remains
  pending: the browser access host is unavailable in this session.

Neither app's runtime source contains machine-specific project paths. Local verification helpers
resolve the repository location and installed tools from relative paths and environment variables.

## Repeating the native checks

Use a disposable emulator with the separate `app.ironkeep.debug` offline preview. The flows never
clear app data. Begin with a fresh preview or restore screen, not a personal workout database.
1. Run `bun scripts/refresh-training-goal-fixture.ts` to update the synthetic history dates.
2. Copy `.maestro/fixtures/training-goal.json` to the emulator's Downloads folder and restore it
   through the app's file picker.
3. Run `maestro --device <serial> test -e OUT=goal .maestro/training-goal.yaml`.
4. Run `maestro --device <serial> test -e OUT=layout .maestro/workout-actions.yaml`.
5. Repeat at 360/412 dp with light/dark system themes. The fixture selects the System look.

The goal flow returns Bench Press to Progress and retains one completed set. It can be repeated
without clearing the database. The layout flow opens and closes the swap picker without replacing
the exercise. No physical device, cloud service, account, or sibling project is required.
