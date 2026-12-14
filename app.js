"use strict";

const $ = selector => document.querySelector(selector);
const content = $("#content");
const storeKey = "fopd-trainer-v1";
const nav = [
  ["home", "Обзор", "home"], ["theory", "Теория", "book"], ["test", "Тестирование", "check"],
  ["practice", "Практика", "diode"], ["exam", "Пробный зачёт", "ticket"], ["errors", "Работа над ошибками", "target"]
];
const iconPaths = {
  home: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6",
  book: "M12 5v15m0-14c-3-3-6-3-9-2v14c3-1 6-1 9 2 3-3 6-3 9-2V4c-3-1-6-1-9 2z",
  check: "M8 4h8m-8 0V2h8v2M8 4H5v17h14V4h-3M8 13l3 3 5-6",
  diode: "M2 12h5m10 0h5M7 6l10 6-10 6zM17 5v14",
  ticket: "M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM15 7v2m0 2v2m0 2v2",
  target: "M21 12a9 9 0 1 1-9-9m4 0v5h5m-2-3-7 7m3 1a4 4 0 1 1-4-4",
  logic: "M2 8h6M2 16h6M8 5h4a7 7 0 0 1 0 14H8ZM19 12h3",
  chip: "M6 6h12v12H6zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4M10 10h4v4h-4z",
  wave: "M2 12h2c3 0 3-7 6-7s3 14 6 14 3-7 6-7",
  graph: "M4 4v16h16M8 15l4-4 3 2 5-6",
  sun: "M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  moon: "M21 14.3A9 9 0 0 1 9.7 3 9 9 0 1 0 21 14.3z",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  chevron: "m9 6 6 6-6 6",
  link: "M7 17 17 7m-7 0h7v7",
  cycle: "M20 6v5h-5m5 0a8 8 0 1 0-2 7"
};
const icon = name => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + iconPaths[name] + '"/></svg>';
const esc = escapeHtml;
const percent = score => Math.round(score * 100) + "%";
const number = i => String(i).padStart(2, "0");
const lookup = new Map([...bank, ...exercises, ...topics.map(oralQuestion)].map(item => [item.id, item]));
const emptyData = () => ({ theme: "dark", items: {}, read: [], lastExam: null });
let storageReady = true;

function readData() {
  try {
    const raw = localStorage.getItem(storeKey);
    if (!raw) return emptyData();
    const saved = JSON.parse(raw);
    return {
      theme: saved.theme === "light" ? "light" : "dark",
      items: Object.fromEntries(Object.entries(saved.items || {}).filter(([id, value]) =>
        lookup.has(id) && Number.isInteger(value?.attempts) && value.attempts > 0 &&
        Number.isFinite(value.score) && value.score >= 0 && value.score <= value.attempts &&
        Number.isFinite(value.last) && value.last >= 0 && value.last <= 1)),
      read: Array.isArray(saved.read) ? saved.read.filter(id => Number.isInteger(id) && topics[id - 1]) : [],
      lastExam: typeof saved.lastExam === "number" && saved.lastExam >= 0 && saved.lastExam <= 1 ? saved.lastExam : null
    };
  } catch {
    storageReady = false;
    return emptyData();
  }
}

let data = readData();
const save = () => {
  try {
    localStorage.setItem(storeKey, JSON.stringify(data));
    storageReady = true;
  } catch {
    storageReady = false;
  }
};

const statistics = () => {
  const subjects = topics.map(subject => ({ subject, attempts: 0, score: 0, errors: 0, seen: data.read.includes(subject.id) }));
  let attempts = 0, score = 0, mistakes = 0, choices = 0, correctChoices = 0;
  Object.entries(data.items).forEach(([id, value]) => {
    const item = lookup.get(id);
    if (!item) return;
    attempts += value.attempts;
    score += value.score;
    const wrong = Number(value.last < 1);
    mistakes += wrong;
    if (item.options) {
      choices += value.attempts;
      correctChoices += value.score;
    }
    const subject = subjects[item.topic - 1];
    subject.attempts += value.attempts;
    subject.score += value.score;
    subject.errors += wrong;
  });
  return { subjects, attempts, score, mistakes, choices, correctChoices,
    covered: subjects.filter(subject => subject.attempts > 0).length,
    read: new Set(data.read).size };
};

function record(item, score) {
  const current = data.items[item.id] ?? { attempts: 0, score: 0, last: 0 };
  data.items[item.id] = { attempts: current.attempts + 1, score: current.score + score, last: score };
  save();
}

const state = {
  questions: null, testFilter: { topic: "all", level: "all", length: "10" },
  practiceFilter: "all", practice: null, exam: null, retry: null
};

const button = (text, action, css = "subtle", id = "") =>
  '<button type="button" class="button ' + css + '" data-action="' + action + '"' + (id ? ' data-id="' + id + '"' : "") + '>' + text + '</button>';
const link = (text, hash, css = "subtle") => '<a class="button ' + css + '" href="#' + hash + '">' + text + '</a>';
const pageHead = (title, subtitle = "") => '<div class="page-head"><h1>' + title + '</h1>' + (subtitle ? '<p class="muted">' + subtitle + '</p>' : '') + '</div>';
const meter = (value, max, title) => '<progress class="meter" value="' + value + '" max="' + max + '" aria-label="' + esc(title) + '"></progress>';
const tag = (text, css = "") => '<span class="badge ' + css + '">' + esc(text) + '</span>';
const subjectName = id => topics[id - 1].title;
const refLinks = refs => '<div class="source-list">Источники<ul>' + refs.map(([key, locator]) => {
  const [name] = sources[key];
  return '<li>' + esc(name) + ' <span>· ' + esc(locator) + '</span></li>';
}).join("") + '</ul></div>';

function route() {
  const [view, sub] = location.hash.slice(1).split("/");
  return { view: nav.some(([id]) => id === view) ? view : "home", sub };
}

function chrome(view, stats) {
  $("#brand-symbol").innerHTML = icon("wave");
  $("#navigation").innerHTML = nav.map(([id, name, glyph]) =>
    '<a class="nav-link" href="#' + id + '"' + (view === id ? ' aria-current="page"' : '') + '>' + icon(glyph) + esc(name) + '</a>').join("");
  $("#breadcrumb").innerHTML = '<span>Подготовка</span>' + icon("chevron") + '<strong>' + esc(nav.find(([id]) => id === view)[1]) + '</strong>';
  $("#rail-progress").innerHTML = '<div class="row split"><strong>Охват тем</strong><strong class="mono">' +
    stats.covered + '/' + topics.length + '</strong></div>' + meter(stats.covered, topics.length, "Темы с ответами") +
    '<p>Темы, по которым уже есть ответ</p>';
  document.documentElement.dataset.theme = data.theme;
  const light = data.theme === "light";
  $("#theme").innerHTML = icon(light ? "moon" : "sun") + (light ? "Тёмная тема" : "Светлая тема");
}

const heroArt = '<svg class="hero-art" viewBox="0 0 460 255" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
  '<defs><pattern id="screen-grid" width="23" height="23" patternUnits="userSpaceOnUse"><path d="M23 0H0V23" fill="none" stroke="currentColor" opacity=".18"/></pattern>' +
  '<linearGradient id="screen-fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".27" stop-color="white" stop-opacity=".85"/><stop offset="1" stop-color="white"/></linearGradient>' +
  '<mask id="screen-mask"><rect width="460" height="255" fill="url(#screen-fade)"/></mask></defs>' +
  '<g mask="url(#screen-mask)"><rect x="2" y="12" width="458" height="231" fill="url(#screen-grid)"/>' +
  '<path d="M0 128H460M92 12V242" stroke="currentColor" opacity=".26"/>' +
  '<path d="M0 129C24 129 25 144 47 144S73 116 93 116 117 153 137 153 161 76 185 76 211 187 239 187 262 57 292 57 318 171 343 171 375 105 400 105 424 147 461 147" fill="none" stroke="currentColor" stroke-width="2.5"/>' +
  '<circle cx="292" cy="57" r="4" fill="currentColor"/><circle cx="239" cy="187" r="3.5" fill="currentColor"/><text x="104" y="29">U, В</text><text x="419" y="224">t</text></g></svg>';

function home(stats) {
  const metrics = [
    ["book", topics.length, "вопросов зачёта"],
    ["check", bank.length, "вопросов для тестов"],
    ["diode", exercises.length, "вариантов практики"]
  ];
  return '<section class="hero"><div class="hero-copy"><p class="kicker">Подготовка к зачёту · ИТ-2</p><h1>Тренажёр ФОПД</h1>' +
    '<p>Разбери теорию, реши задачи по ПР1 и ЛР4 и проверь себя на пробном билете.</p><div class="row">' +
    link("Начать тест " + icon("arrow"), "test", "primary") + link("Открыть теорию", "theory") + '</div></div>' + heroArt + '</section>' +
    '<div class="metric-grid">' + metrics.map(([glyph, value, name]) =>
      '<div class="card metric"><span class="metric-icon">' + icon(glyph) + '</span><div><strong>' + value + '</strong><small>' + name + '</small></div></div>').join("") + '</div>' +
    '<div class="home-grid"><section><div class="section-head"><h2>Блоки подготовки</h2></div><div class="block-grid">' +
    blocks.map(block => '<a class="card block" href="#theory/' + block.from + '"><div class="row"><span class="block-icon">' + icon(block.icon) +
      '</span><span class="mono">Вопросы ' + number(block.from) + '–' + number(block.to) + '</span>' + icon("arrow") + '</div>' +
      '<h3>' + esc(block.title) + '</h3><p class="muted small">' + esc(block.description) + '</p></a>').join("") + '</div></section>' +
    '<section class="stack"><div><div class="section-head"><h2>Практика и зачёт</h2></div><div class="card shortcuts">' +
    '<a href="#practice"><span class="block-icon">' + icon("diode") + '</span><div><h3>Практические задания</h3><p class="muted">Ограничители и триггеры</p></div>' + icon("chevron") + '</a>' +
    '<a href="#exam"><span class="block-icon">' + icon("ticket") + '</span><div><h3>Пробный билет</h3><p class="muted">Теория, задача и допвопросы</p></div>' + icon("chevron") + '</a></div></div>' +
    '<div class="card"><div class="row split"><h3>Мой прогресс</h3><span class="topic-no">' + stats.covered + '/26</span></div>' +
    meter(stats.covered, topics.length, "Охват тем") + '<p class="note">' + (stats.attempts
      ? 'Темы с ответами. ' + (stats.choices ? 'Правильных ответов с выбором — ' + percent(stats.correctChoices / stats.choices) + '.' : '')
      : 'Пройди тест или реши задачу, чтобы увидеть статистику.') + '</p>' +
    '<p class="small"><a class="inline" href="#errors">Открыть прогресс и ошибки</a></p></div></section></div>' +
    '<div class="source-note">' + icon("book") + '<span>По официальному списку «Вопросы к зачету ИТ-2 2026»</span></div>';
}

function theory(id) {
  const subject = topics[id - 1] ?? topics[0];
  const saved = data.read.includes(subject.id);
  return '<div class="layout-study"><aside class="card catalog" aria-label="Список вопросов зачёта">' + blocks.map(block =>
    '<details' + (subject.id >= block.from && subject.id <= block.to ? " open" : "") + '><summary>' + esc(block.title) + '</summary>' +
    topics.slice(block.from - 1, block.to).map(item =>
      '<a href="#theory/' + item.id + '"' + (subject === item ? ' aria-current="page"' : "") + '><span class="mono">' + number(item.id) +
      '</span><span>' + esc(item.title) + (data.read.includes(item.id) ? " ✓" : "") + '</span></a>').join("") + '</details>').join("") +
    '</aside><article class="card article"><p class="kicker">Вопрос ' + number(subject.id) + ' / ' + topics.length + '</p><h1>' + esc(subject.title) + '</h1>' +
    '<section class="article-section callout"><h2>Краткий ответ на зачёте</h2><p>' + esc(subject.oral) + '</p></section>' +
    '<section class="article-section"><h2>Как это работает</h2>' + subject.details.map(paragraph => '<p>' + esc(paragraph) + '</p>').join("") +
    theoryVisual(subject.visual) + '</section><section class="article-section"><h2>Формулы и пример</h2><p class="formula">' + esc(subject.formula) + '</p><p>' +
    esc(subject.example) + '</p></section><section class="article-section callout warn"><h3>Типичная ошибка</h3><p>' + esc(subject.mistake) + '</p></section>' +
    refLinks([["official", "вопрос № " + subject.id], ...subject.refs]) + '<div class="row article-section">' +
    button(saved ? "✓ Изучено" : "Отметить изученной", "mark-read", saved ? "subtle" : "primary", subject.id) +
    link("Тест по теме", "test/topic-" + subject.id) +
    (subject.id < topics.length ? link("Следующая тема " + icon("arrow"), "theory/" + (subject.id + 1)) : "") + '</div></article></div>';
}

function shuffled(values) {
  const output = [...values];
  for (let i = output.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [output[i], output[j]] = [output[j], output[i]];
  }
  return output;
}
const slot = item => ({
  item, options: item.options ? shuffled(item.options) : null,
  answer: "", work: {}, checks: [], revealed: false, score: null
});
const getTestPool = ({ topic, level }) => bank.filter(item => {
  const group = topic.startsWith("group-") ? blocks[Number(topic.slice(6))] : null;
  return (topic === "all" || (group ? item.topic >= group.from && item.topic <= group.to : item.topic === Number(topic))) &&
    (level === "all" || item.level === Number(level));
});
const selectOption = (value, title, selected) => '<option value="' + value + '"' + (String(value) === selected ? " selected" : "") + '>' + esc(title) + '</option>';

function testSetup() {
  const filter = state.testFilter;
  const pool = getTestPool(filter);
  return pageHead("Тестирование", "Выбери темы и сложность. Вопросы и варианты ответа перемешиваются при каждом запуске.") +
    '<section class="card"><h2>Настройки теста</h2><div class="form-grid">' +
    '<label class="field">Тема<select data-filter="topic">' + selectOption("all", "Все темы", filter.topic) +
    '<optgroup label="Блоки">' + blocks.map((block, i) => selectOption("group-" + i, block.title, filter.topic)).join("") + '</optgroup>' +
    '<optgroup label="Вопросы зачёта">' + topics.map(subject => selectOption(subject.id, number(subject.id) + ". " + subject.title, filter.topic)).join("") + '</optgroup></select></label>' +
    '<label class="field">Сложность<select data-filter="level">' + selectOption("all", "Все уровни", filter.level) +
    difficulty.map((name, i) => selectOption(i, name, filter.level)).join("") + '</select></label>' +
    '<label class="field">Количество<select data-filter="length">' + ["5","10","20","all"].map(n => selectOption(n, n === "all" ? "Все доступные" : n, filter.length)).join("") +
    '</select></label></div><div class="row split"><p class="muted small" id="pool-count">Доступно ' + pool.length + ' · в тесте ' + sessionLength(pool) + '</p>' +
    button("Начать тест " + icon("arrow"), "start-test", "primary") + '</div></section>';
}

const sessionLength = pool => state.testFilter.length === "all" ? pool.length : Math.min(pool.length, Number(state.testFilter.length));
const questionInput = (entry, key) => {
  if (entry.options) {
    return '<fieldset><legend>Выбери один ответ</legend>' + entry.options.map((option, i) =>
      '<label class="option"><input type="radio" name="answer-' + key + '" value="' + i + '" data-entry="' + key + '" data-edit="choice"' +
      (entry.answer === option ? " checked" : "") + (entry.revealed ? " disabled" : "") + '><span>' + esc(option) + '</span></label>').join("") + '</fieldset>';
  }
  return '<label class="field">Твой ответ<textarea placeholder="Напиши ответ своими словами" data-entry="' + key + '" data-edit="text"' +
    (entry.revealed ? " readonly" : "") + '>' + esc(entry.answer) + '</textarea></label>';
};

function criteria(entry, key) {
  if (!entry.item.criteria || entry.score !== null) return "";
  return '<fieldset><legend>Зачти только те пункты, которые полностью объяснил в своём ответе.</legend>' +
    entry.item.criteria.map((criterion, i) => '<label class="option"><input type="checkbox" data-entry="' + key + '" data-edit="criterion" value="' + i + '"' +
      (entry.checks[i] ? " checked" : "") + '><span>' + esc(criterion) + '</span></label>').join("") + '</fieldset>';
}

function questionFeedback(entry, key) {
  if (!entry.revealed) return "";
  const { item } = entry;
  if (entry.options) {
    return '<div class="feedback ' + (entry.score === 0 ? "bad" : "") + '"><p class="status-txt">' + (entry.score === 1 ? "Верно" : "Есть ошибка") + '</p>' +
      '<p><strong>Твой ответ</strong> ' + esc(entry.answer || "Пропущен") + '</p><p><strong>Правильный ответ</strong> ' + esc(item.correct) + '</p><p>' +
      esc(item.explanation) + '</p><a class="inline small" href="#theory/' + item.topic + '">Повторить тему</a></div>';
  }
  return '<div class="feedback"><h2>Эталон для самопроверки</h2><div>' +
    item.model.split("\n\n").map(paragraph => '<p>' + esc(paragraph) + '</p>').join("") + '</div>' +
    (entry.score === null ? criteria(entry, key) : '<p class="status-txt">Самооценка ' + percent(entry.score) + '</p>') +
    '<a class="inline small" href="#theory/' + item.topic + '">Полное объяснение темы</a></div>';
}

function questionCard(entry, key, examTitle = "") {
  const { item } = entry;
  return '<section class="card question' + (examTitle ? " exam-part" : "") + '">' +
    '<div class="row">' + tag(subjectName(item.topic)) + (typeof item.level === "number" ? tag(difficulty[item.level]) : "") + '</div>' +
    (examTitle ? '<p class="kicker" style="margin-top:12px">' + esc(examTitle) + '</p>' : "") +
    '<h2>' + esc(item.prompt) + '</h2>' + questionInput(entry, key) + questionFeedback(entry, key) + '</section>';
}

function entryControls(entry, key, isPractice = false) {
  if (!entry.revealed) {
    return '<div class="row end">' + button("Пропустить", "skip-entry", "subtle", key) +
      button(isPractice || !entry.options ? "Показать решение" : "Проверить ответ", "reveal-entry", "primary", key) + '</div>';
  }
  if (entry.score === null) return '<div class="row end">' + button("Сохранить самооценку", "score-entry", "primary", key) + '</div>';
  if (key === "quiz" || key === "retry") return '<div class="row end">' +
    button(key === "retry" ? "К списку ошибок" : "Дальше " + icon("arrow"), key === "retry" ? "close-retry" : "next-test", "primary") + '</div>';
  return '<div class="row end">' + button("Новый вариант", "random-practice", "primary") + '</div>';
}

function testView() {
  const session = state.questions;
  if (!session) return testSetup();
  if (session.done) {
    const average = session.slots.reduce((sum, entry) => sum + entry.score, 0) / session.slots.length;
    return pageHead("Тест завершён") + '<div class="card stack"><h2>' + percent(average) + ' баллов</h2><p class="muted">Ответов ' + session.slots.length +
      '. Задания с выбором оценены автоматически. Баллы за свободные ответы даны по твоей самопроверке.</p><div class="result-list">' +
      session.slots.map(({ item, score }) => '<div class="result-row"><p><a href="#theory/' + item.topic + '">' + esc(subjectName(item.topic)) +
        '</a><br><span class="small muted">' + esc(item.prompt) + '</span></p><strong>' + percent(score) + '</strong></div>').join("") +
      '</div><div class="row">' + button("Новый тест", "clear-test", "primary") + link("Повторить ошибки", "errors") + '</div></div>';
  }
  const entry = session.slots[session.index];
  return '<div class="narrow"><div class="row split session-status"><strong>Вопрос ' + (session.index + 1) + ' из ' + session.slots.length +
    '</strong>' + button("К настройкам", "clear-test", "subtle") + '</div>' + meter(session.index + Number(entry.score !== null), session.slots.length, "Выполнено вопросов") +
    '<div class="stack" style="margin-top:14px">' + questionCard(entry, "quiz") + entryControls(entry, "quiz") + '</div></div>';
}

function exerciseLabel(key, item) {
  return item.inverted && (key === "R" || key === "S") ? key + "̅" : key;
}

function readSketch(entry) {
  return Object.entries(entry.work).filter(([, value]) => value.trim() !== "" && Number.isFinite(Number(value.replace(",", "."))))
    .map(([index, value]) => [Number(index) / 8, Number(value.replace(",", "."))]);
}

function exerciseWorkspace(entry, key) {
  const item = entry.item;
  if (!item.rows) {
    const inputRow = Array.from({ length: 9 }, (_, i) => '<td><input class="small-field" type="text" inputmode="decimal" aria-label="Uвых при t=' +
      ruNumber(item.period * i / 8) + ' мс" data-entry="' + key + '" data-edit="work" data-index="' + i + '" value="' + esc(entry.work[i] ?? "") + '"' +
      (entry.revealed ? " readonly" : "") + '></td>').join("");
    return figure("Схема ограничителя", limiterCircuit(item)) +
      '<figure class="figure"><div data-preview="' + key + '">' + analogPlot(item, false, readSketch(entry)) + '</div><figcaption>Серая линия — Uвх. Впиши ниже опорные точки Uвых, чтобы отметить их на графике.</figcaption></figure>' +
      '<div class="table-wrap"><table><thead><tr><th scope="col">t, мс</th>' +
      Array.from({ length: 9 }, (_, i) => '<th scope="col">' + ruNumber(item.period * i / 8) + '</th>').join("") +
      '</tr></thead><tbody><tr><th scope="row">Uвых, В</th>' + inputRow + '</tr></tbody></table></div>';
  }
  const inputNames = item.keys.map(name => exerciseLabel(name, item));
  const selectRow = (output, offset) => item.rows.map((_, i) => {
    const index = offset + i;
    return '<td><select class="small-field" aria-label="' + output + ', интервал ' + i + '" data-entry="' + key + '" data-edit="work" data-index="' + index +
      '"' + (entry.revealed ? " disabled" : "") + '>' + ["","0","1","?"].map(value => selectOption(value, value || "·", entry.work[index] ?? "")).join("") + '</select></td>';
  }).join("");
  return figure("Схема подключения", triggerCircuit(item)) +
    '<figure class="figure"><div data-preview="' + key + '">' + attemptDigital(entry) + '</div><figcaption>Каждый столбец соответствует интервалу диаграммы. На границе интервалов смотри, изменилось ли C.</figcaption></figure>' +
    '<div class="table-wrap"><table><thead><tr><th scope="col">Интервал</th>' + item.rows.map((_, i) => '<th scope="col">' + i + '</th>').join("") +
    '</tr></thead><tbody>' + inputNames.map((name, i) => '<tr><th scope="row">' + name + '</th>' + item.rows.map(row => '<td>' + row[item.keys[i]] + '</td>').join("") + '</tr>').join("") +
    '<tr><th scope="row">Q</th>' + selectRow("Q", 0) + '</tr><tr><th scope="row">Q̅</th>' + selectRow("Q̅", item.rows.length) + '</tr></tbody></table></div>';
}

const digit = value => value === "0" || value === "1" ? Number(value) : value;
function attemptDigital(entry) {
  const { item, work } = entry;
  const clock = item.rows.map(row => row.C);
  const defined = item.keys.map(key => [exerciseLabel(key, item), item.rows.map(row => row[key])]);
  return digitalPlot([...defined, ["Q", item.rows.map((_, i) => digit(work[i]))],
    ["Q̅", item.rows.map((_, i) => digit(work[item.rows.length + i]))]], "Диаграмма к заданию", item.edge, clock);
}

function exerciseSolution(entry, key) {
  if (!entry.revealed) return "";
  const { item } = entry;
  let diagrams;
  if (item.rows) {
    const inputs = item.keys.map(name => [exerciseLabel(name, item), item.rows.map(row => row[name])]);
    if (item.count && item.kind === "D") inputs.push(["D", item.answers.map(pair => pair[1])]);
    const labels = item.keys.map(name => exerciseLabel(name, item));
    diagrams = figure("Эталонная временная диаграмма", digitalPlot([...inputs,
      ["Q", item.answers.map(pair => pair[0])], ["Q̅", item.answers.map(pair => pair[1])]], "Эталонные состояния по интервалам", item.edge, item.rows.map(row => row.C))) +
      dataTable(["Интервал", ...labels, "Q", "Q̅"], item.rows.map((row, i) => [i, ...item.keys.map(name => row[name]), ...item.answers[i]]), "Таблица состояний");
  } else {
    diagrams = '<figure class="figure">' + analogPlot(item, true) + '<div class="trace-legend"><span>Uвх</span><span>Uвых</span></div><figcaption>Длительность одного периода ' + ruNumber(item.period) + ' мс</figcaption></figure>';
  }
  return '<div class="feedback"><h2>Пошаговое решение</h2><ol>' + item.steps.map(step => '<li>' + esc(step) + '</li>').join("") + '</ol>' +
    diagrams + (entry.score === null ? criteria(entry, key) : '<p class="status-txt">Самооценка ' + percent(entry.score) + '</p>') + refLinks(item.refs) + '</div>';
}

function exerciseCard(entry, key, title = "") {
  const { item } = entry;
  return '<section class="card task-card">' + (title ? '<p class="kicker">' + esc(title) + '</p>' : tag(item.type)) +
    '<h2 class="exercise-heading">' + esc(item.title) + '</h2><p>' + esc(item.prompt) + '</p>' + exerciseWorkspace(entry, key) +
    '<label class="field">Ход решения<textarea data-entry="' + key + '" data-edit="text" placeholder="Укажи правило переключения, расчёт или интервалы"' +
    (entry.revealed ? " readonly" : "") + '>' + esc(entry.answer) + '</textarea></label>' + exerciseSolution(entry, key) + '</section>';
}

function practiceView() {
  if (state.practice) return '<div class="narrow stack"><div class="row split"><strong>Практическое задание</strong>' +
    button("К выбору заданий", "close-practice") + '</div>' + exerciseCard(state.practice, "practice") + entryControls(state.practice, "practice", true) + '</div>';
  const list = exercises.filter(item => state.practiceFilter === "all" || item.type === state.practiceFilter);
  return pageHead("Практические задания", "Решай ограничители по образцу ПР1 и исследуй триггеры из ЛР4. Эталонные схемы и расчёты откроются после ответа.") +
    '<section class="card stack"><div class="row split"><label class="field">Работа<select data-practice-filter>' +
    [["all","ПР1 и ЛР4"],["ПР1","ПР1 · ограничители"],["ЛР4","ЛР4 · триггеры"]].map(([value,name]) => selectOption(value,name,state.practiceFilter)).join("") +
    '</select></label>' + button("Случайный вариант " + icon("cycle"), "random-practice", "primary") + '</div><div class="task-list">' +
    list.map(item => button('<span>' + esc(item.title) + '<small>' + item.type + ' · ' + (data.items[item.id] ? 'был ответ' : 'новое задание') +
      '</small></span>', "open-practice", "subtle task-link", item.id)).join("") + '</div></section>';
}

function newExam() {
  const theory = shuffled(topics).slice(0, 2);
  const type = Math.random() < 0.5 ? "ПР1" : "ЛР4";
  const task = shuffled(exercises.filter(item => item.type === type))[0];
  const seen = new Set(theory.map(subject => subject.id));
  const supplement = shuffled(blocks).slice(0, 3).map(block => {
    const item = shuffled(bank.filter(q => q.topic >= block.from && q.topic <= block.to && !seen.has(q.topic) && q.topic !== task.topic))[0];
    seen.add(item.topic);
    return item;
  });
  state.exam = {
    phase: "answer",
    slots: [...theory.map(oralQuestion), task, ...supplement].map(slot),
    result: null
  };
}

function examView() {
  const exam = state.exam;
  if (!exam) return pageHead("Пробный зачёт", "Два вопроса по темам зачёта, одна практическая задача и три дополнительных вопроса из разных блоков курса.") +
    '<section class="card stack"><p>Билет составляется случайно. Решения откроются, когда завершишь весь билет. После этого сравни свободные ответы с эталонами и отметь критерии.</p>' +
    '<p class="muted small">Баллы за два вопроса теории — по 25%, за задачу — 30%, за три дополнительных вопроса вместе — 20%.</p>' +
    '<div>' + button("Собрать билет " + icon("arrow"), "start-exam", "primary") + '</div></section>';
  if (exam.phase === "result") {
    const weak = [...new Set(exam.slots.filter(entry => entry.score < 1).map(entry => entry.item.topic))];
    const readiness = exam.result >= .85 ? "Высокая готовность по этому билету" : exam.result >= .65 ? "Основные ответы получаются" : "Нужно повторить материал";
    return pageHead("Результат пробного зачёта") + '<section class="card stack"><h2>' + percent(exam.result) + ' · ' + readiness + '</h2>' +
      meter(exam.result, 1, "Ориентировочная готовность") + '<p class="muted">Оценка относится к этому билету и учитывает твою самопроверку. По выбору ответа засчитывается только верный вариант.</p>' +
      '<div class="result-list">' + exam.slots.map(({ item, score }, i) => '<div class="result-row"><p><strong>' + partName(i) + '</strong><br>' +
        esc(item.title || item.prompt) + '</p><strong>' + percent(score) + '</strong></div>').join("") + '</div>' +
      (weak.length ? '<div><h3>Что повторить</h3><ul>' + weak.map(id => '<li><a class="inline" href="#theory/' + id + '">' + esc(subjectName(id)) + '</a></li>').join("") +
        '</ul></div>' : '<p>Все пункты этого билета зачтены.</p>') + '<div class="row">' + button("Посмотреть разбор", "exam-review") +
      button("Новый билет", "start-exam", "primary") + link("Работа над ошибками", "errors") + '</div></section>';
  }
  const responding = exam.phase === "answer";
  return pageHead(responding ? "Пробный билет" : "Разбор билета", responding
    ? "Решения скрыты до завершения билета."
    : "Проверь свои ответы по эталонам. Для свободных ответов отметь только те пункты, которые выполнил полностью.") +
    '<div class="narrow stack">' + exam.slots.map((entry, i) => entry.item.type
      ? exerciseCard(entry, "exam-" + i, partName(i)) : questionCard(entry, "exam-" + i, partName(i))).join("") +
    '<div class="card row split exam-foot"><p id="exam-count" class="small muted">' +
    (responding ? exam.slots.filter(answered).length + ' из ' + exam.slots.length + ' ответов заполнено' : 'Ориентир готовности по этому билету') +
    '</p>' + (responding ? button("Завершить билет", "finish-exam", "primary")
      : button(exam.result === null ? "Подсчитать результат" : "К результату", "score-exam", "primary")) + '</div></div>';
}

const partName = index => index < 2 ? "Теория " + (index + 1) : index === 2 ? "Практическая задача" : "Дополнительный вопрос " + (index - 2);
const answered = entry => Boolean(entry.answer.trim() || Object.values(entry.work).some(value => value.trim()));

function errorsView(stats) {
  const pending = Object.entries(data.items).filter(([, record]) => record.last < 1).sort((a,b) => a[1].last - b[1].last);
  if (state.retry) {
    const entry = state.retry;
    return pageHead("Повтор задания") + '<div class="narrow stack"><div>' + button("К списку ошибок", "close-retry") + '</div>' +
      (entry.item.type ? exerciseCard(entry, "retry") : questionCard(entry, "retry")) + entryControls(entry, "retry", Boolean(entry.item.type)) + '</div>';
  }
  return pageHead("Работа над ошибками", "Повторяй незачтённые задания и смотри, по каким вопросам нужно больше практики.") +
    '<div class="metric-grid"><div class="card metric"><span class="metric-icon">' + icon("check") + '</span><div><strong>' + stats.attempts + '</strong><small>ответов</small></div></div>' +
    '<div class="card metric"><span class="metric-icon">' + icon("graph") + '</span><div><strong>' + (stats.choices ? percent(stats.correctChoices/stats.choices) : "—") +
    '</strong><small>верных с выбором</small></div></div><div class="card metric"><span class="metric-icon">' + icon("target") + '</span><div><strong>' + stats.mistakes +
    '</strong><small>заданий к повтору</small></div></div></div>' +
    '<div class="stack"><section class="card"><div class="section-head"><h2>Задания к повтору</h2>' +
    (pending.length ? button("Повторить случайное", "random-retry", "primary") : "") + '</div>' +
    (pending.length ? '<div class="result-list">' + pending.map(([id, value]) => {
      const item = lookup.get(id);
      return '<div class="result-row"><p><a class="inline small" href="#theory/' + item.topic + '">' + esc(subjectName(item.topic)) +
        '</a><br>' + esc(item.title || item.prompt) + '</p><div class="row">' + tag(percent(value.last), "weak") + button("Повторить", "open-retry", "subtle", item.id) + '</div></div>';
    }).join("") + '</div>' : '<p class="muted">Здесь появятся задания с неверным или неполным ответом. После полного зачёта задание исчезнет из списка.</p>') + '</section>' +
    '<section class="card"><div class="section-head"><h2>Все 26 тем</h2><span class="muted small">Изучено ' + stats.read + '/26</span></div>' +
    '<p class="muted small">Сильная тема — от 80% среднего балла при двух и более попытках. Повтори тему, если средний балл ниже 60% или осталось незачтённое задание.</p>' +
    '<div class="table-wrap"><table><thead><tr><th scope="col">Тема</th><th scope="col">Ответов</th><th scope="col">Средний балл</th><th scope="col">Состояние</th></tr></thead><tbody>' +
    stats.subjects.map(({ subject, attempts, score, errors, seen }) => {
      const ratio = attempts ? score / attempts : 0;
      const assessment = !attempts ? tag(seen ? "Изучена" : "Нет ответов") : errors || ratio < .6 ? tag("Повторить", "weak") :
        attempts >= 2 && ratio >= .8 ? tag("Сильная тема", "good") : tag("В работе");
      return '<tr><td><a href="#theory/' + subject.id + '">' + number(subject.id) + '. ' + esc(subject.title) + '</a></td><td>' + attempts +
        '</td><td>' + (attempts ? percent(ratio) : "—") + '</td><td>' + assessment + '</td></tr>';
    }).join("") + '</tbody></table></div><div class="row split"><p class="muted small">' +
    (data.lastExam === null ? "Пробный зачёт ещё не оценён." : "Последний пробный зачёт · " + percent(data.lastExam)) + '</p>' +
    button("Сбросить результаты", "reset-data", "danger") + '</div></section></div>';
}

function entryFor(key) {
  if (key === "quiz") return state.questions?.slots[state.questions.index];
  if (key === "practice" || key === "retry") return state[key];
  if (key?.startsWith("exam-")) return state.exam?.slots[Number(key.slice(5))];
  return null;
}

function render(focus = false) {
  const { view, sub } = route();
  const stats = statistics();
  chrome(view, stats);
  const screens = {
    home: () => home(stats), theory: () => theory(Number(sub)), test: testView,
    practice: practiceView, exam: examView, errors: () => errorsView(stats)
  };
  content.innerHTML = (!storageReady ? '<p class="callout warn">Браузер ограничил локальное хранилище. Прогресс доступен до закрытия страницы.</p>' : "") + screens[view]();
  if (focus) {
    window.scrollTo({ top: 0, behavior: "instant" });
    content.focus({ preventScroll: true });
  }
}

function update(routeChanged = false) {
  const { view, sub } = route();
  if (view === "test" && sub?.startsWith("topic-") && topics[Number(sub.slice(6)) - 1]) {
    const topic = sub.slice(6);
    if (routeChanged && state.testFilter.topic !== topic) {
      state.testFilter = { ...state.testFilter, topic, level: "all" };
      state.questions = null;
    }
  }
  render(routeChanged);
}

function confirmation(title, message, accept) {
  const modal = $("#confirmation");
  $("#confirmation-title").textContent = title;
  $("#confirmation-copy").textContent = message;
  $("#confirmation-accept").textContent = accept;
  modal.returnValue = "";
  modal.showModal();
  return new Promise(resolve => modal.addEventListener("close", () => resolve(modal.returnValue === "accept"), { once: true }));
}

function revealEntry(key, skipped = false) {
  const entry = entryFor(key);
  if (!entry || entry.revealed) return;
  if (!skipped && !answered(entry)) {
    const control = content.querySelector('[data-entry="' + key + '"]');
    if (control) control.focus();
    const actions = content.querySelector('[data-action="reveal-entry"]')?.parentElement;
    if (actions && !actions.querySelector("[role=alert]")) {
      const hint = document.createElement("span");
      hint.className = "text-danger small";
      hint.setAttribute("role", "alert");
      hint.textContent = "Сначала дай ответ или нажми «Пропустить».";
      actions.prepend(hint);
    }
    return;
  }
  entry.revealed = true;
  if (entry.options || !answered(entry)) {
    entry.score = Number(entry.options && entry.answer === entry.item.correct);
    if (!key.startsWith("exam-")) record(entry.item, entry.score);
  }
  render();
  const feedback = content.querySelector(".feedback");
  feedback?.scrollIntoView({ block: "nearest" });
}

function startPractice(id) {
  const item = lookup.get(id);
  if (!item?.type) return;
  state.practice = slot(item);
  render(true);
}

const commands = {
  "mark-read": id => {
    const numberId = Number(id);
    data.read = data.read.includes(numberId) ? data.read.filter(value => value !== numberId) : [...data.read, numberId];
    save();
    render();
    content.querySelector('[data-action="mark-read"]')?.focus({ preventScroll: true });
  },
  "start-test": () => {
    const pool = getTestPool(state.testFilter);
    if (!pool.length) return;
    state.questions = { index: 0, slots: shuffled(pool).slice(0, sessionLength(pool)).map(slot), done: false };
    render(true);
  },
  "next-test": () => {
    if (entryFor("quiz")?.score === null) return;
    const current = state.questions;
    if (current.index + 1 === current.slots.length) current.done = true;
    else current.index++;
    render(true);
  },
  "clear-test": () => { state.questions = null; render(true); },
  "open-practice": startPractice,
  "random-practice": () => {
    const current = state.practice?.item.id;
    const list = exercises.filter(item => item.id !== current && (state.practiceFilter === "all" || item.type === state.practiceFilter));
    if (list.length) startPractice(shuffled(list)[0].id);
  },
  "close-practice": () => { state.practice = null; render(true); },
  "reveal-entry": key => revealEntry(key),
  "skip-entry": key => {
    const entry = entryFor(key);
    if (entry && !entry.revealed) { entry.answer = ""; entry.work = {}; }
    revealEntry(key, true);
  },
  "score-entry": key => {
    const entry = entryFor(key);
    if (!entry?.revealed || entry.score !== null) return;
    entry.score = entry.checks.filter(Boolean).length / entry.item.criteria.length;
    record(entry.item, entry.score);
    render();
    content.querySelector('[data-action="next-test"], [data-action="random-practice"], [data-action="close-retry"]')?.focus({ preventScroll: true });
  },
  "open-retry": id => {
    if (!lookup.has(id)) return;
    state.retry = slot(lookup.get(id));
    render(true);
  },
  "random-retry": () => {
    const list = Object.entries(data.items).filter(([, value]) => value.last < 1).map(([id]) => id);
    if (list.length) commands["open-retry"](shuffled(list)[0]);
  },
  "close-retry": () => { state.retry = null; render(true); },
  "start-exam": () => { newExam(); render(true); },
  "finish-exam": async () => {
    const exam = state.exam;
    if (!exam || exam.phase !== "answer") return;
    const blanks = exam.slots.filter(entry => !answered(entry)).length;
    if (blanks && !await confirmation("Завершить билет?", "Пустых ответов: " + blanks + ". Они получат 0 баллов. После завершения откроются решения.", "Завершить билет")) return;
    if (exam !== state.exam || exam.phase !== "answer") return;
    exam.phase = "review";
    exam.slots.forEach(entry => {
      entry.revealed = true;
      if (entry.options) entry.score = Number(entry.answer === entry.item.correct);
      else if (!answered(entry)) entry.score = 0;
    });
    render(true);
  },
  "score-exam": () => {
    const exam = state.exam;
    if (!exam || exam.phase !== "review") return;
    if (exam.result === null) {
      exam.slots.forEach(entry => {
        if (entry.score === null) entry.score = entry.checks.filter(Boolean).length / entry.item.criteria.length;
        record(entry.item, entry.score);
      });
      const weights = [.25, .25, .30, .20/3, .20/3, .20/3];
      exam.result = Math.min(1, exam.slots.reduce((total, entry, i) => total + weights[i] * entry.score, 0));
      data.lastExam = exam.result;
      save();
    }
    exam.phase = "result";
    render(true);
  },
  "exam-review": () => { state.exam.phase = "review"; render(true); },
  "reset-data": async () => {
    if (!await confirmation("Сбросить результаты?", "Удалятся ответы, оценки пробного зачёта, отметки об изучении и список ошибок в этом браузере.", "Сбросить результаты")) return;
    data = { ...emptyData(), theme: data.theme };
    Object.assign(state, { questions: null, practice: null, exam: null, retry: null });
    save();
    render(true);
  }
};

function edit(event) {
  const field = event.target;
  const { entry: key, edit: kind, index } = field.dataset;
  if (!kind) return;
  const entry = entryFor(key);
  if (!entry) return;
  if (kind === "criterion" && event.type === "change" && entry.revealed && entry.score === null) entry.checks[Number(field.value)] = field.checked;
  if (entry.revealed) return;
  if (kind === "choice" && event.type === "change") entry.answer = entry.options[Number(field.value)];
  if (kind === "text" && event.type === "input") entry.answer = field.value;
  if (kind === "work") {
    entry.work[index] = field.value;
    const preview = content.querySelector('[data-preview="' + key + '"]');
    if (preview) preview.innerHTML = entry.item.rows ? attemptDigital(entry) : analogPlot(entry.item, false, readSketch(entry));
  }
  const count = $("#exam-count");
  if (key.startsWith("exam-") && count) count.textContent = state.exam.slots.filter(answered).length + " из " + state.exam.slots.length + " ответов заполнено";
}

content.addEventListener("click", event => {
  const trigger = event.target.closest("[data-action]");
  if (trigger) commands[trigger.dataset.action]?.(trigger.dataset.id);
});
content.addEventListener("input", edit);
content.addEventListener("change", event => {
  const field = event.target;
  if (field.dataset.filter) {
    state.testFilter[field.dataset.filter] = field.value;
    const pool = getTestPool(state.testFilter);
    $("#pool-count").textContent = "Доступно " + pool.length + " · в тесте " + sessionLength(pool);
  } else if (field.hasAttribute("data-practice-filter")) {
    state.practiceFilter = field.value;
    render();
    content.querySelector("[data-practice-filter]")?.focus({ preventScroll: true });
  } else edit(event);
});
$("#theme").addEventListener("click", () => {
  data.theme = data.theme === "dark" ? "light" : "dark";
  save();
  chrome(route().view, statistics());
});
window.addEventListener("hashchange", () => update(true));
update(true);
