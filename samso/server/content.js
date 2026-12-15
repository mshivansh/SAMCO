'use strict';
// Static content taken from the NTPC "Safe Minds, Safe Operations" deck.

const MESSAGES = [
  'A safe mind makes every operation safe.',
  'It\'s okay to not be okay. Talk. Support. Stay strong.',
  'Recognize early. Reach out with empathy. Respond with support.',
  'Rest is part of the job. A rested mind spots hazards sooner.',
  'Safety starts in the mind. Mind safe, Operation safe.',
  'Check in on a colleague today. "Are you okay?" can change a shift.',
  'Never bypass a safety device. If you feel rushed, stop and speak up.',
  'Recovery drives resilience: sleep, movement, and time off when needed.',
  'Your voice matters. Report hazards and near misses without fear.',
  'Wellbeing is everyone\'s responsibility. Look out for each other.',
];

const HELPLINES = [
  { key: 'eap', name: 'NTPC EAP Helpline', number: '01202672320', hours: '24x7', description: 'Confidential counselling for NTPC employees (Ujjivan Hospital).' },
  { key: 'wellbeing', name: 'NTPC Wellbeing Helpline', number: '1800-102-7777', hours: '24x7', description: 'Free and confidential. Stress, sleep, family, finance, work-life balance.' },
  { key: 'telemanas', name: 'Tele-MANAS (Govt. of India)', number: '14416', hours: '24x7', description: 'National tele mental health programme, 20+ languages.' },
];

const BREATHING = [
  { key: 'box', name: 'Box breathing', inhale: 4, hold1: 4, exhale: 4, hold2: 4, description: 'Steady and focusing. Good before a critical task.' },
  { key: '4-7-8', name: '4-7-8 calm', inhale: 4, hold1: 7, exhale: 8, hold2: 0, description: 'Slows the heart rate. Good after a stressful event.' },
  { key: 'calm', name: 'Simple calm', inhale: 4, hold1: 0, exhale: 6, hold2: 0, description: 'Easiest to start with. Longer breath out relaxes the body.' },
];

const FRAMEWORK = [
  { step: 1, key: 'recognize', title: 'Recognize', subtitle: 'Identify early warning signs', points: ['Fatigue', 'Irritability', 'Reduced focus', 'Increased mistakes', 'Absenteeism', 'Behaviour changes'], message: 'Prevention begins with observation.' },
  { step: 2, key: 'reach_out', title: 'Reach out', subtitle: 'Connect with empathy', points: ['"Are you okay?"', 'Listen actively', 'Encourage dialogue', 'Build trust', 'Seek help without fear of judgment'], message: 'Care strengthens team cohesion.' },
  { step: 3, key: 'respond', title: 'Respond', subtitle: 'Provide support', points: ['Adjust workload temporarily', 'Offer flexibility', 'Mentoring & guidance', 'Access to counselling', 'Address workplace stressors'], message: 'Support early, prevent escalation.' },
  { step: 4, key: 'recover', title: 'Recover', subtitle: 'Enable recovery', points: ['Rest & sleep', 'Physical activity', 'Time off when needed', 'Counselling & psychological support', 'Family & social support'], message: 'Recovery drives resilience.' },
  { step: 5, key: 'reinforce', title: 'Reinforce', subtitle: 'Create a sustainable culture', points: ['Leadership commitment', 'Awareness programmes', 'Open communication', 'Recognition of positive behaviours', 'Wellbeing in toolbox talks'], message: 'Make wellbeing part of everyday safety.' },
];

const WARNING_SIGNS = [
  { key: 'absenteeism', title: 'Absenteeism', signs: ['Frequent unexplained absences', 'Coming late or leaving early', 'More sick leaves'], action: 'Check in, show concern and offer support.' },
  { key: 'irritability', title: 'Irritability', signs: ['Easily annoyed or frustrated', 'Overreacting to small issues', 'Increased conflicts'], action: 'Listen calmly, be patient and encourage them to talk.' },
  { key: 'productivity', title: 'Reduced productivity', signs: ['Missing deadlines', 'Difficulty concentrating', 'More errors or rework'], action: 'Offer help, break tasks into smaller steps.' },
  { key: 'shortcuts', title: 'Unsafe shortcuts', signs: ['Ignoring safety rules', 'Bypassing safety devices', 'Rushing critical tasks'], action: 'Intervene safely, remind them of risks and reinforce safety values.' },
  { key: 'withdrawal', title: 'Withdrawal from team', signs: ['Avoids meetings', 'Silent in team interactions', 'Isolates from colleagues'], action: 'Include them, invite opinions, encourage small interactions.' },
];

const MHFA = [
  { step: 1, title: 'Recognize', text: 'Notice early signs of distress.' },
  { step: 2, title: 'Approach & listen', text: 'Start a private, non-judgmental conversation.' },
  { step: 3, title: 'Support & reassure', text: 'Offer initial support and reassurance.' },
  { step: 4, title: 'Refer', text: 'Connect to Medical Department / EAP / external specialists.' },
];

const REPORT_CATEGORIES = ['physical', 'electrical', 'fire', 'chemical', 'ergonomic', 'psychosocial', 'housekeeping', 'other'];
const PERMIT_TYPES = ['hot_work', 'confined_space', 'electrical', 'work_at_height', 'excavation', 'general'];
const PRECAUTIONS = ['ppe', 'isolation', 'fire_watch', 'gas_test', 'barricade', 'buddy'];
const MOOD_TAGS = ['workload', 'shift', 'family', 'isolation', 'safety', 'health', 'other'];

module.exports = { MESSAGES, HELPLINES, BREATHING, FRAMEWORK, WARNING_SIGNS, MHFA, REPORT_CATEGORIES, PERMIT_TYPES, PRECAUTIONS, MOOD_TAGS };
