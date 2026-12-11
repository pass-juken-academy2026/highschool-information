'use strict';
const fs = require('node:fs');
const source = fs.readFileSync('practice.html', 'utf8');
function extractArray(marker) {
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
const bank = extractArray('BANK');
const stimuli = extractArray('COMMON_STIMULI');
const basicIndices = extractArray('BASIC_DIFFICULTY_INDICES');
const advanced = extractArray('ADVANCED_INFO_QUESTIONS');
const errors = [];
if (!source.includes('BANK.filter(q=>q[5]===level)')) errors.push('difficulty selection must use q[5], not the stimulus index q[4]');
if (!source.includes('BANK.forEach((q,i)=>q.push(BASIC_DIFFICULTY_INDICES.includes(i)?1:2));')) errors.push('base questions must receive basic/standard labels in q[5]');
if (!source.includes('ADVANCED_INFO_QUESTIONS.forEach(q=>{q.push(3);BANK.push(q);});')) errors.push('all advanced questions must receive difficulty 3 before insertion');
if (!source.includes('ADVANCED_INFO_QUESTIONS.push(')) errors.push('expected the additional advanced-question group');
if (new Set(basicIndices).size !== basicIndices.length) errors.push('duplicate basic question indices');
for (const i of basicIndices) if (!Number.isInteger(i) || i < 0 || i >= bank.length) errors.push('invalid basic question index: ' + i);
const counts = {1: basicIndices.length, 2: bank.length - basicIndices.length, 3: advanced.length};
for (const [i, q] of bank.entries()) {
  if (!Array.isArray(q) || q.length !== 5) { errors.push('base question ' + i + ': expected five fields before difficulty assignment'); continue; }
  if (!Number.isInteger(q[4]) || q[4] < 0 || q[4] >= stimuli.length) errors.push('base question ' + i + ': invalid stimulus index');
  if (!Array.isArray(q[1]) || q[1].length !== 4 || !Number.isInteger(q[2]) || q[2] < 0 || q[2] > 3 || !String(q[3] || '').trim()) errors.push('base question ' + i + ': invalid options, answer index, or explanation');
}
for (const [i, q] of advanced.entries()) {
  if (!Array.isArray(q) || q.length !== 5) { errors.push('advanced question ' + i + ': expected five fields before difficulty assignment'); continue; }
  if (!Number.isInteger(q[4]) || q[4] < 0 || q[4] >= stimuli.length) errors.push('advanced question ' + i + ': invalid stimulus index');
  if (!Array.isArray(q[1]) || q[1].length !== 4 || !Number.isInteger(q[2]) || q[2] < 0 || q[2] > 3 || !String(q[3] || '').trim()) errors.push('advanced question ' + i + ': invalid options, answer index, or explanation');
}
if (!counts[1] || !counts[2] || !counts[3]) errors.push('all three difficulty bands must contain questions');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Information I difficulty audit OK: base=' + bank.length + ' (basic ' + counts[1] + ', standard ' + counts[2] + '), advanced literal=' + advanced.length + '; stimulus references and answer data valid.');
