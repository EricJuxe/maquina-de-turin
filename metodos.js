/* =========================================================
   Unidad 6 – Simulador de Máquina de Turing
   (archivo: metodos.js)
   ========================================================= */

const BLANK = "_";

/* ---------------- Núcleo TM genérica ---------------- */
class TuringMachine {
  constructor({ states, start, accept, reject, transitions, tape, head=0 }) {
    this.states = new Set(states);
    this.start = start;
    this.accept = accept;
    this.reject = reject;
    this.transitions = transitions; // { state: { symbol: {write, move:'L|R|S', next} } }
    this.reset(tape ?? [], head);
  }
  reset(tapeArr, head=0){
    this.tape = tapeArr.slice();
    if (this.tape.length === 0) this.tape = [BLANK];
    this.head = head;
    this.state = this.start;
    this.halted = false;
    this.result = null;
  }
  ensureBounds(){
    if (this.head < 0){ this.tape.unshift(BLANK); this.head = 0; }
    if (this.head >= this.tape.length){ this.tape.push(BLANK); }
  }
  step(){
    if (this.halted) return false;

    const sym = this.tape[this.head] ?? BLANK;
    const row = this.transitions[this.state] || {};
    const rule = row.hasOwnProperty(sym) ? row[sym] : row["*"]; // '*' = comodín
    if (!rule){
      this.state = this.reject; this.halted = true; this.result = "reject";
      return false;
    }

    const { write, move, next } = rule;
    this.tape[this.head] = write ?? sym;

    if (move === "L") this.head--;
    else if (move === "R") this.head++;
    // 'S' o indefinido = sin movimiento

    this.ensureBounds();
    this.state = next ?? this.state;

    if (this.state === this.accept){ this.halted = true; this.result="accept"; }
    else if (this.state === this.reject){ this.halted = true; this.result="reject"; }

    return true;
  }
}

/* =========================================================
   PRESETS
   ========================================================= */

/* A) Igual número de a y b (empareja con marcas X/Y) */
const presetEqualAB = () => ({
  meta: {
    name: "Igual número de a y b",
    alphabet: ["a","b","X","Y",BLANK],
    start: "q0", accept: "q_accept", reject: "q_reject",
  },
  build: (input) => {
    const tape = input.trim() ? input.trim().split("") : [];
    return new TuringMachine({
      states: ["q0","seek_b","seek_a","back","q_accept","q_reject"],
      start: "q0", accept:"q_accept", reject:"q_reject",
      transitions: {
        q0: {
          "a": { write:"X", move:"R", next:"seek_b" },
          "b": { write:"Y", move:"R", next:"seek_a" },
          "X": { write:"X", move:"R", next:"q0" },
          "Y": { write:"Y", move:"R", next:"q0" },
          [BLANK]: { write:BLANK, move:"S", next:"q_accept" },
        },
        seek_b: {
          "b": { write:"Y", move:"L", next:"back" },
          "a": { write:"a", move:"R", next:"seek_b" },
          "X": { write:"X", move:"R", next:"seek_b" },
          "Y": { write:"Y", move:"R", next:"seek_b" },
          [BLANK]: { write:BLANK, move:"S", next:"q_reject" },
        },
        seek_a: {
          "a": { write:"X", move:"L", next:"back" },
          "b": { write:"b", move:"R", next:"seek_a" },
          "X": { write:"X", move:"R", next:"seek_a" },
          "Y": { write:"Y", move:"R", next:"seek_a" },
          [BLANK]: { write:BLANK, move:"S", next:"q_reject" },
        },
        back: {
          "a": { write:"a", move:"L", next:"back" },
          "b": { write:"b", move:"L", next:"back" },
          "X": { write:"X", move:"L", next:"back" },
          "Y": { write:"Y", move:"L", next:"back" },
          [BLANK]: { write:BLANK, move:"R", next:"q0" },
        },
      },
      tape,
      head: 0
    });
  },
  rulesText:
`q0:
  a -> (X, R, seek_b)
  b -> (Y, R, seek_a)
  X -> (X, R, q0)
  Y -> (Y, R, q0)
  _ -> (_, S, q_accept)

seek_b:
  b -> (Y, L, back)
  a|X|Y -> (same, R, seek_b)
  _ -> (_, S, q_reject)

seek_a:
  a -> (X, L, back)
  b|X|Y -> (same, R, seek_a)
  _ -> (_, S, q_reject)

back:
  a|b|X|Y -> (same, L, back)
  _ -> (_, R, q0)`
});

/* B) Palíndromos (a/b)
   Corrección clave: permitir centro impar.
   Si al intentar marcar el extremo derecho no se encuentra símbolo (solo X y luego _),
   se interpreta como centro y se ACEPTA ese paso (no se rechaza). */
const presetPalindrome = () => ({
  meta: {
    name: "Palíndromos (a/b)",
    alphabet: ["a","b","X",BLANK],
    start: "q0", accept: "q_accept", reject: "q_reject",
  },
  build: (input) => {
    const tape = input.trim() ? input.trim().split("") : [];
    return new TuringMachine({
      states: ["q0","scanA","scanB","markA","markB","back","q_accept","q_reject"],
      start: "q0", accept:"q_accept", reject:"q_reject",
      transitions: {
        // saltar marcas, tomar primer símbolo sin marcar
        q0: {
          "X": { write:"X", move:"R", next:"q0" },
          "a": { write:"X", move:"R", next:"scanA" },
          "b": { write:"X", move:"R", next:"scanB" },
          [BLANK]: { write:BLANK, move:"S", next:"q_accept" },
        },
        // ir al extremo derecho
        scanA: {
          "a": { write:"a", move:"R", next:"scanA" },
          "b": { write:"b", move:"R", next:"scanA" },
          "X": { write:"X", move:"R", next:"scanA" },
          [BLANK]: { write:BLANK, move:"L", next:"markA" },
        },
        // volver 1 paso y buscar 'a' correspondiente.
        // *** Cambio: si tras saltar X aparece _ -> aceptar (era el centro). ***
        markA: {
          "X": { write:"X", move:"L", next:"markA" },
          "a": { write:"X", move:"L", next:"back" },
          "b": { write:"b", move:"S", next:"q_reject" },
          [BLANK]: { write:BLANK, move:"S", next:"q_accept" }, // centro impar
        },
        scanB: {
          "a": { write:"a", move:"R", next:"scanB" },
          "b": { write:"b", move:"R", next:"scanB" },
          "X": { write:"X", move:"R", next:"scanB" },
          [BLANK]: { write:BLANK, move:"L", next:"markB" },
        },
        // *** Igual que A: si solo hay X y luego _, aceptar (centro). ***
        markB: {
          "X": { write:"X", move:"L", next:"markB" },
          "b": { write:"X", move:"L", next:"back" },
          "a": { write:"a", move:"S", next:"q_reject" },
          [BLANK]: { write:BLANK, move:"S", next:"q_accept" }, // centro impar
        },
        // regresar al inicio y repetir
        back: {
          "a": { write:"a", move:"L", next:"back" },
          "b": { write:"b", move:"L", next:"back" },
          "X": { write:"X", move:"L", next:"back" },
          [BLANK]: { write:BLANK, move:"R", next:"q0" },
        },
      },
      tape,
      head: 0
    });
  },
  rulesText:
`q0: X -> (X,R,q0), a -> (X,R,scanA), b -> (X,R,scanB), _ -> accept
scanA: a|b|X -> (same,R,scanA), _ -> (_,L,markA)
markA: X -> (X,L,markA), a -> (X,L,back), b -> REJECT, _ -> ACCEPT   <-- centro
scanB: a|b|X -> (same,R,scanB), _ -> (_,L,markB)
markB: X -> (X,L,markB), b -> (X,L,back), a -> REJECT, _ -> ACCEPT   <-- centro
back: a|b|X -> (same,L,back), _ -> (_,R,q0)`
});

/* ======== SUMA BINARIA – IMPLEMENTACIÓN CON PUNTEROS ======== */
class BinaryAdderMicroTM extends TuringMachine {
  constructor(inputStr){
    const tape = inputStr.trim().split("");
    super({
      states:["run","q_accept","q_reject"],
      start:"run", accept:"q_accept", reject:"q_reject",
      transitions:{ run: { "*": { write:null, move:"S", next:"run" } } },
      tape, head:0
    });

    this.plus = this.tape.indexOf("+");
    this.eq    = this.tape.indexOf("=");
    if (this.plus === -1 || this.eq === -1 || this.plus > this.eq) {
      this.state = this.reject; this.halted = true; this.result = "reject"; return;
    }

    // Validar que los sumandos sean solo 0/1
    const left  = this.tape.slice(0, this.plus);
    const right = this.tape.slice(this.plus+1, this.eq);
    const is01  = arr => arr.every(c => c === "0" || c === "1" || c === BLANK);
    if (!is01(left) || !is01(right)) {
      this.state = this.reject; this.halted = true; this.result = "reject"; return;
    }

    // Punteros: i para N, j para M, k para escritura (en '=')
    this.i = this.plus - 1;
    this.j = this.eq - 1;
    this.k = this.eq;
    this.tape[this.k] = "R";
    this.carry = 0;
  }

  step(){
    if (this.halted) return false;

    // leer bits (si no hay, 0); borrar los que existan
    let a = 0, b = 0;

    // Sumando izquierdo (N)
    while (this.i >= 0 && this.tape[this.i] === BLANK) this.i--;
    if (this.i >= 0 && (this.tape[this.i] === "0" || this.tape[this.i] === "1")){
      a = Number(this.tape[this.i]);
      this.tape[this.i] = BLANK;
      this.head = this.i;
      this.i--;
    }

    // Sumando derecho (M) entre plus y '='
    while (this.j > this.plus && this.tape[this.j] === BLANK) this.j--;
    if (this.j > this.plus && (this.tape[this.j] === "0" || this.tape[this.j] === "1")){
      b = Number(this.tape[this.j]);
      this.tape[this.j] = BLANK;
      this.head = this.j;
      this.j--;
    }

    // ¿Terminar?
    if (a === 0 && b === 0 && this.carry === 0 && (this.i < 0) && (this.j <= this.plus)){
      // Limpiar '+' y 'R'
      if (this.plus >= 0) this.tape[this.plus] = BLANK;
      if (this.k    >= 0 && this.tape[this.k] === "R") this.tape[this.k] = BLANK;

      // Posicionar cabeza al inicio del resultado
      let first = 0;
      while (first < this.tape.length && (this.tape[first] ?? BLANK) === BLANK) first++;
      this.head = first < this.tape.length ? first : 0;

      this.state = this.accept; this.halted = true; this.result = "accept";
      return true;
    }

    // Calcular suma y escribir bit en k (donde está 'R')
    const s = a + b + this.carry;
    const outBit = s & 1;
    this.carry = (s >> 1) & 1;

    // Escribir resultado en la celda R
    this.tape[this.k] = String(outBit);
    this.head = this.k;

    // Mover R una celda a la izquierda (crear margen si hace falta)
    this.k -= 1;
    if (this.k < 0) {
      this.tape.unshift(BLANK);
      this.k = 0;
      this.head++;
      this.plus++; // todo se recorrió una celda a la derecha
      this.i++;    // también los índices de origen
      this.j++;
    }
    this.tape[this.k] = "R";
    return true;
  }
}

const presetBinaryAdd = () => ({
  meta: {
    name: "Suma binaria (101+11=)",
    alphabet: ["0","1","+","=","R",BLANK],
    start: "run", accept: "q_accept", reject: "q_reject",
  },
  build: (input) => new BinaryAdderMicroTM(input),
  rulesText:
`Entrada: N+M=
1) '=' -> 'R' (cursor de escritura del resultado).
2) En cada paso toma el bit derecho de cada sumando (si existe), los borra,
   escribe el bit de salida en 'R' y mueve 'R' a la izquierda.
3) Cuando ya no hay dígitos y carry=0, acepta y limpia '+' y 'R'.`
});

/* =========================================================
   UI + Render
   ========================================================= */
const $ = sel => document.querySelector(sel);
const tapeEl = $("#tape");
const headEl = $("#head");
const statusEl = $("#status");
const rulesViewEl = $("#rulesView");
const speedSlider = $("#speed");
const speedVal = $("#speedVal");

let tm = null;
let running = false;
let timer = null;

const PRESETS = {
  equal_ab: presetEqualAB,
  palindrome: presetPalindrome,
  binary_add: presetBinaryAdd,
};

function renderTape(){
  tapeEl.innerHTML = "";
  if (!tm) return;
  const pad = 8; // margen visual
  const extended = [
    ...Array(pad).fill(BLANK),
    ...tm.tape,
    ...Array(pad).fill(BLANK),
  ];
  const headPos = tm.head + pad;

  extended.forEach((sym, i) => {
    const cell = document.createElement("div");
    cell.className = "cell" + (sym===BLANK ? " blank" : "");
    if (i === headPos) cell.classList.add("active");
    cell.textContent = sym === BLANK ? "▢" : sym;
    tapeEl.appendChild(cell);
  });

  const cellWidth = 34;
  const left = 18 + (headPos * cellWidth);
  headEl.style.left = `${Math.max(24, left - tapeEl.scrollLeft)}px`;

  const visibleStart = tapeEl.scrollLeft;
  const visibleEnd = visibleStart + tapeEl.clientWidth;
  const desired = headPos * cellWidth;
  if (desired < visibleStart + 80) tapeEl.scrollLeft = Math.max(0, desired - 120);
  if (desired > visibleEnd - 80) tapeEl.scrollLeft = desired - tapeEl.clientWidth + 120;
}

function setStatus(text, cls=""){
  statusEl.className = "status " + cls;
  statusEl.textContent = "Estado: " + text;
}

function loadPreset(){
  const key = $("#preset").value;
  const factory = PRESETS[key]();
  rulesViewEl.textContent = factory.rulesText;

  const input = $("#inputStr").value.trim();
  if (!input){
    const sample = key === "palindrome" ? "abba"
                 : key === "equal_ab" ? "aababb"
                 : "101+11=";
    $("#inputStr").value = sample;
  }
  const tape = $("#inputStr").value;
  tm = factory.build(tape);
  renderTape();
  setStatus(`${factory.meta.name} | q=${tm.state}`, "");
}

function doStep(){
  if (!tm) return;
  const progressed = tm.step();
  renderTape();
  if (tm.halted){
    if (tm.result === "accept") setStatus(`ACEPTA | estado=${tm.state}`, "accept");
    else setStatus(`RECHAZA | estado=${tm.state}`, "reject");
    stopRun();
  } else {
    setStatus(`Ejecutando | q=${tm.state}`, "");
  }
  return progressed;
}

function runLoop(){
  if (!tm || running) return;
  running = true;
  const tick = () => {
    if (!running) return;
    doStep();
    if (!tm || tm.halted){ running=false; return; }
    timer = setTimeout(tick, Number(speedSlider.value));
  };
  tick();
}
function stopRun(){
  running = false;
  if (timer) clearTimeout(timer);
}
function resetTM(){
  loadPreset();
  stopRun();
}

$("#btnLoad").addEventListener("click", loadPreset);
$("#btnStep").addEventListener("click", doStep);
$("#btnRun").addEventListener("click", runLoop);
$("#btnStop").addEventListener("click", stopRun);
$("#btnReset").addEventListener("click", resetTM);
speedSlider.addEventListener("input", () => speedVal.textContent = `${speedSlider.value} ms/paso`);

window.addEventListener("DOMContentLoaded", loadPreset);
