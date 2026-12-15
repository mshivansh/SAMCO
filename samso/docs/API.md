# SAMSO API

Base: `/api`. JSON in/out. Auth: `Authorization: Bearer <token>` (from login); desk routes: `X-Desk-Key`.

**Errors:** `{ "error": { "code", "message", "fields"?: { field: message } } }` - 400 validation_failed, 401 unauthorized, 404 not_found, 405, 409 invalid_state.

| Method | Path | Auth |
|---|---|---|
| GET | `/api/health` | none |
| POST | `/api/auth/login` | none |
| POST | `/api/auth/logout` | user |
| GET | `/api/me` | user |
| PATCH | `/api/me` | user |
| DELETE | `/api/me/wellbeing-data` | user |
| GET | `/api/home` | user |
| POST | `/api/mind-checks` | user |
| GET | `/api/mind-checks` | user |
| GET | `/api/mind-checks/trend` | user |
| GET | `/api/journal` | user |
| POST | `/api/journal` | user |
| DELETE | `/api/journal/:id` | user |
| GET | `/api/breathing/patterns` | user |
| POST | `/api/breathing/sessions` | user |
| POST | `/api/reports` | user |
| GET | `/api/reports` | user |
| GET | `/api/reports/:id` | user |
| POST | `/api/permits` | user |
| GET | `/api/permits` | user |
| POST | `/api/permits/:id/close` | user |
| GET | `/api/support` | user |
| POST | `/api/support/requests` | user |
| GET | `/api/support/requests` | user |
| GET | `/api/assessments` | user |
| GET | `/api/assessments/:key` | user |
| POST | `/api/assessments/:key/submit` | user |
| GET | `/api/assessment-results` | user |
| POST | `/api/bmi` | user |
| GET | `/api/bmi` | user |
| GET | `/api/resources` | user |
| GET | `/api/alerts` | user |
| POST | `/api/alerts/read-all` | user |
| POST | `/api/alerts/:id/read` | user |
| GET | `/api/activity` | user |
| GET | `/api/performance` | user |
| GET | `/api/desk/overview` | desk |
| GET | `/api/desk/reports` | desk |
| PATCH | `/api/desk/reports/:id` | desk |
| GET | `/api/desk/permits` | desk |
| PATCH | `/api/desk/permits/:id` | desk |
| GET | `/api/desk/support-requests` | desk |
| PATCH | `/api/desk/support-requests/:id` | desk |
| POST | `/api/desk/broadcast` | desk |

Request bodies: `S` schemas in `server/routes.js`. Response shapes: `pub*` serializers there. `test/e2e.js` asserts them.

- Risk score: `impact x likelihood` (1-25): Low 1-5, Medium 6-11, High 12-19, Extreme 20-25.
- Assessments: `POST /api/assessments/:key/submit {answers:[0-3,...]}` (keys: phq9, gad7, fatigue, who5, burnout, lifestyle, auditc, diabetes; send one `value` per question, taken from that question's own `options` returned by `GET /api/assessments/:key`). Returns score, label, level, harms[], actions[], flagged, showSupport.
- BMI: `POST /api/bmi {heightCm:100-250, weightKg:25-300}` -> bmi, category (underweight <18.5, normal <23, overweight <25, obese1 <30, obese2 >=30; Asia-Pacific), healthy range, kgToHealthy, harms[], actions[].
