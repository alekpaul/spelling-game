// ============ DEFAULT WORDS ============
const DEFAULT_WORDS = [
  { en: "immediately", ua: "негайно" },
  { en: "highlighted", ua: "виділений" },
  { en: "flagged",     ua: "позначений" },
  { en: "until",       ua: "поки / до" },
  { en: "repeats",     ua: "повторює" },
  { en: "playful",     ua: "грайливий" },
  { en: "algorithm",   ua: "алгоритм" },
  { en: "repetition",  ua: "повторення" },
  { en: "speech",      ua: "мовлення" },
  { en: "verbalize",   ua: "висловлювати" },
  { en: "misspelled",  ua: "з помилкою" },
  { en: "because",     ua: "тому що" },
  { en: "pronouncing", ua: "вимовляння" },
  { en: "propose",     ua: "пропонувати" },
  { en: "dictionary",  ua: "словник" },
  { en: "branch",      ua: "гілка" },
  { en: "extension",   ua: "розширення" },
  { en: "easily",      ua: "легко" },
];

// ============ SPACED REPETITION ============
const MASTERY_THRESHOLD = 3;
const REPEAT_INTERVALS = [0, 24, 72, 168];

function getWordMastery(history) {
  const masteryMap = {};
  const wordHistory = {};
  for (const entry of history) {
    if (!entry.en) continue;
    const key = entry.en.toLowerCase();
    if (!wordHistory[key]) wordHistory[key] = [];
    wordHistory[key].push(entry);
  }
  for (const [word, entries] of Object.entries(wordHistory)) {
    let streak = 0;
    let lastPerfectTs = 0;
    for (const e of entries) {
      if (e.result === 'perfect') {
        streak++;
        if (!lastPerfectTs && e.ts) lastPerfectTs = e.ts;
      } else break;
    }
    masteryMap[word] = { streak, lastPerfectTs };
  }
  return masteryMap;
}

function getWordsForGame(allWords, history) {
  if (history.length === 0) return allWords;

  const now = Date.now();
  const mastery = getWordMastery(history);
  const due = allWords.filter(w => {
    const m = mastery[w.en.toLowerCase()];
    if (!m || m.streak === 0) return true;
    if (!m.lastPerfectTs) return true;
    const intervalIdx = Math.min(m.streak, REPEAT_INTERVALS.length - 1);
    const waitMs = REPEAT_INTERVALS[intervalIdx] * 3600000;
    return (now - m.lastPerfectTs) >= waitMs;
  });

  return due.length > 0 ? due : allWords;
}

// ============ STORAGE (chrome.storage.local) ============
async function loadStorage() {
  const data = await chrome.storage.local.get('spellIt');
  return data.spellIt || {};
}
async function saveStorage(data) {
  await chrome.storage.local.set({ spellIt: data });
}
async function getHistory() {
  return (await loadStorage()).history || [];
}
async function addHistory(entries) {
  const data = await loadStorage();
  if (!data.history) data.history = [];
  data.history = entries.concat(data.history).slice(0, 200);
  await saveStorage(data);
}
async function clearHistory() {
  const data = await loadStorage();
  data.history = [];
  await saveStorage(data);
  renderDashboard();
}
async function getCustomWords() {
  return (await loadStorage()).customWords || [];
}
async function setCustomWords(words) {
  const data = await loadStorage();
  data.customWords = words;
  await saveStorage(data);
}
async function getBestScore() {
  return (await loadStorage()).bestScore || 0;
}
async function setBestScore(score) {
  const data = await loadStorage();
  if (score > (data.bestScore || 0)) {
    data.bestScore = score;
    await saveStorage(data);
  }
}
async function getGamesPlayed() {
  return (await loadStorage()).gamesPlayed || 0;
}
async function incGamesPlayed() {
  const data = await loadStorage();
  data.gamesPlayed = (data.gamesPlayed || 0) + 1;
  await saveStorage(data);
}
async function getAllWords() {
  const custom = await getCustomWords();
  return custom.length > 0 ? custom : DEFAULT_WORDS;
}
async function getAutoSpeak() {
  const data = await loadStorage();
  return data.autoSpeak !== false;
}
async function setAutoSpeak(val) {
  const data = await loadStorage();
  data.autoSpeak = val;
  await saveStorage(data);
}

// ============ STATE ============
const TIMER_LIMIT = 120;
let WORDS = [];
let state = {};
let currentScreen = 'dashboard';

// ============ DOM ============
const $dashScreen = document.getElementById('dashboardScreen');
const $gameScreen = document.getElementById('gameScreen');
const $ua       = document.getElementById('ukrainianWord');
const $slots    = document.getElementById('slots');
const $strikes  = document.getElementById('strikes');
const $progress = document.getElementById('progress');
const $score    = document.getElementById('score');
const $combo    = document.getElementById('combo');
const $comboD   = document.getElementById('comboDisplay');
const $hint     = document.getElementById('hintText');
const $overlay  = document.getElementById('overlay');
const $msgBox   = document.getElementById('msgBox');
const $timerFill= document.getElementById('timerFill');
const $timerText= document.getElementById('timerText');

// ============ SCREENS ============
function showScreen(name) {
  currentScreen = name;
  $dashScreen.classList.toggle('hidden', name !== 'dashboard');
  $gameScreen.classList.toggle('hidden', name !== 'game');
}

// ============ DASHBOARD ============
async function renderDashboard() {
  const history = await getHistory();
  const perfect = history.filter(h => h.result === 'perfect').length;

  document.getElementById('autoSpeak').checked = await getAutoSpeak();
  document.getElementById('dashWordsLearned').textContent = perfect;
  document.getElementById('dashBestScore').textContent = await getBestScore();
  document.getElementById('dashGamesPlayed').textContent = await getGamesPlayed();

  // Load reminder interval
  chrome.runtime.sendMessage({ type: 'getReminder' }, (resp) => {
    if (resp) {
      document.getElementById('reminderInterval').value = String(resp.minutes);
    }
  });

  // Word history list
  const $hist = document.getElementById('wordHistory');
  if (history.length === 0) {
    $hist.innerHTML = '<div class="empty-state">No words yet. Play a game!</div>';
  } else {
    $hist.innerHTML = history.map(h => `
      <div class="word-row">
        <span class="word-en">${esc(h.en)}</span>
        <span class="word-ua">${esc(h.ua)}</span>
        <span class="word-badge ${h.result}">${h.result}</span>
      </div>
    `).join('');
  }

  // Active word list with mastery status
  const words = await getAllWords();
  const mastery = getWordMastery(history);
  const nextGameWords = getWordsForGame(words, history);
  document.getElementById('activeWordCount').textContent = words.length;
  document.getElementById('nextGameCount').textContent = nextGameWords.length;
  const $active = document.getElementById('activeWordList');
  const now = Date.now();
  $active.innerHTML = words.map(w => {
    const m = mastery[w.en.toLowerCase()];
    const streak = m ? m.streak : 0;
    const isDue = !m || streak === 0 || !m.lastPerfectTs ||
      (now - m.lastPerfectTs) >= REPEAT_INTERVALS[Math.min(streak, REPEAT_INTERVALS.length - 1)] * 3600000;
    let badge = '';
    if (streak >= MASTERY_THRESHOLD && !isDue) {
      badge = `<span class="word-badge mastered">mastered</span>`;
    } else if (streak > 0 && !isDue) {
      const hoursLeft = Math.ceil((REPEAT_INTERVALS[Math.min(streak, REPEAT_INTERVALS.length - 1)] * 3600000 - (now - m.lastPerfectTs)) / 3600000);
      const label = hoursLeft >= 24 ? Math.ceil(hoursLeft / 24) + 'd' : hoursLeft + 'h';
      badge = `<span class="word-badge learning">in ${label}</span>`;
    }
    return `
      <div class="word-row" style="${!isDue ? 'opacity:0.5' : ''}">
        <span class="word-en">${esc(w.en)}</span>
        <span class="word-ua">${esc(w.ua)}</span>
        ${badge}
      </div>`;
  }).join('');
}

function esc(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

async function uploadWords() {
  const $msg = document.getElementById('uploadMsg');
  const raw = document.getElementById('uploadText').value.trim();
  if (!raw) { $msg.className = 'upload-msg err'; $msg.textContent = 'Paste some JSON first'; return; }
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr) || arr.length === 0) throw new Error('Must be a non-empty array');
    const valid = arr.filter(w => w.en && w.ua && typeof w.en === 'string' && typeof w.ua === 'string');
    if (valid.length === 0) throw new Error('No valid {en, ua} entries found');
    const existing = await getCustomWords();
    const merged = [...existing];
    const allExisting = await getAllWords();
    let added = 0;
    let skipped = 0;
    for (const w of valid) {
      const lower = w.en.trim().toLowerCase();
      if (allExisting.some(m => m.en.toLowerCase() === lower) ||
          merged.some(m => m.en.toLowerCase() === lower)) {
        skipped++;
      } else {
        merged.push({ en: w.en.trim(), ua: w.ua.trim() });
        added++;
      }
    }
    await setCustomWords(merged);
    document.getElementById('uploadText').value = '';
    $msg.className = 'upload-msg ok';
    const parts = [];
    if (added) parts.push(`Added ${added} word${added !== 1 ? 's' : ''}`);
    if (skipped) parts.push(`${skipped} duplicate${skipped !== 1 ? 's' : ''} skipped`);
    $msg.textContent = parts.join(', ') || 'No new words to add';
    renderDashboard();
    setTimeout(() => { $msg.textContent = ''; }, 3000);
  } catch (e) {
    $msg.className = 'upload-msg err';
    $msg.textContent = 'Invalid JSON: ' + e.message;
  }
}

// ============ GAME ============
async function startGame() {
  hideOverlay();
  const allWords = await getAllWords();
  const history = await getHistory();
  WORDS = shuffleArray([...getWordsForGame(allWords, history)]);
  state = {
    wordIndex: 0,
    cursorPos: 0,
    strikes: 0,
    maxStrikes: 3,
    score: 0,
    combo: 0,
    bestCombo: 0,
    remaining: TIMER_LIMIT,
    timerInterval: null,
    locked: false,
    wordResults: [],
    slotStates: [],
    sessionHistory: [],
  };
  showScreen('game');
  state.timerInterval = setInterval(tickTimer, 1000);
  updateScore();
  buildProgress();
  updateTimerDisplay();
  loadWord();
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function tickTimer() {
  state.remaining--;
  updateTimerDisplay();
  if (state.remaining <= 0) {
    clearInterval(state.timerInterval);
    state.locked = true;
    timesUp();
  }
}

function updateTimerDisplay() {
  const t = Math.max(state.remaining, 0);
  const m = String(Math.floor(t / 60)).padStart(2, '0');
  const s = String(t % 60).padStart(2, '0');
  $timerText.textContent = `${m}:${s}`;
  const pct = (1 - t / TIMER_LIMIT) * 100;
  $timerFill.style.width = pct + '%';
  $timerFill.classList.toggle('danger', t <= 15);
}

function timesUp() {
  const word = WORDS[state.wordIndex];
  state.sessionHistory.push({ en: word.en, ua: word.ua, result: 'failed', ts: Date.now() });
  endGame(false);
}

function playErrorTick() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'square';
    osc.frequency.value = 220;
    gain.gain.value = 0.08;
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.12);
  } catch {}
}

function speakWord() {
  if (!WORDS.length) return;
  const word = WORDS[state.wordIndex];
  const utterance = new SpeechSynthesisUtterance(word.en);
  utterance.lang = 'en-US';
  utterance.rate = 0.85;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

function buildProgress() {
  $progress.innerHTML = '';
  WORDS.forEach((_, i) => {
    const d = document.createElement('div');
    d.className = 'dot' + (i === 0 ? ' active' : '');
    $progress.appendChild(d);
  });
}

function updateProgress() {
  const dots = $progress.children;
  for (let i = 0; i < dots.length; i++) {
    dots[i].className = 'dot';
    if (i < state.wordIndex) {
      dots[i].classList.add(state.wordResults[i] === 'perfect' ? 'done' : 'failed');
    }
    if (i === state.wordIndex) {
      dots[i].classList.add('active');
      const dotLeft = dots[i].offsetLeft;
      const dotWidth = dots[i].offsetWidth;
      const containerWidth = $progress.offsetWidth;
      $progress.scrollLeft = dotLeft - containerWidth / 2 + dotWidth / 2;
    }
  }
}

async function loadWord() {
  const word = WORDS[state.wordIndex];
  state.cursorPos = 0;
  state.strikes = 0;
  state.locked = false;
  state.slotStates = Array(word.en.length).fill('empty');

  $ua.textContent = word.ua;
  $hint.textContent = `${word.en.length} letters`;
  renderStrikes();
  renderSlots();
  updateProgress();
  if (await getAutoSpeak()) speakWord();
}

function renderStrikes() {
  $strikes.innerHTML = '';
  for (let i = 0; i < state.maxStrikes; i++) {
    const h = document.createElement('span');
    h.className = 'heart' + (i < state.strikes ? ' lost' : '');
    h.textContent = '❤️';
    $strikes.appendChild(h);
  }
}

function renderSlots() {
  const word = WORDS[state.wordIndex].en;
  $slots.innerHTML = '';
  for (let i = 0; i < word.length; i++) {
    const s = document.createElement('div');
    s.className = 'slot';
    if (state.slotStates[i] === 'correct') {
      s.classList.add('correct');
      s.textContent = word[i];
    } else if (state.slotStates[i] === 'wrong') {
      s.classList.add('wrong');
    } else if (state.slotStates[i] === 'reveal') {
      s.classList.add('reveal');
      s.textContent = word[i];
    }
    if (i === state.cursorPos && !state.locked) s.classList.add('active');
    $slots.appendChild(s);
  }
}

function updateScore() {
  $score.textContent = state.score;
  $combo.textContent = state.combo;
  if (state.combo >= 3) {
    $comboD.textContent = `${state.combo}x COMBO!`;
    $comboD.className = 'combo-display' + (state.combo >= 5 ? ' fire' : '');
  } else {
    $comboD.textContent = '';
  }
}

// ============ INPUT ============
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    if ($overlay.classList.contains('show')) {
      const btn = $msgBox.querySelector('.btn');
      if (btn) btn.click();
      return;
    }
    if (currentScreen === 'dashboard') {
      startGame();
      return;
    }
    return;
  }

  if (currentScreen !== 'game') return;
  if (state.locked) return;
  if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
    handleLetter(e.key.toLowerCase());
  }
});

function handleLetter(ch) {
  const word = WORDS[state.wordIndex].en;
  const expected = word[state.cursorPos];

  if (ch === expected) {
    state.slotStates[state.cursorPos] = 'correct';
    state.cursorPos++;
    renderSlots();

    if (state.cursorPos >= word.length) {
      wordComplete(state.strikes === 0);
    }
  } else {
    playErrorTick();
    state.slotStates[state.cursorPos] = 'wrong';
    state.strikes++;
    renderSlots();
    renderStrikes();

    setTimeout(() => {
      if (state.slotStates[state.cursorPos] === 'wrong') {
        state.slotStates[state.cursorPos] = 'empty';
        renderSlots();
      }
    }, 500);

    if (state.strikes >= state.maxStrikes) {
      state.locked = true;
      state.combo = 0;
      updateScore();
      revealWord();
    }
  }
}

function revealWord() {
  const word = WORDS[state.wordIndex].en;
  for (let i = 0; i < word.length; i++) {
    if (state.slotStates[i] !== 'correct') {
      state.slotStates[i] = 'reveal';
    }
  }
  renderSlots();

  state.sessionHistory.push({ en: word.en, ua: WORDS[state.wordIndex].ua, result: 'failed', ts: Date.now() });
  state.wordResults[state.wordIndex] = 'failed';

  setTimeout(() => {
    showOverlay(`
      <h2 style="color:var(--wrong)">OOPS!</h2>
      <p>The correct spelling is:</p>
      <div class="correct-word">${WORDS[state.wordIndex].en}</div>
      <button class="btn btn-accent" id="nextAfterFail">NEXT WORD</button>
      <div class="enter-hint">press Enter</div>
    `);
    document.getElementById('nextAfterFail').addEventListener('click', nextWordAfterFail);
  }, 800);
}

function nextWordAfterFail() {
  hideOverlay();
  state.wordIndex++;
  updateProgress();
  if (state.wordIndex >= WORDS.length) {
    endGame(true);
  } else {
    loadWord();
  }
}

function wordComplete(perfect) {
  state.locked = true;
  const word = WORDS[state.wordIndex];

  if (perfect) {
    state.score += 10 + state.combo * 2;
    state.combo++;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    state.wordResults[state.wordIndex] = 'perfect';
    state.sessionHistory.push({ en: word.en, ua: word.ua, result: 'perfect', ts: Date.now() });
  } else {
    state.score += 5;
    state.combo = 0;
    state.wordResults[state.wordIndex] = 'recovered';
    state.sessionHistory.push({ en: word.en, ua: word.ua, result: 'recovered', ts: Date.now() });
  }
  updateScore();
  fireConfetti();

  setTimeout(() => {
    state.wordIndex++;
    if (state.wordIndex >= WORDS.length) {
      endGame(true);
    } else {
      showOverlay(`
        <h2 style="color:var(--correct)">${perfect ? 'PERFECT!' : 'GOT IT!'}</h2>
        <p>${perfect ? 'No mistakes!' : 'You recovered nicely'}</p>
        <button class="btn btn-correct" id="nextWordBtn">NEXT WORD</button>
        <div class="enter-hint">press Enter</div>
      `);
      document.getElementById('nextWordBtn').addEventListener('click', nextWord);
    }
  }, 400);
}

function nextWord() {
  hideOverlay();
  loadWord();
}

// ============ END GAME ============
async function endGame(completed) {
  clearInterval(state.timerInterval);
  await incGamesPlayed();
  await setBestScore(state.score);
  await addHistory(state.sessionHistory);

  const perfects = state.wordResults.filter(r => r === 'perfect').length;
  const elapsed = TIMER_LIMIT - Math.max(state.remaining, 0);
  const m = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const s = String(elapsed % 60).padStart(2, '0');

  const title = completed
    ? `<h2 style="color:var(--correct)">YOU WIN!</h2>`
    : `<h2 style="color:var(--wrong)">TIME'S UP!</h2>`;
  const subtitle = completed
    ? `<p>You completed all ${WORDS.length} words!</p>`
    : `<p>Ran out of time on word ${state.wordIndex + 1} of ${WORDS.length}</p>`;

  showOverlay(`
    ${title}
    ${subtitle}
    <div class="final-stats">
      <div class="final-stat">
        <div class="val">${state.score}</div>
        <div class="lbl">Score</div>
      </div>
      <div class="final-stat">
        <div class="val">${m}:${s}</div>
        <div class="lbl">Time</div>
      </div>
      <div class="final-stat">
        <div class="val">${perfects}/${WORDS.length}</div>
        <div class="lbl">Perfect</div>
      </div>
      <div class="final-stat">
        <div class="val">${state.bestCombo}x</div>
        <div class="lbl">Best Combo</div>
      </div>
    </div>
    <button class="btn btn-accent" id="backMenuBtn">BACK TO MENU</button>
    <div class="enter-hint">press Enter</div>
  `);
  document.getElementById('backMenuBtn').addEventListener('click', backToDashboard);
}

function confirmQuit() {
  if (state.locked && currentScreen === 'game') {
    backToDashboard();
    return;
  }
  showOverlay(`
    <h2 style="color:var(--accent)">QUIT GAME?</h2>
    <p>Your progress will be lost.</p>
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
      <button class="btn btn-outline" id="keepPlayingBtn">KEEP PLAYING</button>
      <button class="btn btn-accent" id="forceQuitBtn">QUIT</button>
    </div>
  `);
  document.getElementById('keepPlayingBtn').addEventListener('click', hideOverlay);
  document.getElementById('forceQuitBtn').addEventListener('click', forceQuit);
}

async function forceQuit() {
  clearInterval(state.timerInterval);
  await addHistory(state.sessionHistory);
  hideOverlay();
  backToDashboard();
}

function backToDashboard() {
  hideOverlay();
  showScreen('dashboard');
  renderDashboard();
}

function showOverlay(html) {
  $msgBox.innerHTML = html;
  $overlay.classList.add('show');
}
function hideOverlay() {
  $overlay.classList.remove('show');
}

// ============ CONFETTI ============
const confettiCanvas = document.getElementById('confetti');
const ctx = confettiCanvas.getContext('2d');
let confettiPieces = [];
let confettiAnim = null;

function resizeConfetti() {
  confettiCanvas.width = document.body.clientWidth || 420;
  confettiCanvas.height = window.innerHeight || 600;
}
window.addEventListener('resize', resizeConfetti);
resizeConfetti();

function fireConfetti() {
  confettiPieces = [];
  const colors = ['#64c8ff','#2cb67d','#e53170','#64c8ff','#fffffe','#ffd803'];
  for (let i = 0; i < 40; i++) {
    confettiPieces.push({
      x: confettiCanvas.width / 2 + (Math.random()-0.5)*160,
      y: confettiCanvas.height / 2,
      vx: (Math.random()-0.5) * 14,
      vy: -Math.random() * 12 - 3,
      w: 5 + Math.random()*5,
      h: 3 + Math.random()*3,
      color: colors[Math.floor(Math.random()*colors.length)],
      rot: Math.random() * Math.PI * 2,
      rv: (Math.random()-0.5)*0.3,
      life: 1,
    });
  }
  if (!confettiAnim) animateConfetti();
}

function animateConfetti() {
  ctx.clearRect(0,0,confettiCanvas.width,confettiCanvas.height);
  confettiPieces = confettiPieces.filter(p => p.life > 0);
  if (confettiPieces.length === 0) { confettiAnim = null; return; }

  confettiPieces.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.4;
    p.rot += p.rv;
    p.life -= 0.012;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h);
    ctx.restore();
  });
  confettiAnim = requestAnimationFrame(animateConfetti);
}

// ============ EVENT LISTENERS ============
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('quitBtn').addEventListener('click', confirmQuit);
document.getElementById('speakBtn').addEventListener('click', speakWord);
document.getElementById('clearHistoryBtn').addEventListener('click', clearHistory);
document.getElementById('uploadBtn').addEventListener('click', uploadWords);
document.getElementById('autoSpeak').addEventListener('change', (e) => {
  setAutoSpeak(e.target.checked);
});
document.getElementById('reminderInterval').addEventListener('change', (e) => {
  const minutes = parseInt(e.target.value, 10);
  chrome.runtime.sendMessage({ type: 'setReminder', minutes });
});

// ============ FULLSCREEN ============
document.getElementById('fullscreenBtn').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('popup.html') });
  window.close();
});

// Detect if opened in a full tab (not popup) and apply fullscreen mode
if (window.innerWidth > 500 || !window.opener && window.location === window.parent.location) {
  const isPopup = window.innerHeight < 650 && window.innerWidth < 500;
  if (!isPopup) {
    document.body.classList.add('fullscreen');
    resizeConfetti();
  }
}

// ============ INIT ============
renderDashboard();
