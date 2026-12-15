'use strict';
// Single API client. Every call here maps 1:1 to docs/API.md and server/routes.js.
const api = (() => {
  const KEY = 'samso.token';
  let token = localStorage.getItem(KEY) || '';

  class ApiError extends Error {
    constructor(status, error) { super(error.message || 'Request failed'); this.status = status; this.code = error.code; this.fields = error.fields || {}; }
  }

  async function req(method, path, body) {
    let res;
    try {
      res = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch { throw new ApiError(0, { code: 'offline', message: 'Cannot reach the SAMSO server. Is it still running?' }); }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new ApiError(res.status, json.error || {});
      if (res.status === 401 && token) { setToken(''); window.dispatchEvent(new Event('samso:signed-out')); }
      throw err;
    }
    return json;
  }
  const setToken = (t) => { token = t; t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); };

  return {
    ApiError, hasToken: () => !!token,
    login: async (b) => { const r = await req('POST', '/auth/login', b); setToken(r.token); return r; },
    logout: async () => { try { await req('POST', '/auth/logout'); } finally { setToken(''); } },
    me: () => req('GET', '/me'), updateMe: (b) => req('PATCH', '/me', b), deleteWellbeingData: () => req('DELETE', '/me/wellbeing-data'),
    home: () => req('GET', '/home'),
    createMindCheck: (b) => req('POST', '/mind-checks', b), mindChecks: () => req('GET', '/mind-checks'), mindTrend: () => req('GET', '/mind-checks/trend'),
    journal: () => req('GET', '/journal'), addJournal: (b) => req('POST', '/journal', b), deleteJournal: (id) => req('DELETE', '/journal/' + id),
    breathingPatterns: () => req('GET', '/breathing/patterns'), logBreathing: (b) => req('POST', '/breathing/sessions', b),
    createReport: (b) => req('POST', '/reports', b), reports: () => req('GET', '/reports'), report: (id) => req('GET', '/reports/' + id),
    createPermit: (b) => req('POST', '/permits', b), permits: () => req('GET', '/permits'), closePermit: (id) => req('POST', `/permits/${id}/close`),
    support: () => req('GET', '/support'), createSupportRequest: (b) => req('POST', '/support/requests', b), supportRequests: () => req('GET', '/support/requests'),
    resources: () => req('GET', '/resources'),
    alerts: () => req('GET', '/alerts'), readAlert: (id) => req('POST', `/alerts/${id}/read`), readAllAlerts: () => req('POST', '/alerts/read-all'),
    assessments: () => req('GET', '/assessments'), assessment: (key) => req('GET', '/assessments/' + key), submitAssessment: (key, answers) => req('POST', `/assessments/${key}/submit`, { answers }), assessmentResults: (key) => req('GET', '/assessment-results' + (key ? '?key=' + key : '')),
    calcBmi: (b) => req('POST', '/bmi', b), bmiHistory: () => req('GET', '/bmi'),
    activity: () => req('GET', '/activity'), performance: () => req('GET', '/performance'),
  };
})();
