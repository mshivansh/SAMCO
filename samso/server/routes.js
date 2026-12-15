'use strict';
const crypto = require('crypto');
const db = require('./db');
const C = require('./content');
const { validate, ApiError } = require('./validate');
const H = require('./health');
const { riskLevel, scoreMindCheck, guidanceFor, streakDays, clamp } = require('./logic');

const DESK_KEY = process.env.SAMSO_DESK_KEY || 'samso-desk';
const SHIFTS = ['general', 'A', 'B', 'C'];
const REPORT_STATUS = ['submitted', 'in_review', 'action_taken', 'closed'];
const PERMIT_STATUS = ['pending', 'approved', 'rejected', 'closed'];
const SUPPORT_STATUS = ['received', 'contacted', 'closed'];

// ---------- serializers (the public response shapes; see docs/API.md) ----------
const pubUser = (u) => ({ id: u.id, employeeId: u.employeeId, name: u.name, department: u.department || '', shift: u.shift, phone: u.phone || '', createdAt: u.createdAt });
const pubMood = (m) => ({ id: m.id, mood: m.mood, stress: m.stress, fatigue: m.fatigue, sleepHours: m.sleepHours, tags: m.tags, note: m.note || '', likelihood: m.likelihood, impact: m.impact, riskScore: m.riskScore, riskLevel: m.riskLevel, createdAt: m.createdAt });
const pubJournal = (j) => ({ id: j.id, title: j.title || '', body: j.body, mood: j.mood || null, createdAt: j.createdAt });
const pubReport = (r) => ({ id: r.id, type: r.type, title: r.title, description: r.description, category: r.category, location: r.location, severity: r.severity, likelihood: r.likelihood, riskScore: r.riskScore, riskLevel: r.riskLevel, observationKind: r.observationKind || null, anonymous: r.anonymous, status: r.status, deskResponse: r.deskResponse || '', createdAt: r.createdAt, updatedAt: r.updatedAt });
const pubPermit = (p) => ({ id: p.id, type: p.type, area: p.area, description: p.description, startAt: p.startAt, endAt: p.endAt, precautions: p.precautions, status: p.status, deskResponse: p.deskResponse || '', createdAt: p.createdAt, updatedAt: p.updatedAt });
const pubAssess = (a) => ({ id: a.id, key: a.key, title: H.ASSESSMENTS[a.key].title, score: a.score, max: a.max, label: a.label, level: a.level, harms: a.harms, actions: a.actions, flagged: a.flagged, showSupport: a.showSupport, createdAt: a.createdAt });
const pubBmi = (b) => ({ id: b.id, heightCm: b.heightCm, weightKg: b.weightKg, ...H.computeBmi(b), createdAt: b.createdAt });
const pubSupport = (s) => ({ id: s.id, channel: s.channel, urgency: s.urgency, phone: s.phone || '', note: s.note || '', status: s.status, createdAt: s.createdAt });

// ---------- helpers ----------
const mine = (coll, user) => db.get(coll).filter((x) => x.userId === user.id);
const newestFirst = (a, b) => (a.createdAt < b.createdAt ? 1 : -1);
const findMine = (coll, user, idv) => {
  const x = db.get(coll).find((r) => r.id === idv && r.userId === user.id);
  if (!x) throw new ApiError(404, 'not_found', 'Not found');
  return x;
};
function pushAlert({ userId = 'all', level = 'info', title, body, link = null }) {
  const a = { id: db.id('al'), userId, level, title, body, link, readBy: [], createdAt: db.now() };
  db.get('alerts').push(a); return a;
}
const alertsFor = (user) => db.get('alerts').filter((a) => a.userId === 'all' || a.userId === user.id).filter((a) => a.createdAt >= user.createdAt || a.userId === user.id).sort(newestFirst);
const pubAlert = (a, user) => ({ id: a.id, level: a.level, title: a.title, body: a.body, link: a.link, read: a.readBy.includes(user.id), createdAt: a.createdAt });
const limitOf = (q, def = 30) => clamp(parseInt(q.limit, 10) || def, 1, 100);

// ---------- schemas ----------
const S = {
  login: {
    employeeId: { type: 'string', required: true, min: 3, max: 20, pattern: /^[A-Za-z0-9_-]+$/, patternMsg: 'Letters, numbers, - and _ only' },
    name: { type: 'string', required: true, min: 2, max: 60 },
    department: { type: 'string', max: 60 },
    shift: { type: 'enum', values: SHIFTS, default: 'general' },
  },
  profile: { name: { type: 'string', min: 2, max: 60 }, department: { type: 'string', max: 60 }, shift: { type: 'enum', values: SHIFTS }, phone: { type: 'string', max: 20, pattern: /^[0-9+\-\s]{6,20}$/, patternMsg: 'Enter a valid phone number' } },
  mood: {
    mood: { type: 'int', required: true, min: 1, max: 5 }, stress: { type: 'int', required: true, min: 1, max: 5 }, fatigue: { type: 'int', required: true, min: 1, max: 5 },
    sleepHours: { type: 'int', required: true, min: 0, max: 24 }, tags: { type: 'enumArray', values: C.MOOD_TAGS, default: [] }, note: { type: 'string', max: 500 },
  },
  journal: { title: { type: 'string', max: 80 }, body: { type: 'string', required: true, min: 1, max: 5000 }, mood: { type: 'int', min: 1, max: 5 } },
  breathing: { pattern: { type: 'enum', values: C.BREATHING.map((b) => b.key), required: true }, durationSec: { type: 'int', required: true, min: 10, max: 1800 } },
  report: {
    type: { type: 'enum', values: ['hazard', 'observation'], required: true }, title: { type: 'string', required: true, min: 3, max: 100 }, description: { type: 'string', required: true, min: 5, max: 1000 },
    category: { type: 'enum', values: C.REPORT_CATEGORIES, required: true }, location: { type: 'string', required: true, min: 2, max: 100 },
    severity: { type: 'int', min: 1, max: 5, default: 3 }, likelihood: { type: 'int', min: 1, max: 5, default: 3 },
    observationKind: { type: 'enum', values: ['safe', 'at_risk'] }, anonymous: { type: 'bool', default: false },
  },
  permit: {
    type: { type: 'enum', values: C.PERMIT_TYPES, required: true }, area: { type: 'string', required: true, min: 2, max: 100 }, description: { type: 'string', required: true, min: 5, max: 500 },
    startAt: { type: 'iso', required: true }, endAt: { type: 'iso', required: true }, precautions: { type: 'enumArray', values: C.PRECAUTIONS, default: [] },
  },
  support: { channel: { type: 'enum', values: ['callback', 'counsellor', 'peer'], required: true }, urgency: { type: 'enum', values: ['routine', 'soon', 'urgent'], default: 'routine' }, phone: { type: 'string', max: 20, pattern: /^[0-9+\-\s]{6,20}$/, patternMsg: 'Enter a valid phone number' }, note: { type: 'string', max: 500 } },
  deskStatus: (values) => ({ status: { type: 'enum', values, required: true }, deskResponse: { type: 'string', max: 500 } }),
  broadcast: { title: { type: 'string', required: true, min: 3, max: 80 }, body: { type: 'string', required: true, min: 3, max: 400 }, level: { type: 'enum', values: ['info', 'warning', 'critical'], default: 'info' } },
};

// ---------- routes ----------
// { method, path, auth: 'none'|'user'|'desk', handler(ctx) } ; handler returns data or [status, data]
const routes = [];
const route = (method, path, auth, handler) => routes.push({ method, path, auth, handler, parts: path.split('/').filter(Boolean) });

// --- auth ---
route('GET', '/api/health', 'none', () => ({ ok: true, app: 'SAMSO', time: db.now() }));
route('POST', '/api/auth/login', 'none', ({ body }) => {
  const v = validate(body, S.login);
  let u = db.get('users').find((x) => x.employeeId.toLowerCase() === v.employeeId.toLowerCase());
  if (!u) { u = { id: db.id('u'), employeeId: v.employeeId, createdAt: db.now() }; db.get('users').push(u); }
  Object.assign(u, { name: v.name, shift: v.shift });
  if (v.department !== undefined) u.department = v.department;
  const token = crypto.randomBytes(24).toString('hex');
  db.get('sessions').push({ token, userId: u.id, createdAt: db.now() });
  if (!db.get('alerts').some((a) => a.userId === u.id)) pushAlert({ userId: u.id, title: 'Welcome to SAMSO', body: 'Safe Mind, Safe Operation. Do a quick Mind Check to get started.', link: '#/mindcheck' });
  db.save();
  return [200, { token, user: pubUser(u) }];
});
route('POST', '/api/auth/logout', 'user', ({ token }) => {
  const s = db.get('sessions'); const i = s.findIndex((x) => x.token === token); if (i >= 0) s.splice(i, 1); db.save();
  return { ok: true };
});

// --- profile ---
route('GET', '/api/me', 'user', ({ user }) => ({ user: pubUser(user) }));
route('PATCH', '/api/me', 'user', ({ user, body }) => { Object.assign(user, validate(body, S.profile)); db.save(); return { user: pubUser(user) }; });
route('DELETE', '/api/me/wellbeing-data', 'user', ({ user }) => {
  const out = {};
  for (const c of ['moods', 'journal', 'breathing', 'supportRequests', 'assessments', 'bmi']) { const a = db.get(c); const keep = a.filter((x) => x.userId !== user.id); out[c] = a.length - keep.length; a.splice(0, a.length, ...keep); }
  db.save(); return { deleted: out };
});

// --- home ---
route('GET', '/api/home', 'user', ({ user }) => {
  const moods = mine('moods', user).sort(newestFirst);
  const today = new Date().toDateString();
  const dayIndex = Math.floor(Date.now() / 86400000) % C.MESSAGES.length;
  const h = new Date().getHours();
  return {
    greeting: `${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, ${user.name.split(' ')[0]}`,
    todayMessage: { id: dayIndex + 1, text: C.MESSAGES[dayIndex] },
    latestCheck: moods[0] ? pubMood(moods[0]) : null,
    checkedInToday: !!moods[0] && new Date(moods[0].createdAt).toDateString() === today,
    streakDays: streakDays(moods),
    unreadAlerts: alertsFor(user).filter((a) => !a.readBy.includes(user.id)).length,
    counts: {
      openReports: mine('reports', user).filter((r) => r.status !== 'closed').length,
      activePermits: mine('permits', user).filter((p) => p.status === 'pending' || p.status === 'approved').length,
    },
  };
});

// --- mind check ---
route('POST', '/api/mind-checks', 'user', ({ user, body }) => {
  const v = validate(body, S.mood);
  const m = { id: db.id('mc'), userId: user.id, ...v, ...scoreMindCheck(v), createdAt: db.now() };
  db.get('moods').push(m);
  const guidance = guidanceFor(m.riskLevel);
  if (guidance.showSupport) pushAlert({ userId: user.id, level: m.riskLevel === 'extreme' ? 'critical' : 'warning', title: guidance.headline, body: 'Support is free and confidential. Tap to see how to reach someone.', link: '#/support' });
  db.save();
  return [201, { check: pubMood(m), guidance, streakDays: streakDays(mine('moods', user)) }];
});
route('GET', '/api/mind-checks', 'user', ({ user, query }) => ({ checks: mine('moods', user).sort(newestFirst).slice(0, limitOf(query, 30)).map(pubMood) }));
route('GET', '/api/mind-checks/trend', 'user', ({ user }) => {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const list = mine('moods', user).filter((m) => new Date(m.createdAt).toDateString() === d.toDateString());
    const avg = (k) => (list.length ? Math.round((list.reduce((s, m) => s + m[k], 0) / list.length) * 10) / 10 : null);
    days.push({ date: d.toISOString().slice(0, 10), checks: list.length, mood: avg('mood'), stress: avg('stress'), fatigue: avg('fatigue'), sleepHours: avg('sleepHours'), maxRiskScore: list.length ? Math.max(...list.map((m) => m.riskScore)) : null });
  }
  return { days };
});

// --- journal ---
route('GET', '/api/journal', 'user', ({ user, query }) => ({ entries: mine('journal', user).sort(newestFirst).slice(0, limitOf(query)).map(pubJournal) }));
route('POST', '/api/journal', 'user', ({ user, body }) => {
  const j = { id: db.id('jr'), userId: user.id, ...validate(body, S.journal), createdAt: db.now() };
  db.get('journal').push(j); db.save(); return [201, { entry: pubJournal(j) }];
});
route('DELETE', '/api/journal/:id', 'user', ({ user, params }) => {
  const j = findMine('journal', user, params.id); const a = db.get('journal'); a.splice(a.indexOf(j), 1); db.save(); return { ok: true };
});

// --- breathing ---
route('GET', '/api/breathing/patterns', 'user', () => ({ patterns: C.BREATHING }));
route('POST', '/api/breathing/sessions', 'user', ({ user, body }) => {
  const b = { id: db.id('br'), userId: user.id, ...validate(body, S.breathing), createdAt: db.now() };
  db.get('breathing').push(b); db.save();
  const all = mine('breathing', user);
  return [201, { session: { id: b.id, pattern: b.pattern, durationSec: b.durationSec, createdAt: b.createdAt }, totals: { sessions: all.length, minutes: Math.round(all.reduce((s, x) => s + x.durationSec, 0) / 60) } }];
});

// --- reports (hazards & safety observations) ---
route('POST', '/api/reports', 'user', ({ user, body }) => {
  const v = validate(body, S.report);
  if (v.type === 'observation' && !v.observationKind) throw new ApiError(400, 'validation_failed', 'Please fix the highlighted fields', { observationKind: 'Required for observations' });
  if (v.type === 'hazard') delete v.observationKind;
  const riskScore = v.severity * v.likelihood;
  const r = { id: db.id('rp'), userId: user.id, ...v, riskScore, riskLevel: riskLevel(riskScore), status: 'submitted', deskResponse: '', createdAt: db.now(), updatedAt: db.now() };
  db.get('reports').push(r);
  pushAlert({ userId: user.id, title: `${r.type === 'hazard' ? 'Hazard' : 'Observation'} received`, body: `"${r.title}" was submitted. Thank you for speaking up.`, link: `#/report/${r.id}` });
  db.save(); return [201, { report: pubReport(r) }];
});
route('GET', '/api/reports', 'user', ({ user, query }) => {
  let list = mine('reports', user);
  if (query.type) list = list.filter((r) => r.type === query.type);
  if (query.status) list = list.filter((r) => r.status === query.status);
  return { reports: list.sort(newestFirst).slice(0, limitOf(query)).map(pubReport) };
});
route('GET', '/api/reports/:id', 'user', ({ user, params }) => ({ report: pubReport(findMine('reports', user, params.id)) }));

// --- permits ---
route('POST', '/api/permits', 'user', ({ user, body }) => {
  const v = validate(body, S.permit);
  if (v.endAt <= v.startAt) throw new ApiError(400, 'validation_failed', 'Please fix the highlighted fields', { endAt: 'Must be after the start time' });
  const p = { id: db.id('pm'), userId: user.id, ...v, status: 'pending', deskResponse: '', createdAt: db.now(), updatedAt: db.now() };
  db.get('permits').push(p);
  pushAlert({ userId: user.id, title: 'Work permit requested', body: 'Your permit is pending approval by the Safety Desk.', link: '#/permits' });
  db.save(); return [201, { permit: pubPermit(p) }];
});
route('GET', '/api/permits', 'user', ({ user, query }) => ({ permits: mine('permits', user).sort(newestFirst).slice(0, limitOf(query)).map(pubPermit) }));
route('POST', '/api/permits/:id/close', 'user', ({ user, params }) => {
  const p = findMine('permits', user, params.id);
  if (p.status !== 'approved' && p.status !== 'pending') throw new ApiError(409, 'invalid_state', `A ${p.status} permit cannot be closed`);
  p.status = 'closed'; p.updatedAt = db.now(); db.save(); return { permit: pubPermit(p) };
});

// --- support ---
route('GET', '/api/support', 'user', () => ({ helplines: C.HELPLINES, mhfa: C.MHFA }));
route('POST', '/api/support/requests', 'user', ({ user, body }) => {
  const v = validate(body, S.support);
  if (v.channel === 'callback' && !v.phone && !user.phone) throw new ApiError(400, 'validation_failed', 'Please fix the highlighted fields', { phone: 'Required for a callback' });
  const s = { id: db.id('sr'), userId: user.id, ...v, phone: v.phone || user.phone || '', status: 'received', createdAt: db.now() };
  db.get('supportRequests').push(s);
  pushAlert({ userId: user.id, title: 'Support request received', body: s.urgency === 'urgent' ? 'Marked urgent. If you need help right now, call 01202672320.' : 'Someone will reach out to you soon. Everything is confidential.', link: '#/support' });
  db.save(); return [201, { request: pubSupport(s) }];
});
route('GET', '/api/support/requests', 'user', ({ user }) => ({ requests: mine('supportRequests', user).sort(newestFirst).map(pubSupport) }));

// --- health assessments ---
route('GET', '/api/assessments', 'user', ({ user }) => {
  const results = mine('assessments', user).sort(newestFirst);
  return { assessments: Object.values(H.ASSESSMENTS).map((a) => { const last = results.find((r) => r.key === a.key); return { key: a.key, category: a.category, title: a.title, description: a.description, icon: a.icon, questionCount: a.questions.length, minutes: a.minutes, lastResult: last ? { id: last.id, score: last.score, max: last.max, label: last.label, level: last.level, createdAt: last.createdAt } : null }; }) };
});
route('GET', '/api/assessments/:key', 'user', ({ params }) => {
  const a = H.ASSESSMENTS[params.key]; if (!a) throw new ApiError(404, 'not_found', 'Unknown assessment');
  return { assessment: { key: a.key, title: a.title, intro: a.intro, questions: a.questions.map((q, i) => ({ id: i + 1, text: q.text, options: q.options })), disclaimer: 'This is a screening tool, not a diagnosis. Please speak to a doctor or counsellor about your results.' } };
});
route('POST', '/api/assessments/:key/submit', 'user', ({ user, params, body }) => {
  const a = H.ASSESSMENTS[params.key]; if (!a) throw new ApiError(404, 'not_found', 'Unknown assessment');
  const v = validate(body, { answers: { type: 'intArray', required: true, length: a.questions.length, min: 0, max: 100 } });
  const bad = v.answers.findIndex((x, i) => !a.questions[i].options.some((o) => o.value === x));
  if (bad >= 0) throw new ApiError(400, 'validation_failed', 'Please fix the highlighted fields', { answers: `Answer ${bad + 1} is not a valid choice` });
  const r = { id: db.id('as'), userId: user.id, key: a.key, answers: v.answers, ...H.submitAssessment(a.key, v.answers), createdAt: db.now() };
  db.get('assessments').push(r);
  if (r.showSupport) pushAlert({ userId: user.id, level: r.level === 'extreme' || r.flagged ? 'critical' : 'warning', title: `${a.title}: ${r.label}`, body: 'Support is free and confidential. Tap to see how to reach someone.', link: '#/support' });
  db.save(); return [201, { result: pubAssess(r) }];
});
route('GET', '/api/assessment-results', 'user', ({ user, query }) => {
  let l = mine('assessments', user); if (query.key) l = l.filter((r) => r.key === query.key);
  return { results: l.sort(newestFirst).slice(0, limitOf(query)).map(pubAssess) };
});
// --- BMI ---
route('POST', '/api/bmi', 'user', ({ user, body }) => {
  const v = validate(body, { heightCm: { type: 'number', required: true, min: 100, max: 250 }, weightKg: { type: 'number', required: true, min: 25, max: 300 } });
  const b = { id: db.id('bm'), userId: user.id, heightCm: v.heightCm, weightKg: v.weightKg, createdAt: db.now() };
  db.get('bmi').push(b);
  const out = pubBmi(b); if (out.level === 'high' || out.level === 'extreme') pushAlert({ userId: user.id, level: 'warning', title: `BMI ${out.bmi}: ${out.label}`, body: 'See your tailored actions and consider a health check at the Medical Department.', link: '#/bmi' });
  db.save(); return [201, { result: out }];
});
route('GET', '/api/bmi', 'user', ({ user, query }) => ({ results: mine('bmi', user).sort(newestFirst).slice(0, limitOf(query, 20)).map(pubBmi) }));

// --- resources ---
route('GET', '/api/resources', 'user', () => ({ framework: C.FRAMEWORK, warningSigns: C.WARNING_SIGNS, mhfa: C.MHFA, helplines: C.HELPLINES }));

// --- alerts ---
route('GET', '/api/alerts', 'user', ({ user }) => { const l = alertsFor(user); return { alerts: l.map((a) => pubAlert(a, user)), unread: l.filter((a) => !a.readBy.includes(user.id)).length }; });
route('POST', '/api/alerts/read-all', 'user', ({ user }) => { alertsFor(user).forEach((a) => { if (!a.readBy.includes(user.id)) a.readBy.push(user.id); }); db.save(); return { unread: 0 }; });
route('POST', '/api/alerts/:id/read', 'user', ({ user, params }) => {
  const a = alertsFor(user).find((x) => x.id === params.id); if (!a) throw new ApiError(404, 'not_found', 'Not found');
  if (!a.readBy.includes(user.id)) a.readBy.push(user.id); db.save();
  return { alert: pubAlert(a, user), unread: alertsFor(user).filter((x) => !x.readBy.includes(user.id)).length };
});

// --- activity feed ---
route('GET', '/api/activity', 'user', ({ user, query }) => {
  const items = [
    ...mine('reports', user).map((r) => ({ id: r.id, kind: r.type, title: r.title, subtitle: `${r.status.replace('_', ' ')} · ${r.location}`, createdAt: r.createdAt, link: `#/report/${r.id}` })),
    ...mine('permits', user).map((p) => ({ id: p.id, kind: 'permit', title: `Permit: ${p.type.replace(/_/g, ' ')}`, subtitle: `${p.status} · ${p.area}`, createdAt: p.createdAt, link: '#/permits' })),
    ...mine('moods', user).map((m) => ({ id: m.id, kind: 'mind_check', title: 'Mind Check', subtitle: `${m.riskLevel} risk · mood ${m.mood}/5`, createdAt: m.createdAt, link: '#/wellbeing' })),
    ...mine('journal', user).map((j) => ({ id: j.id, kind: 'journal', title: j.title || 'Journal entry', subtitle: j.body.slice(0, 60), createdAt: j.createdAt, link: '#/journal' })),
    ...mine('breathing', user).map((b) => ({ id: b.id, kind: 'breathing', title: 'Breathing exercise', subtitle: `${Math.round(b.durationSec / 60 * 10) / 10} min · ${b.pattern}`, createdAt: b.createdAt, link: '#/breathing' })),
    ...mine('assessments', user).map((a) => ({ id: a.id, kind: 'assessment', title: H.ASSESSMENTS[a.key].title, subtitle: `${a.label} · ${a.score}/${a.max}`, createdAt: a.createdAt, link: '#/assessments' })),
    ...mine('bmi', user).map((b) => ({ id: b.id, kind: 'bmi', title: 'BMI check', subtitle: `${pubBmi(b).bmi} · ${pubBmi(b).label}`, createdAt: b.createdAt, link: '#/bmi' })),
    ...mine('supportRequests', user).map((s) => ({ id: s.id, kind: 'support', title: 'Support request', subtitle: `${s.channel} · ${s.status}`, createdAt: s.createdAt, link: '#/support' })),
  ];
  return { items: items.sort(newestFirst).slice(0, limitOf(query, 40)) };
});

// --- safety performance ---
route('GET', '/api/performance', 'user', ({ user }) => {
  const reports = mine('reports', user), moods = mine('moods', user), streak = streakDays(moods);
  const stats = {
    hazardsReported: reports.filter((r) => r.type === 'hazard').length, observations: reports.filter((r) => r.type === 'observation').length,
    permits: mine('permits', user).length, mindChecks: moods.length, journalEntries: mine('journal', user).length,
    breathingMinutes: Math.round(mine('breathing', user).reduce((s, b) => s + b.durationSec, 0) / 60),
    assessments: mine('assessments', user).length, bmiChecks: mine('bmi', user).length,
  };
  const points = stats.hazardsReported * 10 + stats.observations * 5 + stats.permits * 3 + stats.mindChecks * 5 + stats.journalEntries * 3 + mine('breathing', user).length * 2 + stats.assessments * 5 + stats.bmiChecks * 2;
  const levels = [['Starter', 0], ['Aware', 25], ['Guardian', 75], ['Champion', 150]];
  const idx = levels.reduce((a, l, i) => (points >= l[1] ? i : a), 0);
  const next = levels[idx + 1];
  return {
    points, level: levels[idx][0], nextLevel: next ? { name: next[0], pointsNeeded: next[1] - points } : null, streakDays: streak, stats,
    badges: [
      { key: 'first_check', label: 'First Mind Check', earned: stats.mindChecks >= 1 }, { key: 'streak3', label: '3-day streak', earned: streak >= 3 },
      { key: 'speak_up', label: 'Spoke up (first report)', earned: stats.hazardsReported + stats.observations >= 1 }, { key: 'calm', label: 'Calm mind (5 min breathing)', earned: stats.breathingMinutes >= 5 },
      { key: 'reflect', label: 'Reflector (3 journal entries)', earned: stats.journalEntries >= 3 },
    ],
  };
});

// --- safety desk (supervisor view) ---
route('GET', '/api/desk/overview', 'desk', () => {
  const week = new Date(Date.now() - 7 * 86400000).toISOString();
  const recent = db.get('moods').filter((m) => m.createdAt >= week);
  const byLevel = { low: 0, medium: 0, high: 0, extreme: 0 }; recent.forEach((m) => byLevel[m.riskLevel]++);
  const count = (coll, key, vals) => Object.fromEntries(vals.map((v) => [v, db.get(coll).filter((x) => x[key] === v).length]));
  return { employees: db.get('users').length, mindChecksLast7Days: { total: recent.length, byLevel }, reports: count('reports', 'status', REPORT_STATUS), permits: count('permits', 'status', PERMIT_STATUS), supportRequests: count('supportRequests', 'status', SUPPORT_STATUS) };
});
const userName = (id) => { const u = db.get('users').find((x) => x.id === id); return u ? { employeeId: u.employeeId, name: u.name, department: u.department || '' } : null; };
route('GET', '/api/desk/reports', 'desk', () => ({ reports: db.get('reports').slice().sort(newestFirst).map((r) => ({ ...pubReport(r), reporter: r.anonymous ? null : userName(r.userId) })) }));
route('PATCH', '/api/desk/reports/:id', 'desk', ({ params, body }) => {
  const r = db.get('reports').find((x) => x.id === params.id); if (!r) throw new ApiError(404, 'not_found', 'Not found');
  const v = validate(body, S.deskStatus(REPORT_STATUS)); r.status = v.status; if (v.deskResponse !== undefined) r.deskResponse = v.deskResponse; r.updatedAt = db.now();
  pushAlert({ userId: r.userId, title: `Report update: ${r.status.replace('_', ' ')}`, body: `"${r.title}"${r.deskResponse ? ': ' + r.deskResponse : ''}`, link: `#/report/${r.id}` });
  db.save(); return { report: pubReport(r) };
});
route('GET', '/api/desk/permits', 'desk', () => ({ permits: db.get('permits').slice().sort(newestFirst).map((p) => ({ ...pubPermit(p), requester: userName(p.userId) })) }));
route('PATCH', '/api/desk/permits/:id', 'desk', ({ params, body }) => {
  const p = db.get('permits').find((x) => x.id === params.id); if (!p) throw new ApiError(404, 'not_found', 'Not found');
  const v = validate(body, S.deskStatus(PERMIT_STATUS)); p.status = v.status; if (v.deskResponse !== undefined) p.deskResponse = v.deskResponse; p.updatedAt = db.now();
  pushAlert({ userId: p.userId, level: p.status === 'rejected' ? 'warning' : 'info', title: `Permit ${p.status}`, body: `${p.type.replace(/_/g, ' ')} at ${p.area}${p.deskResponse ? ': ' + p.deskResponse : ''}`, link: '#/permits' });
  db.save(); return { permit: pubPermit(p) };
});
route('GET', '/api/desk/support-requests', 'desk', () => ({ requests: db.get('supportRequests').slice().sort(newestFirst).map((s) => ({ ...pubSupport(s), requester: userName(s.userId) })) }));
route('PATCH', '/api/desk/support-requests/:id', 'desk', ({ params, body }) => {
  const s = db.get('supportRequests').find((x) => x.id === params.id); if (!s) throw new ApiError(404, 'not_found', 'Not found');
  s.status = validate(body, S.deskStatus(SUPPORT_STATUS)).status; db.save(); return { request: pubSupport(s) };
});
route('POST', '/api/desk/broadcast', 'desk', ({ body }) => { const a = pushAlert({ ...validate(body, S.broadcast) }); db.save(); return [201, { id: a.id }]; });

function match(method, pathname) {
  const parts = pathname.split('/').filter(Boolean);
  for (const r of routes) {
    if (r.method !== method || r.parts.length !== parts.length) continue;
    const params = {}; let ok = true;
    r.parts.forEach((p, i) => { if (p[0] === ':') params[p.slice(1)] = decodeURIComponent(parts[i]); else if (p !== parts[i]) ok = false; });
    if (ok) return { route: r, params };
  }
  return null;
}
const pathExists = (pathname) => routes.some((r) => { const parts = pathname.split('/').filter(Boolean); return r.parts.length === parts.length && r.parts.every((p, i) => p[0] === ':' || p === parts[i]); });

module.exports = { match, pathExists, DESK_KEY, pushAlert };
