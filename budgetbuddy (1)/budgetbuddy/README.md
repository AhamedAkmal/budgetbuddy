# BudgetBuddy (Android, Expo dev build)
SMS reading needs native code, so Expo Go will NOT work. Use a development build.

1. npm install && npx expo install --fix
2. Phone with USB debugging on: npx expo run:android   (or: eas build -p android --profile preview for an APK)
3. On first launch allow Notifications and SMS permissions.

Notes
- Bank SMS are synced when the app opens/returns to foreground (parser in src/sms.ts, tuned for "Rs./LKR ... credited/debited" texts; add your bank's wording there).
- Reminders fire 2 days before and on the due date at 9:00 (local, no server).
- READ_SMS is restricted on Google Play; fine for personal/sideloaded use. Replace readSms() for a Play release.
