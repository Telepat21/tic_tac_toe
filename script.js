'use strict';

// Константи
const X = 'X';
const O = 'O';
const BOT_DELAY = 450; // мс — затримка, щоб хід бота був помітним
const STORAGE_KEY = 'tictactoe-scores';

// Індекси клітинок
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // рядки
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // стовпці
  [0, 4, 8], [2, 4, 6],            // діагоналі
];

const MODE_TITLES = {
  pvp: 'два гравці',
  pve: 'проти бота',
};

// Стан гри
const state = {
  mode: 'pvp',          // 'pvp' — два гравці, 'pve' — проти бота
  board: Array(9).fill(null),
  current: X,           // чий зараз хід
  firstPlayer: X,       // хто починав поточну партію (чергується між партіями)
  gameOver: false,
  botThinking: false,
  botTimer: null,
  scores: loadScores(), // окремий рахунок для кожного режиму
};

// DOM
const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const newGameBtn = document.getElementById('newGame');
const resetScoreBtn = document.getElementById('resetScore');
const modeButtons = document.querySelectorAll('.mode-btn');
const els = {
  modeLabel: document.getElementById('modeLabel'),
  labelX: document.getElementById('labelX'),
  labelO: document.getElementById('labelO'),
  scoreX: document.getElementById('scoreX'),
  scoreO: document.getElementById('scoreO'),
  scoreDraw: document.getElementById('scoreDraw'),
  scoreTotal: document.getElementById('scoreTotal'),
  history: document.getElementById('history'),
};

const cells = [];
for (let i = 0; i < 9; i++) {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'cell';
  cell.dataset.index = i;
  cell.setAttribute('aria-label', `Клітинка ${i + 1}`);
  cell.addEventListener('click', () => onCellClick(i));
  boardEl.appendChild(cell);
  cells.push(cell);
}

// Робота з рахунком
function emptyScore() {
  return { X: 0, O: 0, draw: 0, history: [] };
}

function loadScores() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.pvp && saved.pve) return saved;
  } catch (e) {
    // localStorage недоступний або дані пошкоджені
  }
  return { pvp: emptyScore(), pve: emptyScore() };
}

function saveScores() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.scores));
  } catch (e) {
  }
}

function currentScore() {
  return state.scores[state.mode];
}

// Ім'я гравця
function playerName(symbol) {
  if (state.mode === 'pve') {
    return symbol === X ? 'Ви' : 'Бот';
  }
  return `Гравець ${symbol}`;
}

// Ігрова логіка
function getWinner(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { symbol: board[a], line };
    }
  }
  return null;
}

function isBoardFull(board) {
  return board.every(Boolean);
}

function isBotTurn() {
  return state.mode === 'pve' && state.current === O && !state.gameOver;
}

function onCellClick(index) {
  if (state.gameOver || state.botThinking || state.board[index]) return;
  if (isBotTurn()) return; // у режимі з ботом людина не ходить за O

  makeMove(index);

  if (isBotTurn()) {
    scheduleBotMove();
  }
}

function makeMove(index) {
  state.board[index] = state.current;

  const winner = getWinner(state.board);
  if (winner) {
    finishGame(winner.symbol, winner.line);
  } else if (isBoardFull(state.board)) {
    finishGame(null);
  } else {
    state.current = state.current === X ? O : X;
  }
  render();
}

function finishGame(winnerSymbol, line = []) {
  state.gameOver = true;
  state.winLine = line;
  state.winner = winnerSymbol;

  const score = currentScore();
  if (winnerSymbol) {
    score[winnerSymbol] += 1;
  } else {
    score.draw += 1;
  }

  const gameNumber = score.X + score.O + score.draw;
  const resultText = winnerSymbol
    ? `перемога: ${playerName(winnerSymbol)} (${winnerSymbol})`
    : 'нічия';
  score.history.unshift(`Гра ${gameNumber}: ${resultText}`);
  saveScores();
}

// Скидання ігрового поля
function newGame() {
  clearTimeout(state.botTimer);
  state.botThinking = false;

  if (state.gameOver) {
    state.firstPlayer = state.firstPlayer === X ? O : X;
  }

  state.board = Array(9).fill(null);
  state.current = state.firstPlayer;
  state.gameOver = false;
  state.winLine = [];
  state.winner = null;
  render();

  if (isBotTurn()) {
    scheduleBotMove();
  }
}

function resetScore() {
  state.scores[state.mode] = emptyScore();
  saveScores();
  render();
}

function setMode(mode) {
  if (mode === state.mode) return;
  state.mode = mode;
  modeButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  state.firstPlayer = X;
  state.gameOver = false;
  newGame();
}

// Бот
function scheduleBotMove() {
  state.botThinking = true;
  render();
  state.botTimer = setTimeout(() => {
    state.botThinking = false;
    if (!isBotTurn()) return;
    makeMove(chooseBotMove(state.board));
  }, BOT_DELAY);
}

// Знайти клітинку, що завершує лінію для symbol
function findWinningMove(board, symbol) {
  for (const [a, b, c] of WIN_LINES) {
    const line = [board[a], board[b], board[c]];
    const mine = line.filter((v) => v === symbol).length;
    const empty = line.filter((v) => v === null).length;
    if (mine === 2 && empty === 1) {
      return [a, b, c][line.indexOf(null)];
    }
  }
  return null;
}

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

/*
 * Нескладний бот, правила за пріоритетом:
 * 1. Виграти, якщо можна одним ходом.
 * 2. Заблокувати виграшний хід суперника.
 * 3. Зайняти центр.
 * 4. Зайняти випадковий вільний кут.
 * 5. Будь-яка вільна клітинка.
 * Щоб боту можна було виграти, з невеликою ймовірністю він робить випадковий хід
 * замість кроків 2–4.
 */
function chooseBotMove(board) {
  const free = board.map((v, i) => (v === null ? i : null)).filter((i) => i !== null);

  const win = findWinningMove(board, O);
  if (win !== null) return win;

  if (Math.random() < 0.15) return randomFrom(free);

  const block = findWinningMove(board, X);
  if (block !== null) return block;

  if (board[4] === null) return 4;

  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length) return randomFrom(corners);

  return randomFrom(free);
}

// Відображення
function symbolSpan(symbol) {
  return `<span class="${symbol.toLowerCase()}">${symbol}</span>`;
}

function renderStatus() {
  if (state.gameOver) {
    statusEl.innerHTML = state.winner
      ? `Переміг ${playerName(state.winner)} (${symbolSpan(state.winner)})!`
      : 'Нічия!';
  } else if (state.botThinking) {
    statusEl.innerHTML = `Бот (${symbolSpan(O)}) думає…`;
  } else {
    statusEl.innerHTML = `Хід: ${playerName(state.current)} (${symbolSpan(state.current)})`;
  }
}

function renderBoard() {
  const winLine = state.winLine || [];
  cells.forEach((cell, i) => {
    const value = state.board[i];
    cell.textContent = value || '';
    cell.className = 'cell';
    if (value) cell.classList.add(value.toLowerCase());
    if (winLine.includes(i)) cell.classList.add('win');
    cell.disabled = Boolean(value) || state.gameOver || state.botThinking || isBotTurn();
  });
}

function renderScore() {
  const score = currentScore();
  els.modeLabel.textContent = `(${MODE_TITLES[state.mode]})`;
  els.labelX.textContent = `${playerName(X)} (X)`;
  els.labelO.textContent = `${playerName(O)} (O)`;
  els.scoreX.textContent = score.X;
  els.scoreO.textContent = score.O;
  els.scoreDraw.textContent = score.draw;
  els.scoreTotal.textContent = score.X + score.O + score.draw;

  els.history.innerHTML = '';
  if (score.history.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Ще не зіграно жодної гри';
    els.history.appendChild(li);
  } else {
    score.history.forEach((entry) => {
      const li = document.createElement('li');
      li.textContent = entry;
      els.history.appendChild(li);
    });
  }
}

function render() {
  renderStatus();
  renderBoard();
  renderScore();
}

// Події
newGameBtn.addEventListener('click', newGame);
resetScoreBtn.addEventListener('click', resetScore);
modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

render();
