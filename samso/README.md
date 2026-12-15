# SAMSO - Safe Mind, Safe Operation

_Developed by **Fensso Tech LLP**._

A light wellbeing + safety app (from the NTPC "Safe Minds, Safe Operations" deck).
Mobile-first web app + backend in one tiny server. **No installs, no build, no internet needed.**

_Developed by **Fensso Tech LLP**._

## Run it (one command)

Only requirement: [Node.js](https://nodejs.org) 18 or newer (the "LTS" download).

```
cd samso
npm start
```
(or `node server/index.js`; or double-click `Start-SAMSO.command` on Mac / `Start-SAMSO.bat` on Windows)

The browser opens automatically. The terminal also prints a **phone link** (e.g. `http://192.168.1.5:3000`) - open it on a phone on the same Wi-Fi and use "Add to Home Screen" to install it like an app.

Stop with Ctrl+C. Data is saved in `data/samso.json` (delete that file to reset).

## What's inside
| Area | Screens |
|---|---|
| Home | Greeting, 6 tiles, Safe Mind banner, Today's Safety Message |
| Safe Mind Wellbeing | Mind Check (scored on the deck's 5x5 risk heat map), Breathing Exercise (animated), Daily Journal, Talk to Someone (helplines + callback request, MHFA steps) |
| Health Checks | 8 assessments: Mood (PHQ-9), Anxiety (GAD-7), Fatigue & sleep, Wellbeing (WHO-5), Burnout, Lifestyle, Alcohol (AUDIT-C), Diabetes risk. Plus a BMI calculator (Asia-Pacific cut-offs). Each result shows score, health risks and what to do for that level. Screening only, not a diagnosis |
| Safety | Report Hazard, Safety Observations, Work Permits, Safety Resources (5 R's, warning signs), Safety Performance (points, badges) |
| Bottom nav | Home, My Activity, Report, Alerts, Profile |
| Safety Desk (`/desk`) | Supervisor page: review reports, approve permits, answer support requests, broadcast alerts, anonymous wellbeing totals. Key: `samso-desk` |

Try the full loop: file a hazard in the app -> open `/desk` -> change its status -> the app shows an alert and the new status.

## For developers
- `docs/API.md` - the API contract. `public/js/api.js` is the only client; `server/routes.js` the only server.
- `npm test` - end-to-end contract test (boots the server on a temp DB, walks the whole journey, 32 checks).
- Env: `PORT`, `SAMSO_DESK_KEY`, `SAMSO_DATA_DIR`, `NO_OPEN=1`.
- Demo-grade auth (Employee ID + name, bearer token, no password). Add real SSO before production use.
