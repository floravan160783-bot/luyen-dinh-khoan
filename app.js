'use strict';

const bank = window.QUESTIONS;
const byId = new Map(bank.map(question => [question.id, question]));
const storageKey = 'luyen-dinh-khoan-v1';
const $ = id => document.getElementById(id);
let state;
let checked = false;
let saveTimer;
function shuffled(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const index = Math.floor(Math.random() * (i + 1));
    [result[i], result[index]] = [result[index], result[i]];
  }
  return result;
}

function freshState() {
  return { queue: shuffled(bank.map(q => q.id)), mistakes: [], attempts: 0, correct: 0, current: null, draft: null, result: null };
}

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); }
  catch {
    $('saveNote').textContent = 'Chưa lưu được tiến độ trên trình duyệt.';
    $('saveNote').hidden = false;
  }
}

function updateProgress() {
  $('attempts').textContent = state.attempts;
  $('correct').textContent = state.correct;
  $('mistakes').textContent = state.mistakes.length;
}

function inputRow(side, values = ['', '']) {
  const row = document.createElement('div');
  row.className = 'posting';
  const account = document.createElement('input');
  account.className = 'account';
  account.placeholder = 'Ví dụ 152';
  account.inputMode = 'numeric';
  account.autocomplete = 'off';
  account.setAttribute('aria-label', `Tài khoản bên ${side === 'debit' ? 'Nợ' : 'Có'}`);
  account.value = values[0];
  const amount = document.createElement('input');
  amount.className = 'amount';
  amount.placeholder = '0';
  amount.inputMode = 'decimal';
  amount.autocomplete = 'off';
  amount.setAttribute('aria-label', `Số tiền bên ${side === 'debit' ? 'Nợ' : 'Có'}`);
  amount.value = values[1];
  const remove = document.createElement('button');
  remove.className = 'remove-row';
  remove.type = 'button';
  remove.tabIndex = -1;
  remove.textContent = '×';
  remove.setAttribute('aria-label', 'Xóa dòng');
  remove.addEventListener('click', () => {
    row.remove();
    recordDraft();
  });
  row.append(account, amount, remove);
  return row;
}

function addEntry(draft = { debit: [['', '']], credit: [['', '']] }, focus = false) {
  const entry = document.createElement('article');
  entry.className = 'entry';
  const top = document.createElement('div');
  top.className = 'entry-top';
  const title = document.createElement('h3');
  const remove = document.createElement('button');
  remove.className = 'delete-entry';
  remove.tabIndex = -1;
  remove.textContent = 'Xóa bút toán';
  remove.addEventListener('click', () => {
    entry.remove();
    renumber();
    recordDraft();
  });
  top.append(title, remove);
  const columns = document.createElement('div');
  columns.className = 'columns';
  for (const side of ['debit', 'credit']) {
    const panel = document.createElement('div');
    panel.className = `side ${side}`;
    const heading = document.createElement('p');
    heading.className = 'side-heading';
    heading.textContent = side === 'debit' ? 'NỢ' : 'CÓ';
    const labels = document.createElement('div');
    labels.className = 'input-head';
    labels.innerHTML = '<span>Tài khoản</span><span>Số tiền</span><span></span>';
    const rows = document.createElement('div');
    rows.className = 'rows';
    for (const values of draft[side]) rows.append(inputRow(side, values));
    const add = document.createElement('button');
    add.className = 'add-row';
    add.tabIndex = -1;
    add.textContent = side === 'debit' ? '＋ Thêm dòng Nợ' : '＋ Thêm dòng Có';
    add.addEventListener('click', () => {
      const row = inputRow(side);
      rows.append(row);
      row.querySelector('input').focus();
      recordDraft();
    });
    panel.append(heading, labels, rows, add);
    columns.append(panel);
  }
  entry.append(top, columns);
  $('entries').append(entry);
  renumber();
  if (focus) entry.querySelector('input').focus();
}

function renumber() {
  document.querySelectorAll('.entry').forEach((entry, index) => {
    entry.querySelector('h3').textContent = `Bút toán ${index + 1}`;
    entry.querySelector('.delete-entry').hidden = document.querySelectorAll('.entry').length === 1;
  });
}

function readDraft() {
  return [...document.querySelectorAll('.entry')].map(entry => {
    const result = {};
    for (const side of ['debit', 'credit']) {
      result[side] = [...entry.querySelectorAll(`.${side} .posting`)].map(row => [row.querySelector('.account').value.trim(), row.querySelector('.amount').value.trim()]);
    }
    return result;
  });
}

function recordDraft() {
  if (checked) return;
  state.draft = readDraft();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 200);
}

function parseAmount(raw) {
  let text = String(raw).trim().replace(/\s/g, '');
  if (text.toUpperCase() === 'X') return 'X';
  if (!text) throw new Error('Điền số tiền cho mỗi dòng đã nhập tài khoản.');
  if (text.includes(',')) {
    if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+),\d+$/.test(text)) throw new Error('Số tiền chưa đúng định dạng. Ví dụ 1,5 hoặc 1.000,5 triệu đồng.');
    text = text.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, '');
  }
  if (!/^\d+(?:\.\d+)?$/.test(text) || Number(text) <= 0 || !Number.isFinite(Number(text))) throw new Error('Số tiền phải lớn hơn 0. Câu thiếu số tiền có thể dùng X.');
  return Number(text);
}

function normalizeAccount(value) {
  const result = String(value).trim().replace(/^TK\s*/i, '');
  if (!/^\d{3,4}$/.test(result)) throw new Error('Tài khoản cần gồm 3 hoặc 4 chữ số, ví dụ 152 hoặc 1331.');
  return result;
}

function parseDraft(draft) {
  const parsed = draft.map((entry, index) => {
    const result = { debit: [], credit: [] };
    for (const side of ['debit', 'credit']) {
      for (const [account, amount] of entry[side]) {
        if (!account && !amount) continue;
        result[side].push([normalizeAccount(account), parseAmount(amount)]);
      }
    }
    if (!result.debit.length || !result.credit.length) throw new Error(`Bút toán ${index + 1} cần có cả bên Nợ và bên Có. Xóa bút toán trống nếu không dùng.`);
    return result;
  });
  if (!parsed.length) throw new Error('Nhập ít nhất một bút toán trước khi kiểm tra.');
  return parsed;
}

function aggregate(entries, parentAccounts = new Set()) {
  const result = new Map();
  for (const entry of entries) {
    for (const side of ['debit', 'credit']) {
      for (const [rawAccount, rawAmount] of entry[side]) {
        let account = rawAccount;
        if (account.startsWith('133')) account = '133';
        if (account.startsWith('338') && parentAccounts.has('338')) account = '338';
        if (account === '1211') account = '121';
        const key = `${side}-${account}`;
        const amount = rawAmount === 'X' ? 'X' : Number(rawAmount);
        if (amount === 'X') result.set(key, 'X');
        else result.set(key, (result.get(key) || 0) + amount);
      }
    }
  }
  return result;
}

function samePostings(actual, expected) {
  const parentAccounts = new Set();
  const actual338 = actual.flatMap(e => [...e.debit, ...e.credit]).filter(([account]) => account.startsWith('338'));
  if (actual338.length && actual338.every(([account]) => account === '338')) parentAccounts.add('338');
  const a = aggregate(actual, parentAccounts);
  const b = aggregate(expected, parentAccounts);
  if (a.size !== b.size) return false;
  for (const [key, value] of b) {
    const amount = a.get(key);
    if (value === 'X' || amount === 'X') {
      if (value !== amount) return false;
    } else if (amount === undefined || Math.abs(amount - value) > 0.000001) return false;
  }
  return true;
}

function grade(actual, question) {
  const alternatives = [question.answer];
  if (question.id === 'I-17') alternatives.push(question.answer.map(entry => ({ debit: entry.debit.map(([a,v]) => [a, v === 'X' ? '10' : v]), credit: entry.credit.map(([a,v]) => [a, v === 'X' ? '10' : v]) })));
  if (['IV-34', 'IV-35'].includes(question.id)) alternatives.push(question.answer.map(entry => ({ debit: entry.debit.map(([a,v]) => [a === '635' ? '222' : a,v]), credit: entry.credit })));
  // A different order or grouping is accepted, while each submitted journal must balance.
  const balanced = actual.every(entry => {
    const symbolic = [...entry.debit, ...entry.credit].some(([,v]) => v === 'X');
    if (symbolic) return entry.debit.length === 1 && entry.credit.length === 1 && entry.debit[0][1] === 'X' && entry.credit[0][1] === 'X';
    return Math.abs(entry.debit.reduce((sum,[,v]) => sum + v,0) - entry.credit.reduce((sum,[,v]) => sum + v,0)) < 0.000001;
  });
  return balanced && alternatives.some(answer => samePostings(actual, answer));
}

function displayAmount(value) {
  return value === 'X' ? 'X' : Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 6 });
}

function showResult(correct) {
  const question = byId.get(state.current);
  checked = true;
  $('result').hidden = false;
  $('result').classList.toggle('wrong', !correct);
  $('resultIcon').textContent = correct ? '✓' : '↻';
  $('resultTitle').textContent = correct ? 'Đúng rồi!' : 'Chưa đúng. Đối chiếu đáp án nhé.';
  $('resultMessage').textContent = correct ? 'Tài khoản, bên Nợ–Có và số tiền đã khớp.' : 'Câu này sẽ quay lại sau một vài câu khác để bạn làm lại.';
  $('answer').replaceChildren();
  question.answer.forEach((entry,index) => {
    const container = document.createElement('div');
    container.className = 'answer-entry';
    const title = document.createElement('h3');
    title.textContent = `Đáp án · Bút toán ${index + 1}`;
    const columns = document.createElement('div');
    columns.className = 'answer-columns';
    for (const side of ['debit', 'credit']) {
      const panel = document.createElement('div');
      panel.className = 'answer-side';
      const heading = document.createElement('strong');
      heading.textContent = side === 'debit' ? 'NỢ' : 'CÓ';
      panel.append(heading);
      for (const [account,amount] of entry[side]) {
        const line = document.createElement('div');
        line.className = 'answer-line';
        const label = document.createElement('span');
        label.textContent = `TK ${account}`;
        const value = document.createElement('b');
        value.textContent = displayAmount(amount);
        line.append(label,value);
        panel.append(line);
      }
      columns.append(panel);
    }
    container.append(title,columns);
    $('answer').append(container);
  });
  document.querySelectorAll('#entries input, #entries button').forEach(element => { element.disabled = true; });
  $('addEntry').hidden = true;
  $('check').hidden = true;
  $('next').hidden = false;
  $('next').focus({ preventScroll: true });
}

function check() {
  if (checked || !state.current) return;
  $('validation').textContent = '';
  let actual;
  try { actual = parseDraft(readDraft()); }
  catch (error) { $('validation').textContent = error.message; return; }
  const correct = grade(actual,byId.get(state.current));
  state.attempts++;
  if (correct) {
    state.correct++;
    state.mistakes = state.mistakes.filter(id => id !== state.current);
    state.queue = state.queue.filter(id => id !== state.current);
  } else {
    if (!state.mistakes.includes(state.current)) state.mistakes.push(state.current);
    state.queue = state.queue.filter(id => id !== state.current);
    state.queue.splice(Math.min(4,state.queue.length),0,state.current);
  }
  state.draft = readDraft();
  state.result = correct;
  save();
  updateProgress();
  showResult(correct);
  $('result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderQuestion() {
  const question = byId.get(state.current);
  $('finished').hidden = true;
  $('workarea').hidden = false;
  $('source').textContent = question.source;
  $('question').textContent = question.text;
  $('retryBadge').hidden = !state.mistakes.includes(question.id);
  $('context').replaceChildren();
  if (question.context.length) {
    const details = document.createElement('details');
    details.open = true;
    const summary = document.createElement('summary');
    summary.textContent = 'Dữ kiện liên quan trong đề gốc';
    details.append(summary);
    for (const text of question.context) {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      details.append(paragraph);
    }
    $('context').append(details);
  }
  const symbolic = question.answer.some(entry => [...entry.debit,...entry.credit].some(([,v]) => v === 'X'));
  $('questionNote').hidden = !symbolic;
  $('questionNote').textContent = 'Đề chưa nêu số tiền. Gõ X vào số tiền để làm câu này.';
  $('entries').replaceChildren();
  for (const entry of state.draft || [{ debit: [['','']], credit: [['','']] }]) addEntry(entry);
  $('validation').textContent = '';
  $('result').hidden = true;
  $('check').hidden = false;
  $('next').hidden = true;
  $('addEntry').hidden = false;
  checked = false;
  if (state.result !== null) showResult(state.result);
  else $('entries').querySelector('input')?.focus({ preventScroll: true });
}

function advance() {
  clearTimeout(saveTimer);
  state.current = state.queue.shift() || null;
  state.draft = null;
  state.result = null;
  checked = false;
  save();
  updateProgress();
  if (state.current) renderQuestion();
  else {
    $('workarea').hidden = true;
    $('finished').hidden = false;
    $('finishReview').hidden = !state.mistakes.length;
    $('finishMessage').textContent = state.mistakes.length ? `Còn ${state.mistakes.length} câu cần luyện lại.` : 'Bạn đã làm đúng toàn bộ câu trong lượt này.';
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function restart() {
  if (!confirm('Bắt đầu lượt trộn mới và đặt lại tiến độ hiện tại?')) return;
  clearTimeout(saveTimer);
  state = freshState();
  advance();
}

function review() {
  if (!state.mistakes.length) {
    $('validation').textContent = 'Chưa có câu sai cần làm lại.';
    return;
  }
  const pending = [...state.queue];
  if (!checked && state.current) pending.unshift(state.current);
  const reviewIds = shuffled(state.mistakes);
  state.queue = [...reviewIds, ...pending.filter((id,index) => !reviewIds.includes(id) && pending.indexOf(id) === index)];
  advance();
}

$('addEntry').addEventListener('click', () => { addEntry(undefined,true); recordDraft(); });
$('entries').addEventListener('input',recordDraft);
$('check').addEventListener('click',check);
$('next').addEventListener('click',advance);
$('restart').addEventListener('click',restart);
$('finishRestart').addEventListener('click',restart);
$('review').addEventListener('click',review);
$('finishReview').addEventListener('click',review);
function moveWithArrow(input, key) {
  const entry = input.closest('.entry');
  const side = input.closest('.side');
  const rows = side.querySelector('.rows');
  const row = input.closest('.posting');
  const rowIndex = [...rows.children].indexOf(row);
  const column = input.classList.contains('account') ? '.account' : '.amount';
  let target;
  if (key === 'ArrowUp') {
    target = row.previousElementSibling?.querySelector(column);
    if (!target && side.classList.contains('credit')) {
      target = entry.querySelector('.debit .rows').lastElementChild?.querySelector(column);
    } else if (!target) {
      target = entry.previousElementSibling?.querySelector('.credit .rows')?.lastElementChild?.querySelector(column);
    }
  }
  if (key === 'ArrowDown') {
    target = row.nextElementSibling?.querySelector(column);
    if (!target && side.classList.contains('debit')) {
      const otherRows = entry.querySelector('.credit .rows').children;
      target = otherRows[Math.min(rowIndex, otherRows.length - 1)]?.querySelector(column);
    } else if (!target) {
      target = entry.nextElementSibling?.querySelector('.debit .rows')?.firstElementChild?.querySelector(column);
    }
  }
  if (key === 'ArrowRight') {
    if (column === '.account') target = row.querySelector('.amount');
    else if (side.classList.contains('debit')) {
      const otherRows = entry.querySelector('.credit .rows').children;
      target = otherRows[Math.min(rowIndex, otherRows.length - 1)]?.querySelector('.account');
    }
  }
  if (key === 'ArrowLeft') {
    if (column === '.amount') target = row.querySelector('.account');
    else if (side.classList.contains('credit')) {
      const otherRows = entry.querySelector('.debit .rows').children;
      target = otherRows[Math.min(rowIndex, otherRows.length - 1)]?.querySelector('.amount');
    }
  }
  if (target) target.focus();
}

document.addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (event.repeat && !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
    if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
    return;
  }
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey || event.target.matches('#entries input, #check, #next'))) {
    event.preventDefault();
    if (checked) advance(); else check();
    return;
  }
  if (checked || !state.current) return;
  if (event.key === ' ' && event.target.matches('#entries input') && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    event.preventDefault();
    const side = event.target.closest('.side').classList.contains('debit') ? 'debit' : 'credit';
    const row = inputRow(side);
    event.target.closest('.posting').after(row);
    row.querySelector('.account').focus();
    recordDraft();
    return;
  }
  const key = event.key.toLowerCase();
  if (event.altKey && !event.ctrlKey && ['n', 'c', 'b'].includes(key)) {
    event.preventDefault();
    if (key === 'b') {
      addEntry(undefined, true);
      recordDraft();
      return;
    }
    const entry = document.activeElement.closest('.entry') || $('entries').lastElementChild;
    const side = key === 'n' ? 'debit' : 'credit';
    const rows = entry.querySelector(`.${side} .rows`);
    const lastRow = rows.lastElementChild;
    if (lastRow && !lastRow.querySelector('.account').value && !lastRow.querySelector('.amount').value) {
      lastRow.querySelector('input').focus();
    } else {
      const row = inputRow(side);
      rows.append(row);
      row.querySelector('input').focus();
      recordDraft();
    }
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) && event.target.matches('#entries input') && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    event.preventDefault();
    moveWithArrow(event.target, event.key);
  }
});
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (!saved || !Array.isArray(saved.queue) || !Array.isArray(saved.mistakes) || !saved.queue.every(id => byId.has(id)) || (saved.current && !byId.has(saved.current))) throw new Error('Invalid saved progress');
  state = saved;
} catch { state = freshState(); }
updateProgress();
if (state.current) renderQuestion(); else advance();
