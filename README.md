# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Presentation and verification

The app's News and About content comes from the sibling website working copy.
Refresh the bundled snapshot with `node scripts/sync-website-presentation.mjs`.
Refresh the namespaced News CSS from the website with `node scripts/sync-news-styles.mjs` (uses the PostCSS included in the Expo toolchain).
Mobile timetable cards use the website’s responsive layout; scroll reveals run once per content key to avoid edge-triggered animation loops.
To use a live CMS instead, configure `EXPO_PUBLIC_CMS_URL`; without that setting,
the app keeps the bundled website content rather than replacing it with old WordPress posts.

Prayer bells cycle off → silent notification → notification with sound → off.
Expo Go uses the system sound for the sounding mode; the selected adhan recording
is a preview, not a claim that custom notification audio is installed.
Warnings accept 0–30 whole minutes, with 0 disabling advance warning.
The timer and reminders interpret masjid times in America/New_York.

Run `node --test tests/*.test.mjs`, `npx tsc --noEmit`, and
`npx expo export --platform ios` to verify logic, types, and native bundling.
Initial loading and monthly requests have skeletons; loaded static content is immediate.
Motion respects reduced-motion preferences on the app and website.

## Demo recording

Open `/?demo=1` in the web app or `/phone-preview.html?demo=1` in the screen-size preview. In Expo Go, set `EXPO_PUBLIC_DEMO_MODE=1` in `.env.local` and restart Expo. The demo includes ICM’s eight announcement posters and four published Jumuah shifts captured on November 27, 2026, plus labeled long-text examples. Prayer times still use ICM’s timetable. Demo reminder choices are stored separately and never scheduled on the device. Photo credits are in `docs/demo-photo-credits.txt`.
