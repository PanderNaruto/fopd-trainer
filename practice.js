"use strict";

const ruNumber = (value, digits = 3) =>
  new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits, useGrouping: false }).format(Math.abs(value) < 1e-10 ? 0 : value);

const diodeVariants = [
  ["pr-1", "Последовательный ограничитель · вариант отчёта", "series", 5, 2, 0.4, 50],
  ["pr-2", "Последовательный ограничитель · отрицательное смещение", "series", 5, -2, 0.5, 50],
  ["pr-3", "Последовательный ограничитель · идеальный диод", "series", 8, 4, 0, 50],
  ["pr-4", "Последовательный ограничитель · порог вне амплитуды", "series", 3, 4, 0.4, 50],
  ["pr-5", "Параллельный ограничитель · верхний порог", "shunt", 8, 2, 0.4, 50, 1000, 3000],
  ["pr-6", "Параллельный ограничитель · идеальный диод", "shunt", 10, 4, 0, 50, 1000, 1000]
];

function diodeExercise([id, title, circuit, amplitude, E, Uпр, f, Rогр, Rн]) {
  const shunt = circuit === "shunt";
  const k = shunt ? Rн / (Rогр + Rн) : 1;
  const limit = E + Uпр;
  const reversePeak = Math.max(0, E + k * amplitude);
  const threshold = limit / k;
  const norm = threshold / amplitude;
  const period = 1000 / f;
  const formatU = volts => ruNumber(volts) + " В";
  const angle = norm > -1 && norm < 1 ? Math.asin(norm) / (2 * Math.PI) : null;
  let start = angle;
  let finish = angle === null ? null : 0.5 - angle;
  if (start !== null && start < 0) start += 1;
  const intervals = start === null ? [] : start <= finish
    ? [[start, finish]] : [[0, finish], [start, 1]];
  const input = t => amplitude * Math.sin(2 * Math.PI * t);
  const output = u => shunt ? Math.min(k * u, limit) : Math.max(E, u - Uпр);
  const steps = [
    "Здесь VD — обычный диод. Ограничение сигнала получается при его прямом открывании. Модель ПР1 предполагает, что обратное напряжение остаётся в допустимых пределах. При отрицательном пике Uвх максимальный модуль обратного напряжения равен max(0, E + " + ruNumber(k) + "·" + ruNumber(amplitude) + ") = " + formatU(reversePeak) + ". Это ниже заданного предела 20 В для повторяющихся пиков.",
    shunt
      ? "При закрытом VD цепь Rогр–Rн делит входное напряжение. k = Rн/(Rогр+Rн) = " + Rн + "/(" + Rогр + "+" + Rн + ") = " + ruNumber(k) + ". Анод находится на выходе, катод — на узле E."
      : "При закрытом VD ток через Rн равен нулю, поэтому Uвых = E. Анод находится на входе, катод — на выходе.",
    shunt
      ? "Диод проводит, когда закрытая ветвь дала бы k·Uвх > E + Uпр. Отсюда порог входа Uп = (" + ruNumber(E) + " + " + ruNumber(Uпр) + ")/" + ruNumber(k) + " = " + formatU(threshold) + "."
      : "Диод проводит при Uвх − E > Uпр. Поэтому Uп = E + Uпр = " + ruNumber(E) + " + " + ruNumber(Uпр) + " = " + formatU(threshold) + ".",
    "T = 1/f = 1/" + f + " с = " + ruNumber(period) + " мс. Приводим условие к sin(2πt/T) > " + ruNumber(threshold) + "/" + ruNumber(amplitude) + " = " + ruNumber(norm) + ".",
    angle === null
      ? (norm >= 1 ? "Вершина синусоиды не превосходит порог. Интервала проводимости нет." : "Синусоида находится практически весь период выше порога.")
      : "α = arcsin(" + ruNumber(norm) + ") ≈ " + ruNumber(angle * 360, 1) + "°. Второй угол 180° − α ≈ " +
        ruNumber(finish * 360, 1) + "°. Для каждого угла t = (угол/360°)·T, отрицательное время переносим на следующий период. За 0 ≤ t < T диод проводит при t ∈ " +
        intervals.map(([lo, hi]) => (lo === 0 && norm < 0 ? "[" : "(") + ruNumber(lo * period) + "; " + ruNumber(hi * period) + ")").join(" ∪ ") +
        " мс. На остальной части периода он закрыт. На границах, где напряжение равно порогу, ток через VD обнуляется.",
    shunt
      ? "На открытом участке Uвых = E + Uпр = " + formatU(limit) + ". На закрытом участке Uвых = " + ruNumber(k) + "·Uвх. Верхняя часть графика ограничена."
      : "На открытом участке Uвых = Uвх − Uпр, на закрытом Uвых = E = " + formatU(E) + ". Нижняя часть графика ограничена."
  ];
  return {
    id, title, circuit, type: "ПР1", topic: 1, input, output, threshold, period, amplitude, E, limit,
    prompt: "Дано Uвх(t) = " + ruNumber(amplitude) + "·sin(2πft) В, f = " + f + " Гц, E = " + formatU(E) + ", Uпр = " + formatU(Uпр) + "." +
      (shunt ? " Rогр = " + Rогр + " Ом, Rн = " + Rн + " Ом." : " Напряжение E подключено к нижнему выводу Rн относительно общего провода.") +
      " Считай обратную утечку пренебрежимо малой. Для учебного диода допустимый повторяющийся обратный пик равен 20 В. Найди порог прямого открывания, интервалы состояний, максимальное обратное напряжение на VD и построй Uвых(t) на общей шкале с Uвх(t).",
    steps,
    criteria: [
      "По полярности и связям элементов нашёл порог Uвх = " + formatU(threshold) + ".",
      "Получил период, интервалы прямой проводимости и проверил обратный пик по заданному пределу.",
      "Записал Uвых на обоих участках и построил согласованную с ними временную диаграмму."
    ],
    refs: [["tasks", shunt ? "§ 1.1, пример 2, и § 1.2" : "§§ 1.1–1.2, последовательный ограничитель"],
      ...(shunt ? [] : [["pr1", "рис. 1–3, образец с Uпр = 0,4 В"]])]
  };
}

function rsOutputs(r, s, previous, inverted) {
  const reset = inverted ? 1 - r : r;
  const set = inverted ? 1 - s : s;
  if (reset && set) return inverted ? [1, 1] : [0, 0];
  if (reset) return [0, 1];
  if (set) return [1, 0];
  return previous[0] === previous[1] ? ["?", "?"] : previous;
}

function triggeredOutputs(kind, rows, edge, initial) {
  let previous = [initial, 1 - initial];
  return rows.map((row, i) => {
    const active = kind === "RS" || (i > 0 && rows[i - 1].C !== row.C && row.C === edge);
    if (active) {
      if (kind === "RS" || kind === "syncRS") {
        previous = rsOutputs(row.R, row.S, previous, Boolean(row.inv));
      } else {
        const q = kind === "D" ? (row.D ?? previous[1]) :
          row.J === row.K ? (row.J ? previous[1] : previous[0]) : row.J;
        previous = [q, 1 - q];
      }
    }
    return previous;
  });
}

function triggerExercise({ id, title, kind, initial, edge, rows, sequence, inverted, f }) {
  const count = Boolean(f);
  const simpleRS = kind === "RS";
  if (sequence) {
    rows = Array.from({ length: 9 }, (_, i) => kind === "JK" ? { J: 1, K: 1, C: i % 2 } : { C: i % 2 });
  }
  if (inverted) rows = rows.map(row => ({ ...row, inv: true }));
  const keys = Object.keys(rows[0]).filter(key => key !== "inv");
  // An initial row represents signals before the first active transition.
  const answers = triggeredOutputs(kind, rows, edge, initial);
  const typeName = kind === "syncRS" ? "Синхронный RS" : simpleRS ? "Асинхронный RS" : kind;
  const edgeName = edge === 1 ? "фронт 0→1" : "спад 1→0";
  const topic = simpleRS ? 10 : count ? 12 : 11;
  const rule = kind === "D"
    ? (count ? "D получает Q̅. При активном перепаде новое Q равно тому значению Q̅, которое было до перепада." : "На активном перепаде Q⁺=D. Между активными перепадами Q сохраняется.")
    : kind === "JK"
      ? "На активном перепаде JK=00 хранит Q, 01 сбрасывает, 10 устанавливает, 11 инвертирует."
      : (inverted ? "Активный уровень входов — 0. R̅=0 отдельно сбрасывает, S̅=0 отдельно устанавливает, 11 хранит, 00 даёт Q/Q̅=1/1."
        : "Активный уровень входов — 1. R=1 отдельно сбрасывает, S=1 отдельно устанавливает, 00 хранит, 11 даёт Q/Q̅=0/0.");
  const intervals = answers.map(([q, inverse], i) => "№" + i + " " + q + "/" + inverse).join(", ");
  return {
    id, title, kind, type: "ЛР4", topic, rows, keys, edge, count, inverted, answers,
    prompt: typeName + ". До первого воздействия Q=" + initial + ". " +
      (simpleRS ? (inverted ? "Инверсные входы активны нулём. " : "Прямые входы активны единицей. ") : "Активен " + edgeName + " входа C. Информационные входы уже стабильны к моменту перепада. ") +
      (count ? (kind === "D" ? "D соединён с Q̅. " : "J=K=1. ") + "fC=" + f + " Гц, импульсы симметричны. Найди частоту Q. " : "") +
      "Заполни Q и Q̅ в каждом интервале и объясни переходы. Для неопределённости используй «?».",
    criteria: [
      "Объяснил режим и назвал " + (simpleRS ? "активный уровень R и S." : "правильный активный перепад C."),
      "Правильно построил последовательности обоих выходов на всех интервалах.",
      count ? "Вычислил fQ = " + ruNumber(f / 2) + " Гц и пояснил деление на два."
        : (simpleRS || kind === "syncRS") ? "Различил хранение, конфликт входов и состояние после его снятия." : "Пояснил, почему выход сохраняется на пассивных интервалах."
    ],
    steps: [
      rule,
      simpleRS || kind === "syncRS" ? "После конфликта одновременный переход к хранению даёт неопределённый результат. Явная установка или сброс снова задаёт Q." :
        "Отметь на C только " + edgeName + ". Пассивный перепад не меняет ни Q, ни Q̅.",
      "После соответствующего воздействия получаем Q/Q̅: " + intervals + ".",
      ...(count ? ["На один период Q приходится два периода C, поэтому fQ=fC/2=" + f + "/2=" + ruNumber(f / 2) + " Гц."] : [])
    ],
    refs: [["labs", simpleRS ? "ЛР4, табл. 4.1–4.2 и рис. 4.2" : count ? "ЛР4, рис. 4.1, 4.3–4.4" : "ЛР4, табл. 4.3–4.7"], ["lr4", "статический и счётный режимы"]]
  };
}

const inputRows = (letters, data) => data.map(values => Object.fromEntries(letters.split("").map((letter, i) => [letter, Number(values[i])])));

const triggerVariants = [
  { id: "lr-1", title: "Асинхронный RS · прямые входы", kind: "RS", initial: 0, rows: inputRows("RS", ["00","01","00","10","11","00","01"]) },
  { id: "lr-2", title: "Асинхронный RS · инверсные входы", kind: "RS", initial: 1, inverted: true, rows: inputRows("RS", ["11","01","11","10","00","11","01"]) },
  { id: "lr-3", title: "Синхронный RS · по фронту", kind: "syncRS", initial: 0, edge: 1, rows: inputRows("RSC", ["010","011","101","100","101","110","111","000","001"]) },
  { id: "lr-4", title: "Синхронный RS · по спаду", kind: "syncRS", initial: 1, edge: 0, rows: inputRows("RSC", ["100","101","100","011","010","001","000"]) },
  { id: "lr-5", title: "D-триггер · захват по фронту", kind: "D", initial: 0, edge: 1, rows: inputRows("DC", ["10","11","01","00","01","10","11","10"]) },
  { id: "lr-6", title: "JK-триггер · четыре комбинации", kind: "JK", initial: 0, edge: 0, rows: inputRows("JKC", ["001","000","101","100","111","110","011","010"]) },
  { id: "lr-7", title: "D-триггер · счётный режим из ЛР4", kind: "D", initial: 0, edge: 1, sequence: true, f: 1000 },
  { id: "lr-8", title: "JK-триггер · счётный режим на модели JK_FF", kind: "JK", initial: 0, edge: 1, sequence: true, f: 1000 },
  { id: "lr-9", title: "D-триггер · счёт с начальной единицы", kind: "D", initial: 1, edge: 0, sequence: true, f: 1200 },
  { id: "lr-10", title: "Двухступенчатый JK · счёт по спаду", kind: "JK", initial: 1, edge: 0, sequence: true, f: 2000 }
];

const exercises = [...diodeVariants.map(diodeExercise), ...triggerVariants.map(triggerExercise)];
