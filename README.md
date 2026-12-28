# Tuckbook

An offline planner for students and anyone with a routine: tasks, timetable, notes, money and food. Everything is stored on the phone.

## Run it

    nvm use
    npm install
    npm start

Scan the QR code with Expo Go on an Android phone, or press `w` for a browser preview.

The note editor needs a full build of the app on a phone: Expo Go does not include it.

## Check it

    npm run typecheck
    npm run lint
    npm test

## Build an APK

GitHub builds it. Push a tag that starts with `v`, and the APK appears under Releases:

    git tag v1.0.0-test.1
    git push origin v1.0.0-test.1

These are test builds, signed with the public test key that comes with React Native.

## Where things live

- `src/app`: screens and navigation
- `src/components`: shared interface pieces
- `src/motion`: the app's animations and how long they take. All are about 0.2 seconds or less, and are skipped when the phone is set to reduce motion.
- `src/theme`: colors, fonts and light or dark mode
- `src/tasks`: repeat rules, date helpers and the task form
- `src/classes`: routines on the timetable, their form and layout. They began as classes with a room, and the code and database keep those names
- `src/money`: accounts, money in and out, debts and graphs. Amounts are whole numbers of the smallest unit, such as pence. Different currencies are never added together.
- `src/notes`: note groups, search and the note editor, which saves by itself. A note is stored twice: as HTML with its formatting, and as plain text for the list and search. Deleted notes go to a trash first.
- `src/food`: meals, recipes, stock and the grocery list. Amounts and units are free text, so stock is only in, low or out. An ingredient belongs to a stock item when their names match.
- `src/backup`: saves everything to a file and restores it. New tables are included automatically.
- `src/planner`: loads and saves everything, and books reminders. The browser preview cannot send reminders; test those on a phone.
- `src/db`: on-phone storage. Add new tables to the end of `migrations.ts`; never edit an entry that has shipped.

## License

All rights reserved. The code is here to read, not to reuse. See `LICENSE` and `THIRD_PARTY_NOTICES.md`.
