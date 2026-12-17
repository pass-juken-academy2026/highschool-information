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
function extractPushedQuestions() {
  const at = source.indexOf('ADVANCED_INFO_QUESTIONS.push(');
  if (at < 0) return [];
  const open = source.indexOf('(', at);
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
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return JSON.parse('[' + source.slice(open + 1, i) + ']');
    }
  }
  throw new Error('Unclosed ADVANCED_INFO_QUESTIONS.push call');
}
const allAdvanced = advanced.concat(extractPushedQuestions());
const errors = [];
if (!source.includes('BANK.filter(q=>q[5]===level)')) errors.push('difficulty selection must use q[5], not the stimulus index q[4]');
if (!source.includes('BANK.forEach((q,i)=>q.push(BASIC_DIFFICULTY_INDICES.includes(i)?1:2));')) errors.push('base questions must receive basic/standard labels in q[5]');
if (!source.includes('ADVANCED_INFO_QUESTIONS.forEach(q=>{q.push(3);BANK.push(q);});')) errors.push('all advanced questions must receive difficulty 3 before insertion');
if (!source.includes('ADVANCED_INFO_QUESTIONS.push(')) errors.push('expected the additional advanced-question group');
if (new Set(basicIndices).size !== basicIndices.length) errors.push('duplicate basic question indices');
for (const i of basicIndices) if (!Number.isInteger(i) || i < 0 || i >= bank.length) errors.push('invalid basic question index: ' + i);
const counts = {1: basicIndices.length, 2: bank.length - basicIndices.length, 3: allAdvanced.length};
for (const [i, q] of bank.entries()) {
  if (!Array.isArray(q) || q.length !== 5) { errors.push('base question ' + i + ': expected five fields before difficulty assignment'); continue; }
  if (!Number.isInteger(q[4]) || q[4] < 0 || q[4] >= stimuli.length) errors.push('base question ' + i + ': invalid stimulus index');
  if (!Array.isArray(q[1]) || q[1].length !== 4 || !Number.isInteger(q[2]) || q[2] < 0 || q[2] > 3 || !String(q[3] || '').trim()) errors.push('base question ' + i + ': invalid options, answer index, or explanation');
}
for (const [i, q] of allAdvanced.entries()) {
  if (!Array.isArray(q) || q.length !== 5) { errors.push('advanced question ' + i + ': expected five fields before difficulty assignment'); continue; }
  if (!Number.isInteger(q[4]) || q[4] < 0 || q[4] >= stimuli.length) errors.push('advanced question ' + i + ': invalid stimulus index');
  if (!Array.isArray(q[1]) || q[1].length !== 4 || !Number.isInteger(q[2]) || q[2] < 0 || q[2] > 3 || !String(q[3] || '').trim()) errors.push('advanced question ' + i + ': invalid options, answer index, or explanation');
}
if (!counts[1] || !counts[2] || !counts[3]) errors.push('all three difficulty bands must contain questions');
// Regression checks for semantic-overlap revisions across the basic and advanced banks.
const semanticRevisions = [
  [7, '【データの尺度】商品名や通学手段', '質的データ'],
  [8, '【プログラムトレース】【線形探索】配列[4,9,2,9,5]', '1'],
  [13, '【データ分析】データの散らばりの大きさ', '標準偏差'],
  [22, '【データベース】外部キーを設定する主な目的', '表どうしの関連を保ち'],
  [30, '【二分探索】昇順の配列[2,5,8,12,16,21,30]', '12'],
  [32, '【ビット演算】8ビットのビット列00101100', '01011000']
];
for (const [number, prompt, expected] of semanticRevisions) {
  const question = bank[number - 1];
  if (!question || !String(question[0]).includes(prompt) ||
      !String(question[1][question[2]]).includes(expected)) {
    errors.push('Information base question ' + number + ': semantic-overlap revision missing or incorrect.');
  }
}
const advancedSort = allAdvanced[7];
if (!advancedSort || !String(advancedSort[0]).includes('単純交換法（バブルソート）') ||
    advancedSort[1][advancedSort[2]] !== '10回' || !String(advancedSort[3]).includes('4＋3＋2＋1')) {
  errors.push('Information advanced question 8: sorting comparison-count question or answer is incorrect.');
}
const retiredInformationPrompts = [
  '【データ活用】あるクラスのアンケートで回答者の80%',
  '【プログラムトレース】scores=[58,72,85,72,91]',
  '【データ分析】データに極端に大きい値が1つ含まれる場合',
  '【圧縮】元のデータを完全に復元できる圧縮方式',
  '【アルゴリズム】iを1から3まで1ずつ増やし',
  '【2進数・減算】2進数10110₂から1011₂を引いた結果',
  '【応用・アルゴリズム】配列[3, 8, 5, 8, 2]を左から調べ'
];
for (const prompt of retiredInformationPrompts) {
  if (bank.some(q => String(q[0]).includes(prompt)) || allAdvanced.some(q => String(q[0]).includes(prompt))) {
    errors.push('Retired repeated-skill prompt remains: ' + prompt);
  }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const commonQuestions = extractArray('COMMON_TEST');
if (commonQuestions.length !== 25) errors.push('Expected 25 common-test questions, found ' + commonQuestions.length);
const allQuestions = bank.concat(allAdvanced);
const allQuestionsForUniqueness = allQuestions.concat(commonQuestions);
const normalize = value => String(value || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
const prompts = new Set();
for (const [i, q] of allQuestionsForUniqueness.entries()) {
  const label = 'question ' + (i + 1);
  const prompt = normalize(q[0]);
  if (prompts.has(prompt)) errors.push(label + ': duplicate prompt');
  prompts.add(prompt);
  const options = q[1].map(normalize);
  if (new Set(options).size !== options.length) errors.push(label + ': duplicate options');
}
if (allAdvanced.length !== 13) errors.push('Expected 13 advanced questions including the appended group, found ' + allAdvanced.length);
const expectedAdvancedAnswers = [
  ['学年構成を反映した全校の賛成率', '64.5％'],
  ['70以上ならcountを1増やし', '6'],
  ['氏名を削除したうえで', '少人数区分をまとめる'],
  ['人口規模の違いを考慮', '人口1万人当たり'],
  ['処理を続ける条件', 'NOT A AND NOT B'],
  ['合計が入力されたC10', '=C2/$C$10'],
  ['貸出記録が3件', '生徒IDの異なる値'],
  ['単純交換法（バブルソート）', '10回'], 
  ['二重ループ', '10'],
  ['8ビットの符号なし整数', '00000011₂、桁あふれあり'],
  ['SQLとして適切なのは？', 'SELECT COUNT(DISTINCT student_id) FROM loans;'],
  ['18MBのファイル', '6秒'],
  ['データ[2,3,3,4,8,10,20]', '中央値は4']
];
for (const [promptPart, expectedOption] of expectedAdvancedAnswers) {
  const question = allAdvanced.find(q => String(q[0]).includes(promptPart));
  if (!question) errors.push('Missing advanced answer-check target: ' + promptPart);
  else if (!normalize(question[1][question[2]]).includes(normalize(expectedOption))) {
    errors.push('Advanced answer mismatch for ' + promptPart + ': expected option containing ' + expectedOption);
  }
}
const expectedBaseAnswers = [
  ['個人情報の取扱いとして最も適切', '利用目的を明示し'],
  ['【2進数・計算】2進数 101101₂', '1001010₂'],
  ['アルゴリズムを設計するとき', '処理の順序や条件分岐'],
  ['セルA1からA5', '=SUM(A1:A5)'],
  ['利用中のサービスを名乗るメール', '公式アプリやブックマーク'],
  ['公開鍵暗号方式で', '受信者の公開鍵'],
  ['【データの尺度】商品名や通学手段', '質的データ'], 
  ['【プログラムトレース】【線形探索】', '1'], 
  ['HTTPSを利用する主な利点', '通信を暗号化'],
  ['比較する数値を棒グラフ', '軸・単位・尺度'],
  ['最初の要素をmax', '最大値8、出現回数2回'],
  ['入力値xが0以上', 'if x>=0 then 非負 else 負'],
  ['データの散らばりの大きさ', '標準偏差'], 
  ['パスワードが漏えい', '多要素認証'],
  ['DNSの主な役割', 'ドメイン名とIPアドレス'],
  ['2つの商品の売上を月ごと', '縦軸の単位・目盛りと期間'],
  ['2進数・データ表現】2進数110101₂', '00110101₂'],
  ['A=1、B=0のとき、A AND B', '0'],
  ['A=0のとき、NOT A', '1'],
  ['8ビットで表せる', '256'],
  ['横100画素、縦50画素', '120,000ビット'],
  ['外部キーを設定する主な目的', '表どうしの関連を保ち'], 
  ['各レコードを一意に識別', '主キー'],
  ['他人の文章や画像を利用', '出典や利用条件'],
  ['共通鍵暗号方式の特徴', '暗号化と復号に同じ鍵'],
  ['パケット交換方式', 'データを小さな単位に分けて'],
  ['二重ループ】total=0', '38'],
  ['数値の変化を時間順', '折れ線グラフ'],
  ['scores=[62,75,88,91]', '42'],
  ['【二分探索】昇順の配列', '12'], 
  ['score=75', 'B'],
  ['【ビット演算】8ビットのビット列00101100', '01011000'], 
  ['セルB2:B6', '平均値15、該当数3'],
  ['A=0、B=1 のとき、A OR B', '1']
];
for (const [promptPart, expectedOption] of expectedBaseAnswers) {
  const question = bank.find(q => String(q[0]).includes(promptPart));
  if (!question) errors.push('Missing base answer-check target: ' + promptPart);
  else if (!normalize(question[1][question[2]]).includes(normalize(expectedOption))) {
    errors.push('Base answer mismatch for ' + promptPart + ': expected option containing ' + expectedOption);
  }
}
const answerPositions = [0, 0, 0, 0];
for (const q of allQuestions) answerPositions[q[2]]++;
if (Math.max(...answerPositions) - Math.min(...answerPositions) > 3) {
  errors.push('Answer positions are too uneven: ' + answerPositions.join('/'));
}
if (expectedBaseAnswers.length !== bank.length) errors.push('Base answer regression list does not cover every base question');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Information I difficulty audit OK: base=' + bank.length + ' (basic ' + counts[1] + ', standard ' + counts[2] + '), advanced=' + allAdvanced.length + ', common=' + commonQuestions.length + '; 72 cross-bank prompts, answer data and choices valid.');
