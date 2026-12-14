"use strict";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function dataTable(headers, rows, caption = "") {
  return '<div class="table-wrap"><table>' +
    (caption ? '<caption>' + escapeHtml(caption) + '</caption>' : "") +
    '<thead><tr>' + headers.map(head => '<th scope="col">' + escapeHtml(head) + '</th>').join("") + '</tr></thead><tbody>' +
    rows.map(row => '<tr>' + row.map(cell => '<td>' + escapeHtml(cell) + '</td>').join("") + '</tr>').join("") + '</tbody></table></div>';
}

const line = (x1, y1, x2, y2, cls = "") => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="' + cls + '"/>';
const wire = (path, cls = "") => '<path d="' + path + '" class="' + cls + '"/>';
const label = (x, y, value, cls = "") => '<text x="' + x + '" y="' + y + '" class="' + cls + '">' + escapeHtml(value) + '</text>';
const rect = (x, y, w, h, cls = "component") => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4" class="' + cls + '"/>';
const dot = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="3" class="junction"/>';
const reference = (x, y) => wire("M" + (x-12) + " " + y + "h24m-20 5h16m-12 5h8");
const arrow = (x, y) => wire("M" + (x-6) + " " + (y-4) + "l6 4-6 4");
const svg = (title, body, width = 560, height = 220) => '<svg class="diagram" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + " " + height +
  '" role="img" aria-label="' + escapeHtml(title) + '"><title>' + escapeHtml(title) + '</title>' + body + '</svg>';
const figure = (title, diagram) => '<figure class="figure">' + diagram + '<figcaption>' + escapeHtml(title) + '</figcaption></figure>';

function diodeSymbol(x, y, reverse = false, zener = false) {
  return '<g transform="translate(' + x + ' ' + y + ') scale(' + (reverse ? -1 : 1) + ' 1)">' +
    wire("M-24 0H-12M-12 -11L9 0-12 11Z M9 -12V12M9 0H24" + (zener ? "M9 -12h-5m5 24h5" : "")) + "</g>";
}

function limiterCircuit(exercise) {
  const shunt = exercise.circuit === "shunt";
  const top = wire(shunt ? "M70 52H154M221 52H490M298 52V70M416 52V77" : "M70 52H172M220 52H490M416 52V77") +
    (shunt ? rect(154, 43, 67, 18) + label(170, 34, "Rогр") + '<g transform="translate(298 94) rotate(90)">' + diodeSymbol(0, 0) + "</g>" +
      wire("M298 118V139M298 146V174H416") + wire("M284 139h28m-21 7h14") + label(315, 98, "VD") + label(315, 142, "E") + dot(298, 52)
      : diodeSymbol(196, 52) + label(186, 31, "VD"));
  const load = rect(406, 77, 20, 39) + label(435, 102, "Rн") + wire(shunt ? "M416 116V174" : "M416 116V139M416 146V174") +
    (shunt ? "" : wire(exercise.E < 0 ? "M408 139h16M401 146h30" : "M401 139h30M408 146h16") + label(437, 146, exercise.E < 0 ? "E < 0" : "E")) +
    dot(416, 52) + reference(416, 174);
  return svg(shunt ? "Параллельный диодный ограничитель" : "Последовательный диодный ограничитель",
    top + load + dot(70, 52) + dot(490, 52) + label(60, 82, "Uвх") + label(470, 82, "Uвых"), 560, 209);
}

function analogPlot(exercise, solution, sketch = []) {
  const left = 60, right = 523, top = 29, bottom = 205;
  const max = Math.max(exercise.amplitude, exercise.threshold, Math.abs(exercise.E), exercise.limit) * 1.15;
  const xy = (t, u) => [left + t * (right - left), (top + bottom) / 2 - u / max * (bottom - top) / 2];
  const curve = fn => Array.from({ length: 129 }, (_, i) => xy(i / 128, fn(i / 128)).map(n => n.toFixed(2)).join(",")).join(" ");
  let guides = "";
  for (let i = 0; i <= 8; i++) {
    const [x] = xy(i / 8, 0);
    guides += line(x, top, x, bottom, "gridline");
    if (i % 2 === 0) guides += label(x - 9, 225, ruNumber(exercise.period * i / 8), "muted-svg");
  }
  for (const fraction of [-1, -0.5, 0, 0.5, 1]) {
    const [, y] = xy(0, fraction * exercise.amplitude);
    guides += line(left, y, right, y, fraction === 0 ? "axis" : "gridline") + label(14, y + 4, ruNumber(fraction * exercise.amplitude), "muted-svg");
  }
  const thresholdY = xy(0, exercise.threshold)[1];
  const annotations = solution ? line(left, thresholdY, right, thresholdY, "threshold")
    + '<polyline class="trace output" points="' + curve(t => exercise.output(exercise.input(t))) + '"/>' : "";
  const sketchMarks = sketch.map(([t, u]) => {
    const [cx, cy] = xy(t, u);
    return '<circle cx="' + cx + '" cy="' + Math.max(top, Math.min(bottom, cy)) + '" r="4" class="junction"/>';
  }).join("");
  return svg(solution ? "Совмещённые графики Uвх и Uвых" : "Входная синусоида", guides + line(left, top, left, bottom, "axis") +
    label(17, 18, "U, В") + label(502, 242, "t, мс") +
    '<polyline class="trace input" points="' + curve(exercise.input) + '"/>' + annotations + sketchMarks +
    (solution ? label(397, thresholdY - 5, "Uп = " + ruNumber(exercise.threshold) + " В", "trace-label") : ""), 560, 250);
}

function digitalPlot(rows, title = "Временная диаграмма", edge, clock = []) {
  const size = rows[0][1].length;
  const x = 70, end = 525, step = (end - x) / size, start = 36, height = 46;
  let body = "";
  for (let i = 0; i <= size; i++) {
    const xx = x + step * i;
    const active = i > 0 && clock[i - 1] !== clock[i] && clock[i] === edge && clock[i] !== undefined;
    body += line(xx, 21, xx, start + rows.length * height - 12, active ? "threshold" : "gridline");
    if (i < size) body += label(xx + step / 2 - 5, 16, String(i), "muted-svg");
  }
  rows.forEach(([name, values], row) => {
    const top = start + row * height;
    const y = v => v === 1 ? top : top + 23;
    body += label(22, top + 15, name) + line(x, top + 23, end, top + 23, "gridline");
    values.forEach((value, i) => {
      const xx = x + step * i;
      const cls = /Q/.test(name) ? "trace output" : "trace input";
      if (value !== 0 && value !== 1) {
        body += line(xx, top + 11, xx + step, top + 11, "threshold") + label(xx + step/2 - 3, top + 8, value === "?" ? "?" : "·");
      } else {
        const previous = values[i - 1];
        if (previous === 0 || previous === 1) body += line(xx, y(previous), xx, y(value), cls);
        body += line(xx, y(value), xx + step, y(value), cls);
      }
    });
  });
  return svg(title, body, 560, start + rows.length * height);
}

function triggerCircuit(exercise) {
  const names = exercise.kind === "D" ? ["D"] : exercise.kind === "JK" ? ["J", "K"] :
    (exercise.inverted ? ["R̅", "S̅"] : ["R", "S"]);
  const countD = exercise.count && exercise.kind === "D";
  let body = rect(208, 43, 126, 128) + label(244, 30, exercise.kind === "syncRS" ? "RS" : exercise.kind) +
    wire("M334 71H441M334 144H441") + label(455, 76, "Q") + label(455, 149, "Q̅");
  names.forEach((name, i) => {
    const y = 71 + i * 36;
    body += line(92, y, 208, y) + label(227, y + 5, name);
    if (!countD) body += label(40, y + 5, exercise.count ? name + "=1" : name);
  });
  if (exercise.kind !== "RS") {
    body += wire("M92 146H208M208 139l12 7-12 7") + label(57, 151, "C");
    if (exercise.edge === 0) body += '<circle cx="203" cy="146" r="4" class="component"/>';
  }
  if (countD) body += wire("M389 144v58H92V71") + dot(389, 144);
  return svg("Подключения триггера", body, 560, 224);
}

function plot(title, xLabel, yLabel, traces, marks = []) {
  let body = "";
  for (let i = 60; i <= 510; i += 50) body += line(i, 22, i, 185, "gridline");
  for (let i = 35; i < 185; i += 25) body += line(58, i, 514, i, "gridline");
  body += wire("M58 25V185H515M54 31L58 25L62 31M509 181L515 185L509 189", "axis") +
    label(18, 19, yLabel) + label(555, 208, xLabel, "right-svg") + label(43, 205, "0", "muted-svg");
  traces.forEach(([path, cls]) => { body += wire(path, "trace " + cls); });
  marks.forEach(([x, y, value]) => { body += label(x, y, value, "muted-svg"); });
  return figure(title, svg(title, body));
}

function blockChart(title, boxes) {
  const gap = 26, width = (502 - gap * (boxes.length - 1)) / boxes.length;
  let body = "";
  boxes.forEach(([name, subtitle], index) => {
    const x = 29 + index * (width + gap);
    body += rect(x, 42, width, 78) + label(x + width / 2, 75, name, "center-svg") + label(x + width / 2, 99, subtitle, "center-svg muted-svg");
    if (index < boxes.length - 1) body += line(x + width, 81, x + width + gap, 81) + arrow(x + width + gap, 81);
  });
  return figure(title, svg(title, body, 560, 163));
}

const logicInputs = [[0,0],[0,1],[1,0],[1,1]];
const jkTable = logicInputs.map(([j,k]) => [j,k, j === k ? (j ? "Q̅" : "Q") : j, ["Хранение","Сброс","Установка","Инверсия"][2*j+k]]);
const rsTable = logicInputs.map(([r,s]) => [r,s, ...rsOutputs(r,s,["Q","Q̅"],false), ["Хранение","Установка","Сброс","Запрещено"][2*r+s]]);
const rsInvertedTable = logicInputs.map(([r,s]) => [r,s, ...rsOutputs(r,s,["Q","Q̅"],true), ["Запрещено","Сброс","Установка","Хранение"][2*r+s]]);

function theoryVisual(key) {
  switch (key) {
    case "diodeIV":
      return figure("Анод слева, катод обозначен чертой", svg("Включение p–n-диода", wire("M86 72H247M295 72H471") + diodeSymbol(271,72)
        + label(84, 52, "Анод (p)") + label(395, 52, "Катод (n)") + label(229, 115, "Uпр, Iпр →"), 560, 147)) +
        figure("ВАХ обычного диода. До паспортного предела на обратной ветви течёт малый ток утечки. Колено электрического пробоя лежит за пределом штатной работы. Масштаб условный.", svg("ВАХ: ток I в амперах и напряжение U в вольтах",
          wire("M54 126H509M275 25V194","axis") + wire("M103 182Q107 147 133 136Q185 130 275 126Q397 126 419 102Q437 85 444 30","trace output") + wire("M201 129V91","axis") + label(155, 83, "−Uобр.max") + label(174, 151, "Утечка") +
          label(280, 28, "I") + label(514, 132, "U") + label(284, 147, "0") + label(59, 205, "Электрический пробой") + label(361, 57, "Iпр"), 560, 220));
    case "zener":
      return figure("Параметрический стабилизатор и его рабочая ветвь", svg("Катод стабилитрона подключён к выходу",
        wire("M62 50H152M212 50H483M325 50V72M325 120V154") + rect(152,41,60,18) +
        '<g transform="translate(325 96) rotate(-90)">' + diodeSymbol(0,0,false,true) + '</g>' + dot(325,50) + reference(325,154)
        + label(58,36,"Uпит") + label(176,34,"R") + label(364,54,"Uст") + label(354,98,"VD"), 560, 194)) +
        plot("Обратная ветвь стабилитрона в модулях. Рабочий участок между Iст.мин и Iст.макс выделен цветом. Дополнительно проверяют допустимую мощность и температуру. Uст показывают при заданном Iст. Масштаб условный.", "|Uобр|", "|Iобр|",
          [["M58 184H276Q322 183 333 153L337 136","axis"],["M337 136L354 65","output"],["M354 65L361 37","axis"],["M346 98V185M333 136H58M354 65H58","axis"]], [[356,104,"Iст (зад.)"],[69,129,"Iст.мин"],[69,59,"Iст.макс"],[334,205,"Uст"]]);
    case "opto":
      return figure("Стрелки из прибора обозначают излучение, стрелки к прибору — освещение", svg("Светодиод и фотодиод",
        wire("M49 103H100M148 103H200M357 103H399M447 103H499") + diodeSymbol(124,103) + diodeSymbol(423,103) +
        wire("M121 84l25 -29m-8 3l8 -3-1 8m-8 24l25 -29m-8 3l8 -3-1 8 M390 51l17 30m-8 -3l8 3-1 -8m0 -26l17 30m-8 -3l8 3-1 -8") +
        label(87,140,"Светодиод") + label(384,140,"Фотодиод"), 560, 170));
    case "mos":
      return figure("Упрощённое сечение n-МОП с индуцированным каналом", svg("Исток и сток в p-подложке, затвор над оксидом",
        rect(98,82,366,99) + rect(208,75,142,14,"highlight-component") + rect(223,46,112,23) +
        rect(126,84,86,42) + rect(346,84,86,42) + wire("M164 82V46M391 82V46M280 46V23") +
        line(211,94,347,94,"trace output") + label(153,39,"И") + label(387,39,"С") + label(290,27,"З") +
        label(263,62,"затвор") + label(151,111,"n+") + label(376,111,"n+") + label(251,127,"канал") +
        label(239,160,"подложка p") + label(370,77,"оксид"), 560, 209));
    case "mosIV":
      return plot("Семейство выходных характеристик при трёх значениях Uзи. Выше кривая для большего Uзи.", "Uси", "Iс",
        [["M58 184Q106 58 200 51T511 42","output"],["M58 184Q115 103 198 101T511 93","output"],["M58 184Q126 149 198 147T511 139","input"]]) +
        plot("Стокозатворная характеристика при Uси = const", "Uзи", "Iс",
          [["M58 184H193Q299 182 449 39","output"]], [[182,205,"Uпор"]]);
    case "cmos":
      return figure("КМОП-инвертор. Сверху p-МОП, снизу n-МОП.", svg("Два МОП-транзистора с общими затворами",
        wire("M249 24v24m0 33v35m0 34v26M93 99H173M173 66v67m0 -67h36m-36 67h36M249 99H456") +
        rect(209,48,80,33) + rect(209,116,80,34) + dot(249,99) + dot(173,99) + reference(249,177) +
        label(236,19,"Uпит") + label(222,69,"p-МОП") + label(222,138,"n-МОП") + label(52,104,"Uвх") + label(469,104,"Uвых"), 560, 205)) +
        plot("Передаточная характеристика инвертора", "Uвх", "Uвых", [["M58 43H190Q249 43 268 112Q292 179 344 179H510","output"]]);
    case "gates":
      return dataTable(["A","B","И","ИЛИ","И-НЕ","ИЛИ-НЕ"], logicInputs.map(([a,b]) => [a,b,a&b,a|b,1-(a&b),1-(a|b)]), "Таблица истинности двухвходовых элементов");
    case "decoder":
      return blockChart("Адрес выбирает одну активную линию", [["A1, A0","адрес"],["НЕ + И","проверка кода"],["x₀…x₃","выходы"]]) +
        dataTable(["A1","A0","x₀","x₁","x₂","x₃"], logicInputs.map(([a,b], i) => [a,b,...[0,1,2,3].map(n => Number(n===i))]), "Полный дешифратор 2→4, активна единица");
    case "mux":
      return blockChart("Из четырёх информационных линий выбирается одна", [["D0…D3","данные"],["Мультиплексор","адрес A1A0"],["Y","выбранный бит"]]) +
        dataTable(["A1","A0","Y"], logicInputs.map(([a,b],i) => [a,b,"D"+i]), "Мультиплексор 4→1");
    case "rs":
      return figure("Перекрёстная обратная связь удерживает состояние RS на ИЛИ-НЕ", svg("Два элемента ИЛИ-НЕ с перекрёстной связью",
        rect(218,43,122,42) + rect(218,145,122,42) +
        wire("M86 54H218M86 176H218M350 64H475M350 166H475M390 64V91L156 150V156H218M429 166V139L175 82V74H218") +
        '<circle cx="345" cy="64" r="5" class="component"/><circle cx="345" cy="166" r="5" class="component"/>' +
        dot(390,64) + dot(429,166) + label(61,59,"R") + label(61,181,"S") + label(486,69,"Q") + label(486,171,"Q̅") +
        label(279,69,"ИЛИ-НЕ","center-svg") + label(279,171,"ИЛИ-НЕ","center-svg"), 560, 219)) +
        dataTable(["R","S","Q⁺","Q̅⁺","Режим"], rsTable, "RS на ИЛИ-НЕ") +
        dataTable(["R̅","S̅","Q⁺","Q̅⁺","Режим"], rsInvertedTable, "RS на И-НЕ");
    case "sync":
      return dataTable(["J","K","Q⁺","Режим"], jkTable, "JK на активном перепаде C") +
        dataTable(["D","Q⁺"], [[0,0],[1,1]], "D на активном перепаде C") +
        dataTable(["R","S","Q⁺","Q̅⁺","Режим"], rsTable, "Прямой RS на активном перепаде C");
    case "toggle": {
      const example = exercises.find(exercise => exercise.id === "lr-7");
      const C = example.rows.map(row => row.C);
      return figure("Счётный D-триггер: переключения только на фронтах C", digitalPlot([
        ["C",C],["Q",example.answers.map(pair => pair[0])],["Q̅",example.answers.map(pair => pair[1])]
      ], "Счётный D-триггер по фронту", 1, C)) + triggerCircuit(example);
    }
    case "ripple":
      return blockChart("Такт передаётся по цепочке от младшего разряда к старшему", [["T → Q₀","младший"],["T → Q₁","средний"],["T → Q₂","старший"]]) +
        dataTable(["Импульсы","Q₂Q₁Q₀"], Array.from({length:9},(_,i) => [i,(i%8).toString(2).padStart(3,"0")]), "Трёхразрядный двоичный счётчик");
    case "parallel":
      return figure("C общий, разрешения Tᵢ вычисляются по младшим разрядам", svg("Синхронный счётчик с общим тактом",
        wire("M46 155H493M122 155V113M277 155V113M432 155V113") + label(27,160,"C") +
        [122,277,432].map((x,i) => rect(x-49,43,98,70) + label(x,73,"Q"+i,"center-svg") +
          label(x,98,["T₀ = 1","T₁ = Q₀","T₂ = Q₁·Q₀"][i],"center-svg muted-svg") + dot(x,155)).join(""), 560, 203));
    case "reversible":
      return dataTable(["Прежний код","Вверх","Вниз"], [0,2,4,7].map(n => [n,(n+1)%8,(n+7)%8].map(x => x.toString(2).padStart(3,"0"))), "Примеры переходов трёхразрядного реверсивного счётчика");
    case "modulo":
      return blockChart("Возврат mod 6. При синхронном варианте распознаётся 101.", [["000…100","пять состояний"],["101","последнее"],["000","загрузка нуля"]]);
    case "register":
      return blockChart("Все ступени получают один и тот же такт", [["D → Q₀","новый бит"],["D → Q₁","прежний Q₀"],["D → Q₂","прежний Q₁"],["D → Q₃","прежний Q₂"]]);
    case "memory":
      return blockChart("Адрес выбирает слово. Сигнал управления определяет операцию.", [["Адрес","a разрядов"],["Дешифратор","выбор строки"],["Массив ячеек","N слов"],["Данные","m разрядов"]]);
    case "ampblock":
      return blockChart("Усилитель получает энергию от отдельного источника питания", [["Uвх","малый сигнал"],["Усилитель","питание V1"],["Uвых","нагрузка"]]);
    case "frequency":
      return plot("Когда K опускается до Kср/√2, читаем Fн и Fв", "f", "K", [
        ["M59 165Q109 162 150 89Q181 55 223 55H350Q399 55 428 89Q471 161 513 168","output"],
        ["M58 89H513M150 89V185M428 89V185","threshold"]
      ], [[144,205,"Fн"],[419,205,"Fв"],[235,46,"Kср"],[223,108,"Kср/√2"]]);
    case "amplitude":
      return plot("Реальная характеристика изгибается при большой амплитуде", "Uвх", "Uвых",
        [["M58 184L443 25","threshold"],["M58 183Q79 181 110 164L318 78Q374 54 421 54H512","output"]], [[362,48,"Ограничение"]]);
    case "commonSource":
      return figure("Схема по ЛР6, рис. 6.1. R1 и R2 задают Uз, выход снят со стока.", svg("МОП-усилитель, общий исток",
        wire("M207 28H519V81M519 116V205H207M207 28V46M207 79V140M207 173V205M383 28V46M383 79V141H348M348 175H383V205" +
          "M82 116H126M138 116H309V159H326M126 104v24m12 -24v24M326 139v42M348 135v13m0 5v12m0 5v12M348 159h20v16h15M353 156l-5 3 5 3" +
          "M383 116H420M433 116H482M420 104v24m13 -24v24") +
        rect(198,46,18,33) + rect(198,140,18,33) + rect(374,46,18,33) +
        '<circle cx="519" cy="98" r="17" class="component"/>' +
        reference(293,205) + dot(207,116) + dot(383,116) + dot(383,28) + dot(383,205) + dot(82,116) + dot(482,116) +
        label(511,93,"+") + label(512,108,"−") + label(472,81,"V1") +
        label(170,69,"R1") + label(170,161,"R2") + label(397,69,"R3") + label(277,147,"Q1") +
        label(122,97,"C1") + label(417,95,"C2") + label(42,121,"Uвх") + label(461,143,"Uвых"), 560, 233));
    case "adc":
      return blockChart("Три операции преобразования аналогового сигнала", [["Отсчёт","по времени"],["Квантование","по уровню"],["Кодирование","двоичный код"]]);
    case "dac":
      return plot("Выходные уровни идеального ЦАП при возрастании кода", "D", "Uвых",
        [["M58 184H110V165H162V146H214V127H266V108H318V89H370V70H422V51H505","output"]]);
    default:
      return "";
  }
}
