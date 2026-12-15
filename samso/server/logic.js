'use strict';
// Risk scoring uses the 5x5 Psychosocial Risk Heat Map from the deck:
//   score = impact x likelihood ; Low 1-5, Medium 6-11, High 12-19, Extreme 20-25.

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function riskLevel(score) {
  if (score <= 5) return 'low';
  if (score <= 11) return 'medium';
  if (score <= 19) return 'high';
  return 'extreme';
}

function sleepPenalty(h) { return h >= 7 ? 1 : h >= 6 ? 2 : h >= 5 ? 3 : h >= 4 ? 4 : 5; }

// Mind Check: impact = stress (1-5). likelihood = avg(low mood, fatigue, poor sleep).
function scoreMindCheck({ mood, stress, fatigue, sleepHours }) {
  const impact = stress;
  const likelihood = clamp(Math.round(((6 - mood) + fatigue + sleepPenalty(sleepHours)) / 3), 1, 5);
  const riskScore = impact * likelihood;
  return { impact, likelihood, riskScore, riskLevel: riskLevel(riskScore) };
}

const GUIDANCE = {
  low: { stage: 'reinforce', headline: 'You\'re in a good place', actions: ['Keep your routine: sleep, breaks, movement.', 'Check in on a colleague today.', 'Write a line in your journal.'], showSupport: false },
  medium: { stage: 'recognize', headline: 'Early signs worth noticing', actions: ['Try a 2-minute breathing exercise.', 'Take your scheduled breaks; avoid skipping meals.', 'Tell your supervisor if workload feels heavy.'], showSupport: false },
  high: { stage: 'respond', headline: 'Your mind needs some support', actions: ['Talk to someone you trust today.', 'Ask your supervisor to adjust workload or tasks if possible.', 'Avoid safety-critical shortcuts. Pause and ask for a second check.', 'Counselling is free and confidential.'], showSupport: true },
  extreme: { stage: 'reach_out', headline: 'Please reach out for help now', actions: ['Call the EAP helpline: 01202672320 (24x7).', 'Tell your supervisor you need a break from critical tasks.', 'You are not alone. We are here for you.'], showSupport: true },
};
const guidanceFor = (level) => ({ level, ...GUIDANCE[level] });

const dayKey = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// consecutive days (ending today or yesterday) with at least one Mind Check
function streakDays(checks) {
  const days = new Set(checks.map((c) => dayKey(c.createdAt)));
  const d = new Date();
  if (!days.has(dayKey(d.toISOString()))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d.toISOString()))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

module.exports = { riskLevel, scoreMindCheck, guidanceFor, streakDays, dayKey, clamp };
