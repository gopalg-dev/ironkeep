# Ironkeep

A gym logbook for Android that works with no internet and no account. Everything you log stays on your phone.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/screens-dark.webp">
  <img src="docs/readme/screens-light.webp" alt="Four phone screens: today's session, logging a set, the plan and lifts by trend">
</picture>

Ironkeep is the offline version of Plates, my web logbook. It remembers your numbers and shows how each lift is
moving. What to do about it is up to you, so there are no reminders to train and no guilt about a missed week.

The release build doesn't ask Android for internet access, so the app can't send your log anywhere by itself.

## What's in it

- **Today** has the next session, with last time's sets beside each lift. Zen mode shows one lift at a time.
- **Plan** is your split. Drag lifts around, swap them, or import a plan from a spreadsheet.
- **Stats** covers lifts, sessions, muscles, bodyweight and tape measurements.
- **Report** sums up a week or a month, with a picture to share.
- **Library** has 160 exercises with pictures and instructions.
- **Your data** saves everything as one zip, so a new phone is one restore away. Excel and CSV work too.

## Run it

You need [Bun](https://bun.sh), the Android SDK, and a phone or emulator.

```sh
bun install
bun run android       # builds the dev app, installs it and starts Metro
```

After that, `bun run start` is enough. To build release APKs:

```sh
bunx expo prebuild --platform android --no-install
cd android && ./gradlew assembleRelease
```

`bun run check` runs Expo Doctor, TypeScript, Biome and the colour checks. `bun run test` runs the unit tests.

## Built with

[Expo](https://expo.dev) 58 and React Native 0.88, [Uniwind](https://www.uniwind.dev) with
[react-native-reusables](https://reactnativereusables.com), and [Drizzle](https://orm.drizzle.team) on SQLite.

The notes behind the design and code are in [docs](docs/README.md). Exercise pictures and instructions come from
[free-exercise-db](https://github.com/yuhonas/free-exercise-db), and the font is Barlow.

## License

[MIT](LICENSE). Currently at version 0.1.0.
