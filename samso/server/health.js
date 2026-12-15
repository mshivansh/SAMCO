'use strict';
// Health assessments + BMI. Screening tools only, not a diagnosis.
// PHQ-9 and GAD-7 are public-domain instruments. The fatigue/sleep check is SAMSO's own.

const FREQ = [
  { value: 0, label: 'Not at all' }, { value: 1, label: 'Several days' },
  { value: 2, label: 'More than half the days' }, { value: 3, label: 'Nearly every day' },
];

const ASSESSMENTS = {
  phq9: {
    key: 'phq9', category: 'mind', title: 'Mood check (PHQ-9)', minutes: 3, icon: '😔',
    description: 'Screens for low mood and depression symptoms.',
    intro: 'Over the last 2 weeks, how often have you been bothered by the following problems?',
    options: FREQ,
    questions: ['Little interest or pleasure in doing things', 'Feeling down, depressed or hopeless', 'Trouble falling or staying asleep, or sleeping too much', 'Feeling tired or having little energy', 'Poor appetite or overeating', 'Feeling bad about yourself, or that you are a failure or have let yourself or your family down', 'Trouble concentrating on things, such as reading or watching TV', 'Moving or speaking so slowly that others noticed, or being unusually restless', 'Thoughts that you would be better off dead, or of hurting yourself in some way'],
    bands: [[4, 'Minimal', 'low'], [9, 'Mild', 'medium'], [14, 'Moderate', 'high'], [19, 'Moderately severe', 'high'], [27, 'Severe', 'extreme']],
    harms: {
      low: ['Symptoms are minimal. Little current impact on health or work.'],
      medium: ['Low mood can quietly reduce energy, sleep quality and concentration.', 'Left alone it may grow into a longer-lasting low mood.'],
      high: ['Can affect concentration, memory and decision-making, raising the chance of errors on the job.', 'Often disturbs sleep and appetite, and is linked with higher absenteeism.', 'Raises long-term risk of heart disease, diabetes and burnout if untreated.'],
      extreme: ['Can seriously impair judgment, safety awareness and daily functioning.', 'Carries a risk of self-harm and needs professional care soon.'],
    },
    actions: {
      low: ['Keep your routine: sleep, meals, movement and time with people you like.', 'Re-check in a month or if things change.'],
      medium: ['Walk for 20-30 minutes most days and keep a regular sleep time.', 'Talk to a friend, family member or colleague about how you feel.', 'Write in your Daily Journal and re-take this check in 2 weeks.'],
      high: ['Book a visit with the Ahwahan Wellness Centre / Medical Department or a counsellor this week.', 'Call the EAP helpline (01202672320, 24x7) to talk confidentially.', 'Ask your supervisor about temporary workload adjustment and avoid safety-critical shortcuts.', 'Limit alcohol and keep a steady sleep routine.'],
      extreme: ['Please speak to a doctor or counsellor within the next few days. Call the EAP helpline now: 01202672320 (24x7) or Tele-MANAS 14416.', 'Tell someone you trust how you are feeling today.', 'Ask for a break from safety-critical tasks until you have support.'],
    },
    flagItem: 8, // any answer > 0 on item 9 triggers urgent guidance
  },
  gad7: {
    key: 'gad7', category: 'mind', title: 'Anxiety check (GAD-7)', minutes: 2, icon: '😟',
    description: 'Screens for anxiety and constant worry.',
    intro: 'Over the last 2 weeks, how often have you been bothered by the following problems?',
    options: FREQ,
    questions: ['Feeling nervous, anxious or on edge', 'Not being able to stop or control worrying', 'Worrying too much about different things', 'Trouble relaxing', 'Being so restless that it is hard to sit still', 'Becoming easily annoyed or irritable', 'Feeling afraid, as if something awful might happen'],
    bands: [[4, 'Minimal', 'low'], [9, 'Mild', 'medium'], [14, 'Moderate', 'high'], [21, 'Severe', 'extreme']],
    harms: {
      low: ['Anxiety is minimal. No notable impact.'],
      medium: ['Ongoing worry can cause muscle tension, headaches and poor sleep.', 'Can make it harder to concentrate on detailed work.'],
      high: ['Linked with high blood pressure, digestive problems and disturbed sleep.', 'Can narrow attention and slow reactions, which matters in high-alert plant environments.', 'Often leads to irritability and conflict with colleagues and family.'],
      extreme: ['Can cause panic, severe sleep loss and exhaustion, and strongly affect safe work.', 'Needs professional assessment soon.'],
    },
    actions: {
      low: ['Keep up healthy habits. Try a breathing exercise when stressed.'],
      medium: ['Practise the Breathing Exercise for 2-5 minutes daily.', 'Cut back on tea/coffee after afternoon and limit late-night screens.', 'Break big worries into small steps and share them with someone.'],
      high: ['Speak with a counsellor (EAP 01202672320) or the Medical Department this week.', 'Use box breathing before critical tasks and take scheduled breaks.', 'Regular exercise and fixed sleep timing help; avoid alcohol to cope.'],
      extreme: ['Please see a doctor or counsellor soon. Call EAP 01202672320 (24x7) or Tele-MANAS 14416 now if you feel overwhelmed.', 'Tell your supervisor you need support and a pause from critical tasks.'],
    },
  },
  fatigue: {
    key: 'fatigue', category: 'mind', title: 'Fatigue & sleep check', minutes: 2, icon: '😴',
    description: 'For shift workers: how tired and sleep-deprived are you?',
    intro: 'Over the last 2 weeks, how often did the following happen?',
    options: [{ value: 0, label: 'Never' }, { value: 1, label: 'Sometimes' }, { value: 2, label: 'Often' }, { value: 3, label: 'Almost always' }],
    questions: ['I had trouble falling asleep or staying asleep', 'I woke up feeling unrefreshed', 'I felt drowsy or nodded off during work or while driving', 'I had trouble concentrating on tasks', 'I slept fewer than 6 hours on most nights', 'I needed extra tea, coffee or energy drinks to stay alert'],
    bands: [[4, 'Low fatigue', 'low'], [9, 'Moderate fatigue', 'medium'], [14, 'High fatigue', 'high'], [18, 'Severe fatigue', 'extreme']],
    harms: {
      low: ['Your sleep and alertness look healthy.'],
      medium: ['Reduced alertness and slower reactions, especially in night hours.', 'Builds up "sleep debt" that weakens immunity and mood.'],
      high: ['Fatigue impairs attention much like alcohol does and increases errors and near-misses.', 'Raises risk of microsleeps, accidents while commuting, high blood pressure and weight gain.'],
      extreme: ['Dangerous for safety-critical work and driving: risk of falling asleep at the controls.', 'Long-term: heart disease, diabetes and depression risk rise sharply.'],
    },
    actions: {
      low: ['Keep a consistent sleep window, even on days off.'],
      medium: ['Aim for 7-8 hours; protect a dark, quiet, cool room for day sleep after nights.', 'Stop caffeine 6 hours before sleep and avoid heavy meals late.', 'Use your scheduled breaks; a 15-20 minute nap helps.'],
      high: ['Tell your supervisor and request a fatigue risk review of your roster.', 'Avoid driving straight after a night shift; arrange a ride or rest first.', 'Do not skip a second check on critical tasks when tired.', 'See the Medical Department if poor sleep continues for more than 2 weeks.'],
      extreme: ['Request a break from safety-critical tasks and a roster review today.', 'Do not drive when drowsy. See a doctor soon to check for sleep disorders such as sleep apnoea.'],
    },
  },
};

const FIVE = [{ value: 0, label: 'At no time' }, { value: 1, label: 'Some of the time' }, { value: 2, label: 'Less than half the time' }, { value: 3, label: 'More than half the time' }, { value: 4, label: 'Most of the time' }, { value: 5, label: 'All of the time' }];
const NEVER_ALWAYS = [{ value: 0, label: 'Never' }, { value: 1, label: 'Sometimes' }, { value: 2, label: 'Often' }, { value: 3, label: 'Almost always' }];
const opts = (...labels) => labels.map((label, value) => ({ value, label }));

Object.assign(ASSESSMENTS, {
  who5: {
    key: 'who5', category: 'mind', title: 'Wellbeing index (WHO-5)', minutes: 1, icon: '🌤️',
    description: 'A quick score of your overall positive wellbeing.',
    intro: 'Over the last 2 weeks, how true has each statement been for you?',
    options: FIVE, scale: (raw) => raw * 4, maxScore: 100,
    questions: ['I have felt cheerful and in good spirits', 'I have felt calm and relaxed', 'I have felt active and vigorous', 'I woke up feeling fresh and rested', 'My daily life has been filled with things that interest me'],
    bands: [[28, 'Very low wellbeing', 'extreme'], [52, 'Low wellbeing', 'high'], [68, 'Moderate wellbeing', 'medium'], [100, 'Good wellbeing', 'low']],
    harms: {
      extreme: ['A score this low is often linked with depression and can affect sleep, energy and safe decision-making.', 'Persistent low wellbeing raises the risk of burnout, illness and absence.'],
      high: ['Wellbeing is below the healthy range. This often goes with stress, poor sleep or low mood.', 'It can reduce motivation, concentration and resilience at work.'],
      medium: ['Wellbeing is okay but could slip under pressure.', 'Sustained pressure without recovery may lower it further.'],
      low: ['Your wellbeing looks good. This protects your health, focus and safety.'],
    },
    actions: {
      extreme: ['Please talk to a counsellor or doctor soon. EAP helpline: 01202672320 (24x7).', 'Also take the Mood check (PHQ-9) for more detail.', 'Tell someone you trust how you have been feeling.'],
      high: ['Take the Mood (PHQ-9) and Anxiety (GAD-7) checks to see what is behind it.', 'Plan one enjoyable activity each day and protect your sleep.', 'Speak to the Ahwahan Wellness Centre if it continues for 2 weeks.'],
      medium: ['Add 20 minutes of walking, time outdoors and time with friends or family.', 'Use the Breathing Exercise and Daily Journal.', 'Re-take this check in 2 weeks.'],
      low: ['Keep doing what works: sleep, activity, social time.', 'Check in on a colleague who may be struggling.'],
    },
  },
  burnout: {
    key: 'burnout', category: 'mind', title: 'Burnout check', minutes: 2, icon: '🔥',
    description: 'Are work demands wearing you out? (SAMSO check, inspired by public burnout research.)',
    intro: 'Thinking about the last month, how often do these statements apply to you?',
    options: NEVER_ALWAYS,
    questions: ['I feel physically exhausted at the end of the workday', 'I feel emotionally drained by my work', 'I dread going to work', 'I have little energy left for family or friends after work', 'I feel more detached from my work than I used to', 'I find it hard to switch off from work', 'I feel my effort at work is not valued', 'I make more mistakes than usual because I am worn out'],
    bands: [[5, 'Low burnout', 'low'], [11, 'Some burnout signs', 'medium'], [17, 'High burnout', 'high'], [24, 'Severe burnout', 'extreme']],
    harms: {
      low: ['No significant signs of burnout.'],
      medium: ['Early signs of exhaustion. Without recovery, this can build into burnout.', 'Often shows up first as irritability, poor sleep and rising mistakes.'],
      high: ['Burnout reduces attention and increases errors, unsafe shortcuts and sick leave.', 'Linked with anxiety, low mood, high blood pressure and heart disease over time.'],
      extreme: ['Severe exhaustion can badly affect safe working and health.', 'Often needs rest, workload change and professional support.'],
    },
    actions: {
      low: ['Keep taking breaks and leave. Notice early signs in yourself and colleagues.'],
      medium: ['Take every scheduled break, and use leave you are owed.', 'Set clear boundaries: no work calls in family time where possible.', 'Talk to your supervisor about workload.'],
      high: ['Raise workload and shift pattern with your supervisor now. Ask for a roster review.', 'Book time with the Medical Department or EAP (01202672320).', 'Prioritise sleep and one proper rest day a week.'],
      extreme: ['Please speak to a doctor or counsellor soon (EAP 01202672320, 24x7).', 'Ask for time off or reduced safety-critical duties while you recover.', 'Tell your supervisor or HR so they can support you.'],
    },
  },
  lifestyle: {
    key: 'lifestyle', category: 'body', title: 'Lifestyle check', minutes: 2, icon: '🥗',
    description: 'Activity, sitting, diet and tobacco habits that drive heart health.',
    intro: 'Think about a typical week.',
    options: NEVER_ALWAYS,
    questions: [
      { text: 'Days per week you do 30+ minutes of brisk activity (walking, cycling, sport)', options: opts('5 or more days', '3-4 days', '1-2 days', 'None') },
      { text: 'Hours you sit on a typical day (outside sleep)', options: opts('Less than 4', '4-6', '7-9', '10 or more') },
      { text: 'Servings of fruit and vegetables per day', options: opts('5 or more', '3-4', '1-2', 'Rarely any') },
      { text: 'Fried, packaged or sugary food and drinks (samosa, chips, sweets, cold drinks, sugary tea)', options: opts('Rarely', '1-2 times a week', '3-5 times a week', 'Daily') },
      { text: 'Tobacco use (cigarette, bidi, gutka, khaini)', options: opts('Never', 'Quit more than a year ago', 'Sometimes', 'Daily') },
      { text: 'Extra salt on food, pickles, papad or salty snacks', options: opts('Rarely', 'Sometimes', 'Often', 'Almost every meal') },
    ],
    bands: [[5, 'Healthy habits', 'low'], [9, 'Some risk habits', 'medium'], [13, 'Many risk habits', 'high'], [18, 'Very high-risk habits', 'extreme']],
    harms: {
      low: ['Your habits protect your heart, weight and blood sugar.'],
      medium: ['Several habits raise your long-term risk of high blood pressure, diabetes and weight gain.'],
      high: ['Combined, these habits significantly raise the risk of heart disease, stroke, diabetes and some cancers.', 'Low activity and heavy sitting also drain energy and focus.'],
      extreme: ['This pattern carries a high risk of heart attack, stroke, diabetes and cancer, and tobacco harms nearly every organ.'],
    },
    actions: {
      low: ['Keep it up and encourage a colleague to join you.'],
      medium: ['Pick one habit to change this month: a 30-minute daily walk, or swap sugary drinks for water.', 'Stand up and walk for 2 minutes every hour.', 'Add one extra serving of vegetables to each meal.'],
      high: ['Get a basic health check: BP, blood sugar and cholesterol at the Medical Department.', 'Start with 10-minute walks after meals, building to 30 minutes.', 'If you use tobacco, ask about a quit programme. Tobacco quitline: 1800-11-2356.', 'Cut salt and fried snacks, add dal, vegetables and fruit.'],
      extreme: ['Please book a full health check soon: BP, blood sugar, cholesterol, ECG.', 'Stop tobacco with medical help. Quitline 1800-11-2356 (free).', 'Make small, steady changes in activity, food and salt rather than crash plans.'],
    },
  },
  auditc: {
    key: 'auditc', category: 'body', title: 'Alcohol use check (AUDIT-C)', minutes: 1, icon: '🍺',
    description: 'A WHO-based 3-question screen for risky alcohol use. Private.',
    intro: 'Answer honestly. This is private and not shared with the Safety Desk.',
    options: opts(),
    questions: [
      { text: 'How often do you have a drink containing alcohol?', options: opts('Never', 'Monthly or less', '2-4 times a month', '2-3 times a week', '4 or more times a week') },
      { text: 'On a day you drink, how many drinks do you usually have?', options: opts('1 or 2', '3 or 4', '5 or 6', '7 to 9', '10 or more') },
      { text: 'How often do you have 6 or more drinks on one occasion?', options: opts('Never', 'Less than monthly', 'Monthly', 'Weekly', 'Daily or almost daily') },
    ],
    bands: [[2, 'Low risk', 'low'], [3, 'Borderline', 'medium'], [7, 'Risky drinking', 'high'], [12, 'High-risk drinking', 'extreme']],
    harms: {
      low: ['Your drinking pattern is low risk. Not drinking is the safest choice.'],
      medium: ['Borderline: for some people (especially women) this level already raises risk.', 'Alcohol disturbs sleep and worsens mood and anxiety.'],
      high: ['Raises risk of liver disease, high blood pressure, accidents, depression and poor sleep.', 'Alcohol reduces alertness and judgment, including the morning after, which is dangerous around plant equipment.'],
      extreme: ['High risk of dependence, liver damage and serious injury. Heavy drinking is a major safety risk at work.'],
    },
    actions: {
      low: ['Keep it low. Never drink before or during duty.'],
      medium: ['Set alcohol-free days and cap drinks per day.', 'Avoid drinking to cope with stress or to sleep.'],
      high: ['Cut down and set clear limits; track what you drink for 2 weeks.', 'Speak with a counsellor (EAP 01202672320) or the Medical Department in confidence.', 'Never drink within 8 hours of a shift.'],
      extreme: ['Please speak to a doctor or counsellor soon. Help is confidential: EAP 01202672320.', 'Do not stop suddenly if you drink heavily every day. Get medical advice first, as withdrawal can be dangerous.', 'Tell a supervisor you need support before it affects safe working.'],
    },
  },
  diabetes: {
    key: 'diabetes', category: 'body', title: 'Diabetes risk (Indian risk score)', minutes: 2, icon: '🩸',
    description: 'Adapted from the Indian Diabetes Risk Score: age, waist, activity, family history.',
    intro: 'Four quick questions. Measure your waist at the level of your navel.',
    options: opts(), maxScore: 100,
    questions: [
      { text: 'Your age', options: [{ value: 0, label: 'Under 35 years' }, { value: 20, label: '35 to 49 years' }, { value: 30, label: '50 years or more' }] },
      { text: 'Your waist measurement', options: [{ value: 0, label: 'Woman: under 80 cm' }, { value: 10, label: 'Woman: 80 to 89 cm' }, { value: 20, label: 'Woman: 90 cm or more' }, { value: 0, label: 'Man: under 90 cm' }, { value: 10, label: 'Man: 90 to 99 cm' }, { value: 20, label: 'Man: 100 cm or more' }] },
      { text: 'Physical activity', options: [{ value: 0, label: 'Regular exercise AND physically strenuous work' }, { value: 20, label: 'Regular exercise OR strenuous work' }, { value: 30, label: 'No exercise and mostly sitting work' }] },
      { text: 'Family history of diabetes', options: [{ value: 0, label: 'None' }, { value: 10, label: 'One parent' }, { value: 20, label: 'Both parents' }] },
    ],
    bands: [[20, 'Low risk', 'low'], [50, 'Moderate risk', 'medium'], [100, 'High risk', 'high']],
    harms: {
      low: ['Your risk of type 2 diabetes is currently low.'],
      medium: ['Moderate chance of developing type 2 diabetes. Diabetes can damage the heart, kidneys, eyes and nerves.', 'Early changes can still prevent or delay it.'],
      high: ['High chance of having or developing type 2 diabetes. Untreated, it harms heart, kidneys, eyes and nerves and slows healing.', 'High blood sugar also causes tiredness and poor concentration.'],
    },
    actions: {
      low: ['Stay active, watch your waist and test blood sugar every 3 years after 30.'],
      medium: ['Get a fasting blood sugar and HbA1c test within the next few months.', 'Walk briskly 30 minutes daily; cut sugary drinks, sweets and refined carbs.', 'Aim to reduce waist size by 3-5 cm.'],
      high: ['Please get a fasting blood sugar and HbA1c test at the Medical Department soon.', 'Start daily walking and cut sugary drinks, sweets and white rice portions.', 'If you already have diabetes, follow your doctor\'s plan and keep regular check-ups.'],
    },
  },
});

// Normalise: every question gets its own options; compute scoring helpers.
for (const a of Object.values(ASSESSMENTS)) {
  a.questions = a.questions.map((q) => (typeof q === 'string' ? { text: q, options: a.options } : q));
  a.rawMax = a.questions.reduce((s, q) => s + Math.max(...q.options.map((o) => o.value)), 0);
  a.maxScore = a.maxScore || a.rawMax;
  a.category = a.category || 'mind';
}

function submitAssessment(key, answers) {
  const a = ASSESSMENTS[key];
  const raw = answers.reduce((s, x) => s + x, 0);
  const score = a.scale ? a.scale(raw) : raw;
  const max = a.maxScore;
  const band = a.bands.find((b) => score <= b[0]);
  const level = band[2];
  const flagged = a.flagItem !== undefined && answers[a.flagItem] > 0;
  const actions = [...a.actions[level]];
  if (flagged && level !== 'extreme') actions.unshift('You mentioned thoughts of harming yourself. Please talk to someone today: EAP 01202672320 (24x7) or Tele-MANAS 14416.');
  return { score, max, label: band[1], level, harms: a.harms[level], actions, flagged, showSupport: level === 'high' || level === 'extreme' || flagged };
}

// ---- BMI (WHO Asia-Pacific cut-offs, recommended for Indian adults) ----
const BMI_CATS = [
  { max: 18.5, key: 'underweight', label: 'Underweight', level: 'medium',
    harms: ['Higher risk of weak immunity, anaemia and nutrient deficiencies.', 'Can cause low energy, poor concentration and reduced bone density.', 'Slower recovery from illness or injury.'],
    actions: ['Add energy- and protein-rich foods: dal, paneer, eggs, nuts, milk, banana.', 'Eat 5-6 smaller meals instead of long gaps; do not skip breakfast.', 'Add light strength exercise to build muscle rather than only fat.', 'Get checked for thyroid, anaemia and vitamin deficiencies at the Medical Department if the weight loss was unintentional.'] },
  { max: 23, key: 'normal', label: 'Healthy weight', level: 'low',
    harms: ['Lowest risk range for heart disease and diabetes. No weight-related harm.'],
    actions: ['Maintain with 150 minutes of brisk activity a week.', 'Keep a balanced plate: half vegetables, a quarter protein, a quarter whole grains.', 'Re-check every 3-6 months, and keep an eye on waist size.'] },
  { max: 25, key: 'overweight', label: 'Overweight (at risk)', level: 'medium',
    harms: ['Rising risk of type 2 diabetes, high blood pressure and high cholesterol, which are higher at lower BMI in Indians.', 'More strain on knees and back, and poorer sleep.'],
    actions: ['Aim to lose 3-5% of body weight over 3 months through steady changes.', 'Walk 30-45 minutes daily, and use stairs on shift where safe.', 'Cut sugary drinks, fried snacks and late-night heavy meals; reduce rice/roti portions.', 'Check blood pressure and fasting blood sugar at your next health check.'] },
  { max: 30, key: 'obese1', label: 'Obese (Class I)', level: 'high',
    harms: ['Significantly higher risk of type 2 diabetes, hypertension, heart disease and fatty liver.', 'Higher risk of sleep apnoea (poor sleep, daytime drowsiness) and joint pain.', 'Can reduce stamina for emergency response and physically demanding tasks.'],
    actions: ['Book a health check with the Medical Department: blood sugar, lipid profile, BP and liver tests.', 'Set a goal of 5-10% weight loss over 6 months with a dietitian if possible.', 'Build up to 45 minutes of brisk walking or cycling 5 days a week.', 'Plan meals on shift: carry home food, avoid canteen fried items and sugary tea.', 'If you snore loudly or feel sleepy by day, ask about a sleep apnoea check.'] },
  { max: Infinity, key: 'obese2', label: 'Obese (Class II)', level: 'extreme',
    harms: ['Very high risk of diabetes, heart attack, stroke, sleep apnoea and fatty liver disease.', 'Strongly affects mobility, stamina and fitness for work in hot or high-exertion areas.', 'Increases risk of complications from other illnesses.'],
    actions: ['Please see a doctor soon for a full evaluation and a supervised weight management plan.', 'Get blood sugar, blood pressure, cholesterol and heart checks done now.', 'Start gently: 10-15 minute walks, increasing weekly. Avoid crash diets.', 'Ask the Medical Department about a fitness-for-duty review for heavy or heat-exposed tasks.'] },
];

function computeBmi({ heightCm, weightKg }) {
  const m = heightCm / 100;
  const bmi = Math.round((weightKg / (m * m)) * 10) / 10;
  const cat = BMI_CATS.find((c) => bmi < c.max);
  const r = (x) => Math.round(x * 10) / 10;
  const healthyMinKg = r(18.5 * m * m), healthyMaxKg = r(22.9 * m * m);
  let delta = 0;
  if (weightKg < healthyMinKg) delta = r(healthyMinKg - weightKg); else if (weightKg > healthyMaxKg) delta = -r(weightKg - healthyMaxKg);
  return { bmi, category: cat.key, label: cat.label, level: cat.level, healthyMinKg, healthyMaxKg, kgToHealthy: delta, harms: cat.harms, actions: cat.actions };
}

module.exports = { ASSESSMENTS, submitAssessment, computeBmi };
