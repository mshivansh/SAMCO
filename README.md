# SAMCO - SAMSO app (Safe Mind, Safe Operation)

**Developed by Fensso Tech LLP**

A wellbeing and safety app: mind check-ins, breathing, journal, health assessments, BMI, hazard reports, work permits, alerts, and a Safety Desk page for supervisors.

## Run it (needs Node.js 18+ installed)

```
git clone git@github.com-shivansh:mshivansh/SAMCO.git
cd SAMCO
npm start
```

The app opens in your browser. The terminal also prints a link for your phone (same Wi-Fi).
No `npm install` is needed. Stop with Ctrl+C.

**Walk-through:** sign in with any Employee ID and name -> do a Mind Check -> try Health Checks (Safe Mind Wellbeing -> Health Assessments & BMI) -> report a hazard -> open `http://localhost:3000/desk` (key: `samso-desk`) and update that report -> go back to the app's Alerts.

Full details: [samso/README.md](samso/README.md). API: [samso/docs/API.md](samso/docs/API.md). Tests: `npm test`.
