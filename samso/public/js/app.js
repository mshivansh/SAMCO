'use strict';
/* SAMSO mobile app - vanilla JS SPA, hash routed. All data comes through window.api (see api.js). */
const $screen = document.getElementById('screen'), $nav = document.getElementById('nav'), $toast = document.getElementById('toast');
const S = { user: null, unread: 0 };

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => (s === 'ppe' ? 'PPE' : String(s).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()));
const when = (iso) => { const d = new Date(iso), m = (Date.now() - d) / 60000; if (m < 1) return 'just now'; if (m < 60) return Math.floor(m) + ' min ago'; if (m < 1440) return Math.floor(m / 60) + ' h ago'; return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
const toast = (m) => { $toast.textContent = m; $toast.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => $toast.classList.remove('show'), 2600); };
const go = (h) => { location.hash = h; };
const pill = (level) => `<span class="pill ${level}">${esc(level)}</span>`;
const STATUS_PILL = { submitted: 'grey', in_review: 'blue', action_taken: 'green', closed: 'grey', pending: 'grey', approved: 'green', rejected: 'extreme', received: 'grey', contacted: 'green' };
const statusPill = (s) => `<span class="pill ${STATUS_PILL[s] || 'grey'}">${esc(cap(s))}</span>`;
const LEVEL_OF = (s) => (s <= 5 ? 'low' : s <= 11 ? 'medium' : s <= 19 ? 'high' : 'extreme'); // same thresholds as server/logic.js
const ICONS = { assessment: '🩺', bmi: '⚖️', hazard: '⚠️', observation: '✅', permit: '📋', mind_check: '🧠', journal: '📓', breathing: '🌬️', support: '🤝' };
const MOODS = ['😞', '😕', '😐', '🙂', '😄'];

function shell(title, body, { back = '#/' } = {}) {
  $screen.innerHTML = `<div class="topbar"><button aria-label="Back" onclick="${back === 'history' ? 'history.back()' : `location.hash='${back}'`}">‹</button><h1>${esc(title)}</h1></div>${body}`;
  $screen.scrollTop = 0;
}
const loading = () => { $screen.innerHTML = '<div class="loading">Loading…</div>'; };
const fatal = (e) => { $screen.innerHTML = `<div class="pad"><div class="card center"><h3>Something went wrong</h3><p class="muted">${esc(e.message)}</p><button class="btn" onclick="route()">Try again</button></div></div>`; };

function scale(name, labels, value) {
  return `<div class="scale" role="radiogroup">${labels.map((l, i) => `<label><input type="radio" name="${name}" value="${i + 1}" ${value === i + 1 ? 'checked' : ''}><span>${l.e || i + 1}${l.t ? `<small>${l.t}</small>` : ''}</span></label>`).join('')}</div><div class="err" data-err="${name}"></div>`;
}
const field = (label, name, inner) => `<label class="f">${label}</label>${inner}<div class="err" data-err="${name}"></div>`;
const options = (vals, sel) => vals.map((v) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(cap(v))}</option>`).join('');

// Collects a form into the JSON body the API expects. ints/bools/arrays declare non-string fields.
function collect(form, { ints = [], arrays = [], bools = [] } = {}) {
  const fd = new FormData(form), out = {};
  for (const k of new Set(fd.keys())) {
    if (arrays.includes(k)) { out[k] = fd.getAll(k); continue; }
    const v = fd.get(k);
    if (v === '') continue;
    out[k] = ints.includes(k) ? parseInt(v, 10) : v;
  }
  bools.forEach((b) => { out[b] = form.elements[b].checked; });
  arrays.forEach((a) => { if (!out[a]) out[a] = []; });
  return out;
}
function showErrors(form, e) {
  form.querySelectorAll('[data-err]').forEach((n) => (n.textContent = ''));
  const f = form.querySelector('.formerr'); if (f) f.remove();
  let placed = 0;
  for (const [k, msg] of Object.entries(e.fields || {})) { const n = form.querySelector(`[data-err="${k}"]`); if (n) { n.textContent = msg; placed++; } }
  if (!placed || e.code !== 'validation_failed') form.insertAdjacentHTML('afterbegin', `<div class="formerr">${esc(e.message)}</div>`);
  else form.querySelector('.err:not(:empty)')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
// wires a form: collect -> call -> onOk ; handles busy state + API errors uniformly
function wire(form, opts, call, onOk) {
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = form.querySelector('button[type=submit]'); btn && (btn.disabled = true);
    try { onOk(await call(collect(form, opts))); }
    catch (e) { if (e instanceof api.ApiError) showErrors(form, e); else throw e; }
    finally { btn && (btn.disabled = false); }
  });
}

// ---------- nav ----------
function renderNav(active) {
  const items = [['#/', '🏠', 'Home', 'home'], ['#/activity', '📈', 'My Activity', 'activity'], ['#/report', '+', 'Report', 'report'], ['#/alerts', '🔔', 'Alerts', 'alerts'], ['#/profile', '👤', 'Profile', 'profile']];
  $nav.hidden = false;
  $nav.innerHTML = items.map(([h, i, l, k]) => `<a href="${h}" class="${k === active ? 'on' : ''} ${k === 'report' ? 'plus' : ''}"><i>${i}</i>${l}${k === 'alerts' && S.unread ? `<span class="badge">${S.unread}</span>` : ''}</a>`).join('');
}

// ---------- screens ----------
const screens = {};

screens.login = () => {
  $nav.hidden = true;
  $screen.innerHTML = `<div class="hero" style="padding-bottom:28px"><div class="brand">${logo()}<div><h1>SAMSO</h1><small>SAFE MIND<br>SAFE OPERATION</small></div></div><h2>Welcome</h2><p>Your safety. Our priority.</p></div>
  <div class="pad"><form class="card" novalidate><h3>Sign in</h3>
  ${field('Employee ID', 'employeeId', '<input type="text" name="employeeId" autocomplete="username" placeholder="e.g. E12345" maxlength="20">')}
  ${field('Full name', 'name', '<input type="text" name="name" autocomplete="name" maxlength="60">')}
  ${field('Department <small>(optional)</small>', 'department', '<input type="text" name="department" maxlength="60" placeholder="e.g. Boiler Maintenance">')}
  ${field('Shift', 'shift', `<select name="shift">${options(['general', 'A', 'B', 'C'], 'general')}</select>`)}
  <p class="muted" style="font-size:12.5px">Your Mind Checks and journal are private to you. Safety Desk only sees anonymous totals.</p>
  <button class="btn green block" type="submit">Continue</button></form>${devBy()}</div>`;
  wire($screen.querySelector('form'), {}, (b) => api.login(b), (r) => { S.user = r.user; go('#/'); });
};
const devBy = (cls = '') => `<div class="dev ${cls}">Developed by <b>Fensso Tech LLP</b></div>`;
const logo = () => '<svg class="logo" viewBox="0 0 100 110"><path d="M50 6 12 20v30c0 25 17 43 38 52 21-9 38-27 38-52V20z" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M33 58l13 13 24-28" fill="none" stroke="#3DAE49" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>';

screens.home = async () => {
  const h = await api.home(); S.unread = h.unreadAlerts; renderNav('home');
  const tiles = [['#/report?type=observation', '✅', 'Safety Observations'], ['#/report?type=hazard', '⚠️', 'Report Hazard'], ['#/permits', '📋', 'Work Permits', h.counts.activePermits], ['#/resources', '📖', 'Safety Resources'], ['#/wellbeing', '🧠', 'Safe Mind Wellbeing'], ['#/performance', '🏆', 'Safety Performance']];
  $screen.innerHTML = `<div class="hero"><div class="brand">${logo()}<div><h1>SAMSO</h1><small>SAFE MIND<br>SAFE OPERATION</small></div></div><h2>${esc(h.greeting)}!</h2><p>Your safety. Our priority.</p></div>
  <div class="pull"><div class="card grid">${tiles.map(([href, i, l, n]) => `<a class="tile" href="${href}"><i>${i}</i>${l}${n ? `<b>${n}</b>` : ''}</a>`).join('')}</div></div>
  <div class="banner"><div style="flex:1"><h3>Safe Mind</h3><p>${h.checkedInToday ? `You've checked in today. ${h.streakDays}-day streak 🔥` : 'Stay focused. Stay positive. Stay safe.'}</p><a class="btn" href="${h.checkedInToday ? '#/wellbeing' : '#/mindcheck'}">${h.checkedInToday ? 'Open Safe Mind' : 'Do a Mind Check'}</a></div><div class="big">🧠</div></div>
  <h2 class="sec" style="margin-top:0">Today's Safety Message</h2><div class="card" style="margin:0 14px 14px"><div class="msg"><q>${esc(h.todayMessage.text)}</q><span class="ico">🛡️</span></div></div>
  ${h.counts.openReports ? `<a class="card row" style="margin:0 14px" href="#/activity"><span class="ic blue">📈</span><span class="t"><b>${h.counts.openReports} open report${h.counts.openReports > 1 ? 's' : ''}</b><small>Track their progress</small></span><span class="chev">›</span></a>` : ''}${devBy()}`;
};

screens.wellbeing = async () => {
  const [tr, h] = await Promise.all([api.mindTrend(), api.home()]);
  const max = 25, bar = (d) => d.maxRiskScore == null ? '<i style="height:4px;background:#dde5ee"></i>' : `<i style="height:${Math.max(8, d.maxRiskScore / max * 80)}px;background:var(--${LEVEL_OF(d.maxRiskScore)})"></i>`;
  const rows = [['#/mindcheck', '😊', 'Mind Check', 'Check in with your current mood'], ['#/breathing', '🌬️', 'Breathing Exercise', 'Relax your mind, reset your focus'], ['#/journal', '📓', 'Daily Journal', 'Write. Reflect. Stay mindful'], ['#/health', '🩺', 'Health Assessments & BMI', 'Mood, anxiety, fatigue and BMI checks'], ['#/support', '👥', 'Talk to Someone', "It's okay to talk. We're here for you."]];
  shell('Safe Mind Wellbeing', `<div class="pad"><div class="card center"><div style="font-size:54px">🧘</div><p style="margin:4px 0 0;font-size:16px">Take care of your mind,<br>so it can take care of your safety.</p></div>
  <h3 style="margin:4px 0 8px">Wellbeing Tools</h3><div class="card">${rows.map(([href, i, t, s], k) => `<a class="row" href="${href}"><span class="ic ${k % 2 ? 'blue' : ''}">${i}</span><span class="t"><b>${t}</b><small>${s}</small></span><span class="chev">›</span></a>`).join('')}</div>
  <div class="card"><h3>Your last 7 days <small class="muted">· 🔥 ${h.streakDays}-day streak</small></h3><div class="bars">${tr.days.map((d) => `<div>${bar(d)}${new Date(d.date + 'T12:00').toLocaleDateString(undefined, { weekday: 'narrow' })}</div>`).join('')}</div><p class="muted" style="font-size:12px;margin:8px 0 0">Bar height = highest risk score that day (1-25). Green low, red extreme.</p></div>
  <div class="card" style="background:var(--navy);color:#fff"><b style="font-size:17px">“Safety starts in the mind. Mind safe, Operation safe.”</b></div></div>`, { back: '#/' });
  renderNav('home');
};

screens.mindcheck = () => {
  shell('Mind Check', `<div class="pad"><form class="card" novalidate><p class="muted" style="margin-top:0">Takes 30 seconds. Private to you.</p>
  ${field('How is your mood?', 'mood', scale('mood', MOODS.map((e, i) => ({ e, t: ['Low', '', 'Okay', '', 'Great'][i] })), 4))}
  ${field('Stress level', 'stress', scale('stress', ['Calm', '', 'Some', '', 'High'].map((t) => ({ t })), 2))}
  ${field('Tiredness / fatigue', 'fatigue', scale('fatigue', ['Fresh', '', 'Some', '', 'Drained'].map((t) => ({ t })), 2))}
  <label class="f">Hours slept last night: <b id="sl">7</b> h</label><input type="range" name="sleepHours" min="0" max="12" value="7" oninput="sl.textContent=this.value"><div class="err" data-err="sleepHours"></div>
  <label class="f">Anything weighing on you? <small>(optional)</small></label><div class="chips">${[['workload', 'Workload'], ['shift', 'Shift work'], ['family', 'Family'], ['isolation', 'Feeling isolated'], ['safety', 'Safety worries'], ['health', 'Health'], ['other', 'Other']].map(([v, l]) => `<label><input type="checkbox" name="tags" value="${v}"><span>${l}</span></label>`).join('')}</div>
  ${field('Note <small>(optional)</small>', 'note', '<textarea name="note" maxlength="500" placeholder="Only you can see this"></textarea>')}
  <button class="btn green block" style="margin-top:14px" type="submit">Check in</button></form></div>`, { back: '#/wellbeing' });
  wire($screen.querySelector('form'), { ints: ['mood', 'stress', 'fatigue', 'sleepHours'], arrays: ['tags'] }, (b) => api.createMindCheck(b), (r) => mindResult(r));
};
function mindResult({ check, guidance, streakDays }) {
  const cells = []; for (let imp = 5; imp >= 1; imp--) for (let lik = 1; lik <= 5; lik++) { const s = imp * lik; cells.push(`<i class="${imp === check.impact && lik === check.likelihood ? 'me' : ''}" style="background:var(--${LEVEL_OF(s)})">${s}</i>`); }
  shell('Your result', `<div class="pad"><div class="card result"><div class="score">${check.riskScore}<small style="font-size:16px;color:var(--muted)"> / 25</small></div>${pill(check.riskLevel)}<h3>${esc(guidance.headline)}</h3>
  <div class="heat" aria-label="Risk heat map">${cells.join('')}</div><p class="muted" style="font-size:12px;margin:0">Stress (impact) × likelihood · based on mood, tiredness and sleep</p>
  <ul class="tips">${guidance.actions.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
  ${guidance.showSupport ? '<a class="btn green block" href="#/support">Talk to someone</a><div style="height:8px"></div>' : '<a class="btn green block" href="#/breathing">Try a breathing exercise</a><div style="height:8px"></div>'}
  <a class="btn ghost block" href="#/wellbeing">Done</a>${streakDays > 1 ? `<p class="muted">🔥 ${streakDays}-day check-in streak</p>` : ''}</div></div>`, { back: '#/wellbeing' });
}

screens.breathing = async () => {
  const { patterns } = await api.breathingPatterns();
  let pat = patterns[0], mins = 1, timer = null, started = 0;
  const stop = (log) => { clearInterval(timer); timer = null; const el = Math.round((Date.now() - started) / 1000); if (log && el >= 10) api.logBreathing({ pattern: pat.key, durationSec: Math.min(el, 1800) }).then((r) => toast(`Session saved (${el >= 60 ? Math.floor(el / 60) + ' min ' + (el % 60) + 's' : el + 's'}) · ${r.totals.sessions} total`)).catch(() => {}); };
  window.addEventListener('hashchange', () => timer && stop(false), { once: true });
  const draw = () => {
    shell('Breathing Exercise', `<div class="pad"><div class="card"><div class="breath"><div class="orb" id="orb">Ready</div><p class="muted" id="bt" style="margin:16px 0 0">${esc(pat.description)}</p></div>
    <label class="f">Pattern</label><select id="pat">${patterns.map((p) => `<option value="${p.key}" ${p.key === pat.key ? 'selected' : ''}>${p.name} (${p.inhale}-${p.hold1}-${p.exhale}-${p.hold2})</option>`).join('')}</select>
    <label class="f">Length</label><div class="seg" id="dur">${[1, 2, 5].map((m) => `<button type="button" data-m="${m}" class="${m === mins ? 'on' : ''}">${m} min</button>`).join('')}</div>
    <button class="btn green block" style="margin-top:12px" id="go">Start</button></div></div>`, { back: '#/wellbeing' });
    document.getElementById('pat').onchange = (e) => { pat = patterns.find((p) => p.key === e.target.value); document.getElementById('bt').textContent = pat.description; };
    document.querySelectorAll('#dur button').forEach((b) => (b.onclick = () => { mins = +b.dataset.m; document.querySelectorAll('#dur button').forEach((x) => x.classList.toggle('on', x === b)); }));
    document.getElementById('go').onclick = run;
  };
  function run() {
    const orb = document.getElementById('orb'), bt = document.getElementById('bt'), go = document.getElementById('go');
    if (timer) { stop(true); go.textContent = 'Start'; orb.textContent = 'Ready'; orb.style.transform = ''; return; }
    const phases = [['Breathe in', pat.inhale, 1.35], ['Hold', pat.hold1, 1.35], ['Breathe out', pat.exhale, 1], ['Hold', pat.hold2, 1]].filter((p) => p[1] > 0);
    const cycle = phases.reduce((s, p) => s + p[1], 0); started = Date.now(); go.textContent = 'Stop';
    let lastPhase = -1;
    timer = setInterval(() => {
      const el = (Date.now() - started) / 1000;
      if (el >= mins * 60) { stop(true); toast('Well done. Session complete 🌿'); return draw(); }
      let t = el % cycle, i = 0; while (t >= phases[i][1]) { t -= phases[i][1]; i++; }
      if (i !== lastPhase) { lastPhase = i; orb.textContent = phases[i][0]; orb.style.transitionDuration = phases[i][1] + 's'; orb.style.transform = `scale(${phases[i][2]})`; }
      bt.textContent = `${Math.ceil(mins * 60 - el)}s left`;
    }, 200);
  }
  draw();
};

screens.journal = async () => {
  const { entries } = await api.journal();
  shell('Daily Journal', `<div class="pad"><form class="card" novalidate><h3>Write. Reflect.</h3>
  ${field('Title <small>(optional)</small>', 'title', '<input type="text" name="title" maxlength="80">')}
  ${field('What\'s on your mind?', 'body', '<textarea name="body" maxlength="5000" placeholder="Only you can see this"></textarea>')}
  <label class="f">Mood <small>(optional)</small></label>${scale('mood', MOODS.map((e) => ({ e })))}
  <button class="btn green block" style="margin-top:12px" type="submit">Save entry</button></form>
  <h3>Past entries</h3>${entries.length ? entries.map((j) => `<div class="card"><div style="display:flex;justify-content:space-between"><b>${esc(j.title || 'Untitled')} ${j.mood ? MOODS[j.mood - 1] : ''}</b><small class="muted">${when(j.createdAt)}</small></div><p style="white-space:pre-wrap;margin:8px 0">${esc(j.body)}</p><button class="btn danger sm" data-del="${j.id}">Delete</button></div>`).join('') : '<div class="empty">No entries yet</div>'}</div>`, { back: '#/wellbeing' });
  wire($screen.querySelector('form'), { ints: ['mood'] }, (b) => api.addJournal(b), () => { toast('Saved'); screens.journal(); });
  $screen.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { if (confirm('Delete this entry?')) { await api.deleteJournal(b.dataset.del); toast('Deleted'); screens.journal(); } }));
};

screens.support = async () => {
  const [{ helplines, mhfa }, { requests }, me] = await Promise.all([api.support(), api.supportRequests(), api.me()]);
  shell('Talk to Someone', `<div class="pad"><div class="card"><h3>Call now · free & confidential</h3>${helplines.map((l) => `<a class="call" href="tel:${l.number.replace(/[^0-9+]/g, '')}"><span style="font-size:24px">📞</span><span><b>${esc(l.name)}</b><small>${esc(l.hours)} · ${esc(l.description)}</small></span><span class="num">${esc(l.number)}</span></a>`).join('')}</div>
  <form class="card" novalidate><h3>Ask someone to reach out</h3>
  ${field('Who would you like to talk to?', 'channel', `<select name="channel"><option value="counsellor">A counsellor</option><option value="callback">Call me back</option><option value="peer">A peer supporter</option></select>`)}
  ${field('How soon?', 'urgency', `<select name="urgency"><option value="routine">Whenever possible</option><option value="soon">Within a day</option><option value="urgent">Urgent</option></select>`)}
  ${field('Phone', 'phone', `<input type="tel" name="phone" value="${esc(me.user.phone)}" placeholder="Needed for a call back">`)}
  ${field('Anything we should know? <small>(optional)</small>', 'note', '<textarea name="note" maxlength="500"></textarea>')}
  <button class="btn green block" style="margin-top:12px" type="submit">Send request</button></form>
  ${requests.length ? `<div class="card"><h3>Your requests</h3>${requests.map((r) => `<div class="row"><span class="t"><b>${cap(r.channel)}</b><small>${cap(r.urgency)} · ${when(r.createdAt)}</small></span>${statusPill(r.status)}</div>`).join('')}</div>` : ''}
  <div class="card"><h3>Supporting a colleague? (MHFA)</h3>${mhfa.map((m) => `<div class="row"><span class="ic blue">${m.step}</span><span class="t"><b>${esc(m.title)}</b><small style="white-space:normal">${esc(m.text)}</small></span></div>`).join('')}</div></div>`, { back: '#/wellbeing' });
  wire($screen.querySelector('form'), {}, (b) => api.createSupportRequest(b), () => { toast('Request sent. Someone will reach out 💚'); screens.support(); });
};

screens.report = (_, q) => {
  let type = q.get('type') === 'observation' ? 'observation' : 'hazard';
  const draw = () => {
    shell('Report', `<div class="pad"><div class="seg"><button type="button" data-t="hazard" class="${type === 'hazard' ? 'on' : ''}">⚠️ Hazard</button><button type="button" data-t="observation" class="${type === 'observation' ? 'on' : ''}">✅ Observation</button></div>
    <form class="card" novalidate><input type="hidden" name="type" value="${type}">
    ${type === 'observation' ? field('What did you see?', 'observationKind', `<div class="chips"><label><input type="radio" name="observationKind" value="safe" checked><span>👍 Safe behaviour</span></label><label><input type="radio" name="observationKind" value="at_risk"><span>⚠️ At-risk behaviour</span></label></div>`) : ''}
    ${field('Title', 'title', '<input type="text" name="title" maxlength="100" placeholder="Short summary">')}
    ${field('Description', 'description', '<textarea name="description" maxlength="1000" placeholder="What happened / what did you notice?"></textarea>')}
    ${field('Category', 'category', `<select name="category">${options(['physical', 'electrical', 'fire', 'chemical', 'ergonomic', 'psychosocial', 'housekeeping', 'other'], 'physical')}</select>`)}
    ${field('Location', 'location', '<input type="text" name="location" maxlength="100" placeholder="e.g. Unit 2 / Pump house">')}
    ${type === 'hazard' ? `${field('How serious could it be?', 'severity', scale('severity', ['Minor', '', 'Moderate', '', 'Severe'].map((t) => ({ t })), 3))}${field('How likely is it?', 'likelihood', scale('likelihood', ['Rare', '', 'Possible', '', 'Certain'].map((t) => ({ t })), 3))}<p id="rk" class="muted"></p>` : ''}
    <label class="f" style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="anonymous"> Submit anonymously</label>
    <button class="btn green block" style="margin-top:12px" type="submit">Submit</button></form></div>`, { back: '#/' });
    renderNav('report');
    $screen.querySelectorAll('.seg [data-t]').forEach((b) => (b.onclick = () => { type = b.dataset.t; draw(); }));
    const form = $screen.querySelector('form'), rk = document.getElementById('rk');
    if (rk) { const upd = () => { const s = (+form.elements.severity.value || 3) * (+form.elements.likelihood.value || 3); rk.innerHTML = `Estimated risk: ${s} ${pill(LEVEL_OF(s))}`; }; form.addEventListener('change', upd); upd(); }
    wire(form, { ints: ['severity', 'likelihood'], bools: ['anonymous'] }, (b) => api.createReport(b), (r) => { toast('Thank you for speaking up 🛡️'); go('#/report/' + r.report.id); });
  };
  draw();
};

screens.reportDetail = async (id) => {
  const { report: r } = await api.report(id); const order = ['submitted', 'in_review', 'action_taken', 'closed'], at = order.indexOf(r.status);
  shell(r.type === 'hazard' ? 'Hazard report' : 'Observation', `<div class="pad"><div class="card"><h3>${esc(r.title)}</h3><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${statusPill(r.status)} ${r.type === 'hazard' ? pill(r.riskLevel) : `<span class="pill ${r.observationKind === 'safe' ? 'green' : 'high'}">${r.observationKind === 'safe' ? 'Safe behaviour' : 'At-risk behaviour'}</span>`} <span class="pill grey">${cap(r.category)}</span></div>
  <div class="steps">${order.map((s, i) => `<div class="${i <= at ? 'done' : ''}">${cap(s).replace('Action taken', 'Action')}</div>`).join('')}</div>
  <p style="white-space:pre-wrap">${esc(r.description)}</p><p class="muted">📍 ${esc(r.location)}${r.type === 'hazard' ? ` · severity ${r.severity} × likelihood ${r.likelihood} = ${r.riskScore}` : ''}<br>${r.anonymous ? 'Submitted anonymously · ' : ''}${when(r.createdAt)}</p></div>
  ${r.deskResponse ? `<div class="card" style="background:var(--green-bg)"><b>Safety Desk response</b><p style="margin:6px 0 0">${esc(r.deskResponse)}</p></div>` : '<p class="muted center">Waiting for the Safety Desk to review.</p>'}</div>`, { back: '#/activity' });
  renderNav('activity');
};

screens.activity = async () => {
  const { items } = await api.activity();
  $screen.innerHTML = `<div class="topbar"><h1 style="padding:0">My Activity</h1></div><div class="pad">${items.length ? `<div class="card">${items.map((i) => `<a class="row" href="${i.link}"><span class="ic">${ICONS[i.kind] || '•'}</span><span class="t"><b>${esc(i.title)}</b><small>${esc(i.subtitle)}</small></span><small class="muted">${when(i.createdAt)}</small></a>`).join('')}</div>` : '<div class="empty">Nothing yet.<br>Do a Mind Check or file a report to get started.</div>'}</div>`;
  renderNav('activity');
};

screens.permits = async () => {
  const { permits } = await api.permits(), TYPES = ['hot_work', 'confined_space', 'electrical', 'work_at_height', 'excavation', 'general'];
  const local = (ms) => { const d = new Date(Date.now() + ms - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
  shell('Work Permits', `<div class="pad">${permits.length ? permits.map((p) => `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><b>${cap(p.type)}</b>${statusPill(p.status)}</div><p style="margin:6px 0">${esc(p.description)}</p><small class="muted">📍 ${esc(p.area)}<br>${new Date(p.startAt).toLocaleString()} → ${new Date(p.endAt).toLocaleString()}<br>${p.precautions.map(cap).join(' · ') || 'No precautions listed'}</small>${p.deskResponse ? `<p style="background:var(--green-bg);padding:8px;border-radius:8px;margin:8px 0 0">${esc(p.deskResponse)}</p>` : ''}${p.status === 'pending' || p.status === 'approved' ? `<div style="margin-top:8px"><button class="btn ghost sm" data-close="${p.id}">Close permit</button></div>` : ''}</div>`).join('') : ''}
  <form class="card" novalidate><h3>Request a new permit</h3>
  ${field('Type', 'type', `<select name="type">${options(TYPES, 'general')}</select>`)}
  ${field('Area', 'area', '<input type="text" name="area" maxlength="100" placeholder="e.g. Mill bay 3">')}
  ${field('Work description', 'description', '<textarea name="description" maxlength="500"></textarea>')}
  ${field('Start', 'startAt', `<input type="datetime-local" name="startAt" value="${local(3600e3)}">`)}
  ${field('End', 'endAt', `<input type="datetime-local" name="endAt" value="${local(3 * 3600e3)}">`)}
  <label class="f">Precautions</label><div class="chips">${[['ppe', 'PPE'], ['isolation', 'Isolation'], ['fire_watch', 'Fire watch'], ['gas_test', 'Gas test'], ['barricade', 'Barricade'], ['buddy', 'Buddy system']].map(([v, l]) => `<label><input type="checkbox" name="precautions" value="${v}"><span>${l}</span></label>`).join('')}</div>
  <button class="btn green block" style="margin-top:12px" type="submit">Request permit</button></form></div>`, { back: '#/' });
  const form = $screen.querySelector('form');
  wire(form, { arrays: ['precautions'] }, (b) => { for (const n of ['startAt', 'endAt']) if (b[n]) b[n] = new Date(b[n]).toISOString(); return api.createPermit(b); }, () => { toast('Permit requested'); screens.permits(); });
  $screen.querySelectorAll('[data-close]').forEach((b) => (b.onclick = async () => { await api.closePermit(b.dataset.close); toast('Permit closed'); screens.permits(); }));
};

screens.resources = async () => {
  const r = await api.resources();
  shell('Safety Resources', `<div class="pad"><div class="card"><h3>The 5 R's of wellbeing</h3>${r.framework.map((f) => `<details><summary>${f.step}. ${esc(f.title)} <small class="muted">· ${esc(f.subtitle)}</small></summary><ul>${f.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul><b style="color:var(--green)">${esc(f.message)}</b></details>`).join('')}</div>
  <div class="card"><h3>Warning signs in a colleague</h3>${r.warningSigns.map((w) => `<details><summary>${esc(w.title)}</summary><ul>${w.signs.map((s) => `<li>${esc(s)}</li>`).join('')}</ul><b>What you can do:</b> ${esc(w.action)}</details>`).join('')}</div>
  <div class="card"><h3>Helplines</h3>${r.helplines.map((l) => `<a class="call" href="tel:${l.number.replace(/[^0-9+]/g, '')}"><span style="font-size:22px">📞</span><span><b>${esc(l.name)}</b><small>${esc(l.hours)}</small></span><span class="num">${esc(l.number)}</span></a>`).join('')}</div></div>`, { back: '#/' });
};

screens.performance = async () => {
  const p = await api.performance(), st = p.stats;
  shell('Safety Performance', `<div class="pad"><div class="card center"><div style="font-size:44px">🏆</div><h2 style="margin:0">${esc(p.level)}</h2><p class="muted" style="margin:4px 0 0">${p.points} points${p.nextLevel ? ` · ${p.nextLevel.pointsNeeded} to ${esc(p.nextLevel.name)}` : ' · top level!'} · 🔥 ${p.streakDays}-day streak</p></div>
  <div class="card"><div class="kpis">${[[st.hazardsReported, 'Hazards'], [st.observations, 'Observations'], [st.permits, 'Permits'], [st.mindChecks, 'Mind Checks'], [st.journalEntries, 'Journal'], [st.breathingMinutes, 'Breathing min'], [st.assessments, 'Assessments'], [st.bmiChecks, 'BMI checks']].map(([n, l]) => `<div class="kpi"><b>${n}</b><small>${l}</small></div>`).join('')}</div></div>
  <div class="card"><h3>Badges</h3><div class="badge-row">${p.badges.map((b) => `<div class="bdg ${b.earned ? 'on' : ''}">${b.earned ? '🏅' : '🔒'} ${esc(b.label)}</div>`).join('')}</div></div></div>`, { back: '#/' });
};

screens.alerts = async () => {
  const { alerts, unread } = await api.alerts(); S.unread = unread;
  const col = { info: 'blue', warning: 'high', critical: 'extreme' };
  $screen.innerHTML = `<div class="topbar"><h1 style="padding:0">Alerts</h1></div><div class="pad">${unread ? '<button class="btn ghost sm" id="all" style="margin-bottom:10px">Mark all read</button>' : ''}${alerts.length ? `<div class="card">${alerts.map((a) => `<a class="row ${a.read ? '' : 'unread'}" href="${a.link || '#/alerts'}" data-a="${a.id}"><span class="ic ${a.level === 'info' ? 'blue' : ''}">${a.level === 'critical' ? '🚨' : a.level === 'warning' ? '⚠️' : '🔔'}</span><span class="t"><b>${esc(a.title)} ${a.read ? '' : `<span class="pill ${col[a.level]}">new</span>`}</b><small style="white-space:normal">${esc(a.body)}</small></span><small class="muted">${when(a.createdAt)}</small></a>`).join('')}</div>` : '<div class="empty">No alerts</div>'}</div>`;
  renderNav('alerts');
  $screen.querySelectorAll('[data-a]').forEach((n) => n.addEventListener('click', () => api.readAlert(n.dataset.a).catch(() => {})));
  document.getElementById('all')?.addEventListener('click', async () => { await api.readAllAlerts(); screens.alerts(); });
};

screens.profile = async () => {
  const { user: u } = await api.me(); S.user = u;
  $screen.innerHTML = `<div class="topbar"><h1 style="padding:0">Profile</h1></div><div class="pad"><div class="card center"><div style="font-size:46px">👷</div><h3 style="margin:4px 0">${esc(u.name)}</h3><span class="muted">${esc(u.employeeId)}</span></div>
  <form class="card" novalidate><h3>My details</h3>${field('Name', 'name', `<input type="text" name="name" value="${esc(u.name)}" maxlength="60">`)}${field('Department', 'department', `<input type="text" name="department" value="${esc(u.department)}" maxlength="60">`)}${field('Shift', 'shift', `<select name="shift">${options(['general', 'A', 'B', 'C'], u.shift)}</select>`)}${field('Phone', 'phone', `<input type="tel" name="phone" value="${esc(u.phone)}">`)}<button class="btn green block" style="margin-top:12px" type="submit">Save</button></form>
  <div class="card"><a class="row" href="#/performance"><span class="ic">🏆</span><span class="t"><b>Safety Performance</b></span><span class="chev">›</span></a><a class="row" href="#/resources"><span class="ic blue">📖</span><span class="t"><b>Safety Resources</b></span><span class="chev">›</span></a></div>
  <button class="btn danger block" id="wipe" style="margin-bottom:10px">Delete my wellbeing data</button><button class="btn ghost block" id="out">Sign out</button>${devBy()}<div class="dev">SAMSO · Safe Mind, Safe Operation</div></div>`;
  renderNav('profile');
  wire($screen.querySelector('form'), {}, (b) => api.updateMe(b), () => toast('Profile saved'));
  document.getElementById('wipe').onclick = async () => { if (confirm('Delete all your Mind Checks, journal entries, breathing logs and support requests? This cannot be undone.')) { const r = await api.deleteWellbeingData(); toast(`Deleted ${Object.values(r.deleted).reduce((a, b) => a + b, 0)} items`); } };
  document.getElementById('out').onclick = async () => { await api.logout(); S.user = null; go('#/login'); };
};


// ---------- health: assessments + BMI ----------
screens.health = async () => {
  const [{ assessments }, { results }] = await Promise.all([api.assessments(), api.bmiHistory()]);
  const b = results[0];
  shell('Health Checks', `<div class="pad"><p class="muted" style="margin-top:0">Quick, private screening checks. They are not a diagnosis.</p>
  ${[['mind', '🧠 Mind & wellbeing'], ['body', '💪 Body & lifestyle']].map(([c, t]) => `<h3 style="margin:14px 0 8px">${t}</h3><div class="card">${assessments.filter((a) => a.category === c).map((a) => `<a class="row" href="#/assessment/${a.key}"><span class="ic">${a.icon}</span><span class="t"><b>${esc(a.title)}</b><small>${a.questionCount} questions · ~${a.minutes} min${a.lastResult ? ` · last: ${esc(a.lastResult.label)}` : ''}</small></span>${a.lastResult ? pill(a.lastResult.level) : '<span class="chev">›</span>'}</a>`).join('')}</div>`).join('')}
  <h3 style="margin:14px 0 8px">⚖️ Weight</h3><a class="card row" href="#/bmi" style="display:flex"><span class="ic blue">⚖️</span><span class="t"><b>BMI Calculator</b><small>${b ? `Last: ${b.bmi} · ${esc(b.label)}` : 'Check your weight status and get tailored advice'}</small></span>${b ? pill(b.level) : '<span class="chev">›</span>'}</a></div>`, { back: '#/wellbeing' });
};

screens.assessment = async (key) => {
  const { assessment: a } = await api.assessment(key), total = a.questions.length;
  shell(a.title, `<div class="pad"><form class="card" novalidate><p style="margin-top:0">${esc(a.intro)}</p><div class="prog"><i id="pg"></i></div>
  ${a.questions.map((q) => `<div class="q"><p><span class="n">${q.id}/${total}</span> ${esc(q.text)}</p><div class="opts">${q.options.map((o, oi) => `<label><input type="radio" name="q${q.id}" value="${o.value}" data-i="${oi}"><span>${esc(o.label)}</span></label>`).join('')}</div></div>`).join('')}
  <div class="err" id="aerr"></div><button class="btn green block" type="submit">See my result</button><p class="disc">${esc(a.disclaimer)}</p></form></div>`, { back: '#/health' });
  const form = $screen.querySelector('form'), pg = document.getElementById('pg');
  const answered = () => a.questions.filter((q) => form.querySelector(`input[name=q${q.id}]:checked`)).length;
  form.addEventListener('change', () => (pg.style.width = (answered() / total) * 100 + '%'));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const left = total - answered(); if (left) { document.getElementById('aerr').textContent = `Please answer all questions (${left} left)`; return; }
    const answers = a.questions.map((q) => parseInt(form.querySelector(`input[name=q${q.id}]:checked`).value, 10));
    const btn = form.querySelector('button'); btn.disabled = true;
    try { assessmentResult((await api.submitAssessment(key, answers)).result, a.disclaimer); } catch (e) { btn.disabled = false; document.getElementById('aerr').textContent = e.message; }
  });
};
function assessmentResult(r, disclaimer) {
  shell(r.title, `<div class="pad"><div class="card result"><div class="score">${r.score}<small style="font-size:16px;color:var(--muted)"> / ${r.max}</small></div>${pill(r.level)}<h3 style="margin:4px 0">${esc(r.label)}</h3></div>
  ${r.flagged ? '<div class="card" style="background:#fdecea"><b>You mentioned thoughts of harming yourself.</b><p style="margin:6px 0 0">You are not alone. Please call EAP <a href="tel:01202672320">01202672320</a> (24x7) or Tele-MANAS <a href="tel:14416">14416</a> today.</p></div>' : ''}
  <div class="card"><h3>${r.level === 'low' ? '💚 What this means for your health' : '⚠️ What this can mean for your health'}</h3><ul class="harm">${r.harms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
  <div class="card"><h3>✅ What you can do</h3><ul class="harm">${r.actions.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
  ${r.showSupport ? '<a class="btn green block" href="#/support">Talk to someone</a><div style="height:8px"></div>' : ''}<a class="btn ghost block" href="#/health">Back to Health Checks</a><p class="disc center">${esc(disclaimer)}</p></div>`, { back: '#/health' });
}

screens.bmi = async () => {
  const { results } = await api.bmiHistory(), last = results[0];
  shell('BMI Calculator', `<div class="pad"><form class="card" novalidate><h3>Check your BMI</h3>
  ${field('Height (cm)', 'heightCm', `<input type="text" inputmode="decimal" name="heightCm" placeholder="e.g. 170" value="${last ? last.heightCm : ''}">`)}
  ${field('Weight (kg)', 'weightKg', '<input type="text" inputmode="decimal" name="weightKg" placeholder="e.g. 68">')}
  <button class="btn green block" style="margin-top:12px" type="submit">Calculate</button><p class="disc">Uses Asia-Pacific cut-offs for Indian adults. BMI is a guide, not a diagnosis.</p></form><div id="out"></div>
  ${results.length ? `<div class="card"><h3>History</h3>${results.map((b) => `<div class="row"><span class="t"><b>BMI ${b.bmi}</b><small>${b.weightKg} kg · ${b.heightCm} cm · ${when(b.createdAt)}</small></span>${pill(b.level)}</div>`).join('')}</div>` : ''}</div>`, { back: '#/health' });
  const form = $screen.querySelector('form');
  const show = (b) => {
    const pos = Math.max(0, Math.min(100, ((b.bmi - 15) / 20) * 100)), d = b.kgToHealthy;
    document.getElementById('out').innerHTML = `<div class="card result"><div class="bmi">${b.bmi}</div>${pill(b.level)}<h3 style="margin:4px 0">${esc(b.label)}</h3>
    <div class="bmibar"><i style="left:${pos}%"></i></div><div class="bmiscale"><span>15</span><span>18.5</span><span>23</span><span>25</span><span>30</span><span>35</span></div>
    <p>Healthy range for your height: <b>${b.healthyMinKg}-${b.healthyMaxKg} kg</b>${d ? `<br>${d < 0 ? `About <b>${Math.abs(d)} kg</b> to lose` : `About <b>${d} kg</b> to gain`} to reach it.` : '<br>You are within it 🎉'}</p></div>
    <div class="card"><h3>⚠️ Health risks at this BMI</h3><ul class="harm">${b.harms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div class="card"><h3>✅ What you can do</h3><ul class="harm">${b.actions.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    document.getElementById('out').scrollIntoView({ behavior: 'smooth' });
  };
  wire(form, {}, (b) => { const n = (v) => (v === undefined ? undefined : parseFloat(v)); return api.calcBmi({ heightCm: n(b.heightCm), weightKg: n(b.weightKg) }); }, (r) => show(r.result));
};

// ---------- router ----------
const NAV_FOR = { home: 'home', wellbeing: 'home', mindcheck: 'home', breathing: 'home', journal: 'home', support: 'home', resources: 'home', permits: 'home', performance: 'home', health: 'home', bmi: 'home', assessment: 'home' };
async function route() {
  const [, path = '', qs = ''] = location.hash.match(/^#\/?([^?]*)\??(.*)$/) || [];
  const seg = path.split('/'), name = seg[0] || 'home';
  if (!api.hasToken() && name !== 'login') return go('#/login');
  if (api.hasToken() && name === 'login') return go('#/');
  try {
    if (name === 'login') return screens.login();
    loading();
    if (name === 'report' && seg[1]) return await screens.reportDetail(seg[1]);
    if (name === 'assessment' && seg[1]) return await screens.assessment(seg[1]);
    if (!screens[name]) return go('#/');
    await screens[name](undefined, new URLSearchParams(qs));
    if (NAV_FOR[name]) renderNav('home');
    if (name === 'mindcheck' || name === 'breathing' || name === 'journal' || name === 'support') $nav.hidden = false;
  } catch (e) { if (e.status !== 401) fatal(e); }
}
window.addEventListener('hashchange', route);
window.addEventListener('samso:signed-out', () => go('#/login'));
window.route = route;
route();
