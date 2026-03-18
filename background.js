// ============ BACKGROUND SERVICE WORKER ============
// Handles: reminders (alarms + notifications), context menu for adding words

const ALARM_NAME = 'spellItReminder';
const DEFAULT_INTERVAL_MINUTES = 120; // 2 hours

// ============ CONTEXT MENU ============
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'addToSpellIt',
    title: 'Add "%s" to Spell It!',
    contexts: ['selection']
  });

  // Set up default reminder
  chrome.storage.local.get('reminderInterval', (data) => {
    const minutes = data.reminderInterval || DEFAULT_INTERVAL_MINUTES;
    if (minutes > 0) {
      chrome.alarms.create(ALARM_NAME, { periodInMinutes: minutes });
    }
  });
});

// Handle context menu click
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'addToSpellIt' && info.selectionText) {
    const word = info.selectionText.trim().toLowerCase();
    if (word && /^[a-zA-Z]+$/.test(word)) {
      addWordFromContextMenu(word, tab.id);
    }
  }
});

async function addWordFromContextMenu(word, tabId) {
  const data = await chrome.storage.local.get('spellIt');
  const store = data.spellIt || {};
  const customWords = store.customWords || [];
  const defaultWords = getDefaultWords();

  // Check if already exists
  const allWords = customWords.length > 0 ? customWords : defaultWords;
  if (allWords.some(w => w.en.toLowerCase() === word)) {
    chrome.tabs.sendMessage(tabId, {
      type: 'wordAddResult',
      success: false,
      message: `"${word}" is already in your dictionary`
    });
    return;
  }

  // Add to custom words - merge defaults if first custom word
  const merged = customWords.length > 0 ? [...customWords] : [...defaultWords];
  merged.push({ en: word, ua: '(translate me)' });
  store.customWords = merged;
  await chrome.storage.local.set({ spellIt: store });

  chrome.tabs.sendMessage(tabId, {
    type: 'wordAddResult',
    success: true,
    message: `"${word}" added to Spell It!`
  });
}

function getDefaultWords() {
  return [
    { en: "immediately", ua: "негайно" },
    { en: "highlighted", ua: "виділений" },
    { en: "flagged", ua: "позначений" },
    { en: "until", ua: "поки / до" },
    { en: "repeats", ua: "повторює" },
    { en: "playful", ua: "грайливий" },
    { en: "algorithm", ua: "алгоритм" },
    { en: "repetition", ua: "повторення" },
    { en: "speech", ua: "мовлення" },
    { en: "verbalize", ua: "висловлювати" },
    { en: "misspelled", ua: "з помилкою" },
    { en: "because", ua: "тому що" },
    { en: "pronouncing", ua: "вимовляння" },
    { en: "propose", ua: "пропонувати" },
    { en: "dictionary", ua: "словник" },
    { en: "branch", ua: "гілка" },
    { en: "extension", ua: "розширення" },
    { en: "easily", ua: "легко" },
  ];
}

// ============ REMINDERS ============
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_NAME) return;

  const data = await chrome.storage.local.get('spellIt');
  const store = data.spellIt || {};
  const history = store.history || [];
  const customWords = store.customWords || [];
  const allWords = customWords.length > 0 ? customWords : getDefaultWords();

  // Count due words
  const mastery = getWordMastery(history);
  const now = Date.now();
  const REPEAT_INTERVALS = [0, 24, 72, 168];
  const dueCount = allWords.filter(w => {
    const m = mastery[w.en.toLowerCase()];
    if (!m || m.streak === 0) return true;
    if (!m.lastPerfectTs) return true;
    const intervalIdx = Math.min(m.streak, REPEAT_INTERVALS.length - 1);
    const waitMs = REPEAT_INTERVALS[intervalIdx] * 3600000;
    return (now - m.lastPerfectTs) >= waitMs;
  }).length;

  if (dueCount > 0) {
    chrome.notifications.create('spellItReminder', {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'Spell It! - Time to Practice',
      message: `You have ${dueCount} word${dueCount !== 1 ? 's' : ''} ready for review. Keep your streak going!`,
      priority: 1
    });
  }
});

// Open popup when notification clicked
chrome.notifications.onClicked.addListener((notifId) => {
  if (notifId === 'spellItReminder') {
    chrome.action.openPopup();
  }
});

async function addWordFromContentScript(word, tabId) {
  const data = await chrome.storage.local.get('spellIt');
  const store = data.spellIt || {};
  const customWords = store.customWords || [];
  const defaultWords = getDefaultWords();

  const allWords = customWords.length > 0 ? customWords : defaultWords;
  if (allWords.some(w => w.en.toLowerCase() === word)) {
    if (tabId) {
      chrome.tabs.sendMessage(tabId, {
        type: 'wordAddResult',
        success: false,
        message: `"${word}" is already in your dictionary`
      });
    }
    return;
  }

  const merged = customWords.length > 0 ? [...customWords] : [...defaultWords];
  merged.push({ en: word, ua: '(translate me)' });
  store.customWords = merged;
  await chrome.storage.local.set({ spellIt: store });

  if (tabId) {
    chrome.tabs.sendMessage(tabId, {
      type: 'wordAddResult',
      success: true,
      message: `"${word}" added to Spell It!`
    });
  }
}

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

// ============ MESSAGE HANDLING ============
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'addWordFromContent') {
    addWordFromContentScript(msg.word, sender.tab?.id);
  }
  if (msg.type === 'setReminder') {
    const minutes = msg.minutes;
    chrome.storage.local.set({ reminderInterval: minutes });
    chrome.alarms.clear(ALARM_NAME);
    if (minutes > 0) {
      chrome.alarms.create(ALARM_NAME, { periodInMinutes: minutes });
    }
    sendResponse({ ok: true });
  }
  if (msg.type === 'getReminder') {
    chrome.storage.local.get('reminderInterval', (data) => {
      sendResponse({ minutes: data.reminderInterval || DEFAULT_INTERVAL_MINUTES });
    });
    return true; // async response
  }
});
