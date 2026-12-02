'use strict';
const $ = id => document.getElementById(id);
const input = $('guess'), form = $('guess-form'), arena = document.querySelector('.arena');
const storageKey = 'numero-secreto-v2';
let stats = {
    wins: 0, losses: 0, best: null
};
try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Number.isSafeInteger(saved.wins) && saved.wins >= 0 && Number.isSafeInteger(saved.losses) && saved.losses >= 0 && (saved.best === null || [1, 2, 3].includes(saved.best))) stats = saved;
}
catch {
    /* El juego funciona aunque el almacenamiento esté bloqueado. */
}
let secret, remaining, state, history, lower, upper;
const keys = [];
for (let n = 1; n <= 10; n++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = n;
    button.setAttribute('aria-label', `Seleccionar ${n}`);
    button.addEventListener('click', () => {
        if (state !== 'playing') return;
        input.value = n;
        highlight();
        // Conserva el foco en el tablero para evitar abrir el teclado móvil.
    });
    $('keypad').append(button);
    keys.push(button);
}
function highlight() {
    keys.forEach((key, i) => {
        const selected = input.value !== '' && Number(input.value) === i + 1;
        key.classList.toggle('selected', selected);
        key.setAttribute('aria-pressed', String(selected));
    });
}
input.addEventListener('input', highlight);
function feedback(type, title, message) {
    $('feedback').dataset.type = type;
    $('feedback-title').textContent = title;
    $('feedback-text').textContent = message;
    document.querySelector('.feedback-icon').textContent = ({
        win: '✓', loss: '×', warning: '!', info: 'i'
    })[type];
}
function renderStats() {
    const total = stats.wins + stats.losses;
    const rate = total ? Math.round(stats.wins / total * 100) : 0;
    $('played').textContent = total;
    $('wins').textContent = stats.wins;
    $('losses').textContent = stats.losses;
    $('best').textContent = stats.best === null ? '—' : `${stats.best} int.`;
    $('rate').textContent = `${rate}%`;
    $('rate-bar').style.width = `${rate}%`;
}
function saveStats() {
    try {
        localStorage.setItem(storageKey, JSON.stringify(stats));
    }
    catch {
    }
    renderStats();
}
function render() {
    $('attempts').textContent = remaining;
    document.querySelectorAll('.lives i').forEach((life, i) => life.classList.toggle('used', i >= remaining));
    arena.dataset.state = state;
    $('range-note').textContent = state === 'playing'
        ? `${upper - lower + 1} ${upper === lower ? 'posibilidad' : 'posibilidades'}`
        : `Número secreto: ${secret}`;
    keys.forEach((key, i) => {
        const n = i + 1;
        const tried = history.some(h => h.number === n);
        const excluded = n < lower || n > upper;
        key.classList.toggle('excluded', excluded);
        key.classList.toggle('tried', tried);
        key.classList.toggle('correct', state !== 'playing' && n === secret);
        key.setAttribute('aria-label', `${n}${tried ? ', probado' : ''}${excluded ? ', descartado' : ''}${state !== 'playing' && n === secret ? ', número secreto' : ''}`);
    });
    $('status').textContent = ({
        playing: 'En curso', won: 'Victoria', lost: 'Derrota'
    })[state];
    input.disabled = $('submit').disabled = state !== 'playing';
    keys.forEach(key => key.disabled = state !== 'playing');
    const list = $('history');
    list.replaceChildren();
    if (!history.length) {
        const li = document.createElement('li');
        li.className = 'empty';
        li.textContent = 'Todavía no hay intentos registrados.';
        list.append(li);
    }
    history.forEach((entry, i) => {
        const li = document.createElement('li');
        const number = document.createElement('strong');
        number.className = 'guess-number';
        number.textContent = String(entry.number).padStart(2, '0');
        const label = document.createElement('span');
        label.textContent = `Intento ${i + 1}`;
        const result = document.createElement('span');
        result.className = 'result';
        result.textContent = entry.result;
        li.append(number, label, result);
        list.append(li);
    });
    highlight();
}
function newGame(focus = false) {
    secret = Math.floor(Math.random() * 10) + 1;
    remaining = 3;
    lower = 1;
    upper = 10;
    state = 'playing';
    history = [];
    input.value = '';
    feedback('info', 'Tu primera jugada', 'Selecciona o escribe un número.');
    render();
    if (focus) input.focus();
}
form.addEventListener('submit', event => {
    event.preventDefault();
    if (state !== 'playing') return;
    const raw = input.value.trim(), number = Number(raw);
    if (input.validity.badInput || (raw !== '' && (!Number.isInteger(number) || number < 1 || number > 10))) {
        feedback('warning', 'Número no válido', 'Introduce un número entero entre 1 y 10.');
        input.focus();
        return;
    }
    if (!raw) {
        feedback('warning', 'Campo vacío', 'Debes ingresar un número.');
        input.focus();
        return;
    }
    remaining--;
    input.value = '';
    if (number < secret) lower = Math.max(lower, number + 1);
    if (number > secret) upper = Math.min(upper, number - 1);
    history.push({
        number, result: number === secret ? '✓ Correcto' : number < secret ? '↑ Mayor' : '↓ Menor'
    });
    // El acierto se evalúa antes de la derrota, incluso en el tercer intento.
    if (number === secret) {
        state = 'won';
        stats.wins++;
        const used = 3 - remaining;
        stats.best = stats.best === null ? used : Math.min(stats.best, used);
        feedback('win', '¡Felicidades!', 'Adivinaste el número secreto.');
        saveStats();
    }
    else if (remaining === 0) {
        state = 'lost';
        stats.losses++;
        feedback('loss', 'Partida finalizada', `Has perdido. El número secreto era ${secret}.`);
        saveStats();
    }
    else {
        feedback('info', number < secret ? 'El número secreto es mayor.' : 'El número secreto es menor.', 'Elige otro número utilizando la pista.');
    }
    render();
    if (state === 'playing') keys[0].focus();
    else $('reset').focus();
});
$('reset').addEventListener('click', () => {
    if (state === 'playing' && history.length && !window.confirm('¿Abandonar esta partida e iniciar otra?')) return;
    newGame();
    keys[0].focus();
});
$('clear-stats').addEventListener('click', () => {
    if (window.confirm('¿Eliminar las estadísticas acumuladas?')) {
        stats = {
            wins: 0, losses: 0, best: null
        };
        saveStats();
    }
});
renderStats();
newGame();