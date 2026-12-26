# Results of the probes

The test pages and scripts are in German, so button texts are quoted with a translation.

## Push (S1-06)

How to test:

1. Run `npm run push:keys` and add both lines to `.env`. Also set `PUSH_PROBE=true` and `VAPID_SUBJECT`.
2. Start the app and turn on the test address from [operations.md](operations.md).
3. On the phone, install the app, sign in and open `/intern/push` in it. On the iPhone, push only works in the installed app.
4. Tap “In einer Minute senden” (send in one minute), close the app and lock the device.
5. Tap the message. The app should open and report it. On Android, check the two buttons too.
6. Afterwards, set `PUSH_PROBE=false` and turn off the test address.

| Device  | System | Browser | Arrives with the app closed | Tapping opens the app | Buttons visible | Date |
| ------- | ------ | ------- | --------------------------- | --------------------- | --------------- | ---- |
| iPhone  | _open_ | Safari  |                             |                       | not expected    |      |
| Android | _open_ | _open_  |                             |                       |                 |      |

## Google Calendar (S1-07)

Once, in the [Google Cloud Console](https://console.cloud.google.com/); menu names may differ slightly:

1. Create a new project, for example `todo-app`.
2. Under “APIs & Services”, enable the **Google Calendar API**.
3. Under “Google Auth Platform”, set up the app with the audience **External**.
4. Under “Data Access”, only add the permission `https://www.googleapis.com/auth/calendar.app.created`. With it, the app only sees calendars that it created itself.
5. Under “Audience”, switch to **In production**. If that is not possible without a domain, note it below and add yourself as a test user. The connection then expires after seven days.
6. Under “Clients”, create an OAuth client of the type **Desktop app**. Enter the client ID and secret in `.env`, never in Git or in a chat.

Then run `npm run probe:google` and open the address it shows. The warning about an unverified app is expected. The script creates a test calendar, checks everything and deletes it again.

Run the same command again after eight days. Then delete `data/google-probe.json` and remove the access in your [Google Account](https://myaccount.google.com/connections).

| Question                                  | Result | Date |
| ----------------------------------------- | ------ | ---- |
| Script runs through completely            | _open_ |      |
| “In production” possible without a domain | _open_ |      |
| Connection works after eight days         | _open_ |      |
