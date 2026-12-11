'use strict';
const fs = require('node:fs');
function extractArray(source, marker) {
  const at = source.indexOf('const ' + marker + '=');
  if (at < 0) throw new Error('Missing array: ' + marker);
  const open = source.indexOf('[', at);
  let depth = 0, quote = '', escaped = false;
  for (let i = open; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"') { quote = ch; continue; }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) return JSON.parse(source.slice(open, i + 1));
    }
  }
  throw new Error('Unclosed array: ' + marker);
}
const source = fs.readFileSync('practice.html', 'utf8');
const stimuli = extractArray(source, 'COMMON_STIMULI');
const questions = extractArray(source, 'COMMON_TEST');
const errors = [];
if (stimuli.length < 4) errors.push('Expected at least four shared stimuli, found ' + stimuli.length);
if (questions.length !== stimuli.length * 5) errors.push('Expected five questions per stimulus group (' + (stimuli.length * 5) + ' total), found ' + questions.length);
const counts = new Map(), seen = new Set(), prompts = new Set();
const answerPositions = [0, 0, 0, 0];
let previous = null;
for (let i = 0; i < questions.length; i++) {
  const q = questions[i], label = 'question ' + (i + 1);
  if (!Array.isArray(q) || q.length !== 5) { errors.push(label + ': expected [prompt, options, answerIndex, explanation, stimulusIndex]'); continue; }
  if (typeof q[0] !== 'string' || !q[0].trim()) errors.push(label + ': empty prompt');
  if (!Array.isArray(q[1]) || q[1].length !== 4 || q[1].some(x => typeof x !== 'string' || !x.trim())) errors.push(label + ': expected four non-empty options');
  if (!Number.isInteger(q[2]) || q[2] < 0 || q[2] > 3) errors.push(label + ': invalid answer index');
  else answerPositions[q[2]]++;
  const statedAnswer = String(q[3] || '').match(/正解は([A-D])/);
  if (statedAnswer && q[2] !== statedAnswer[1].charCodeAt(0) - 65) errors.push(label + ': explanation answer label does not match answer index');
  if (typeof q[3] !== 'string' || !q[3].trim()) errors.push(label + ': missing explanation');
  if (!Number.isInteger(q[4]) || q[4] < 0 || q[4] >= stimuli.length) errors.push(label + ': invalid stimulus index');
  if (q[4] !== previous) {
    if (seen.has(q[4])) errors.push(label + ': questions using the same stimulus are split across groups');
    seen.add(q[4]); previous = q[4];
  }
  counts.set(q[4], (counts.get(q[4]) || 0) + 1);
  const normalized = String(q[0] || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  if (prompts.has(normalized)) errors.push(label + ': duplicate prompt');
  prompts.add(normalized);
}
for (let i = 0; i < stimuli.length; i++) {
  if (counts.get(i) !== 5) errors.push('Stimulus ' + i + ' should have exactly 5 linked questions, found ' + (counts.get(i) || 0));
  if (!stimuli[i] || typeof stimuli[i] !== 'object' || Array.isArray(stimuli[i])) {
    errors.push('Stimulus ' + i + ': expected an object record');
    continue;
  }
  if (typeof stimuli[i].title !== 'string' || !stimuli[i].title.trim()) errors.push('Stimulus ' + i + ': missing title');
  if (typeof stimuli[i].text !== 'string' || stimuli[i].text.trim().length < 200) errors.push('Stimulus ' + i + ' is too short; expected at least 200 characters');
  else if (/<\/?(?!table|tr|th|td|p|code|br)\w+[^>]*>/i.test(stimuli[i].text)) errors.push('Stimulus ' + i + ': contains an unsupported HTML tag');
}
if (Math.max(...answerPositions) - Math.min(...answerPositions) > 1) errors.push('Answer positions are unbalanced: ' + answerPositions.join(','));
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Information I common-test bank OK: ' + questions.length + ' questions across ' + stimuli.length + ' long stimulus groups.');
console.log('Answer positions A-D: ' + answerPositions.join(', '));
