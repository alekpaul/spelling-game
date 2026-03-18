// ============ CONTENT SCRIPT ============
// Detects misspelled words (red underline) in text inputs and offers to add them to Spell It!

let tooltip = null;

// Listen for right-click on input fields and contenteditable areas to detect misspelled words
document.addEventListener('contextmenu', (e) => {
  const target = e.target;
  const isEditable = target.matches('input[type="text"], input:not([type]), textarea, [contenteditable="true"], [contenteditable=""]');
  if (!isEditable) return;

  const word = getWordAtCursor(target);
  if (word && word.length > 1 && /^[a-zA-Z]+$/.test(word)) {
    // Small delay to not interfere with native context menu
    setTimeout(() => showAddTooltip(word, e.clientX, e.clientY), 100);
  }
});

// Detect misspelled words by monitoring input events and checking against spellcheck
document.addEventListener('input', debounce((e) => {
  const target = e.target;
  if (!target.matches('input[type="text"], input:not([type]), textarea')) return;
  if (!target.spellcheck) return;

  // Look for misspelled indicators via the browser's spellcheck
  checkForMisspelledWords(target);
}, 1500));

function checkForMisspelledWords(element) {
  const text = element.value || element.textContent || '';
  const words = text.split(/\s+/).filter(w => /^[a-zA-Z]{2,}$/.test(w));

  // We can't directly detect the browser's red underline from JS,
  // but we can show a subtle indicator for words that might be misspelled
  // using the element's spellcheck attribute as a hint
  // The context menu + selection approach is the primary detection method
}

function getWordAtCursor(element) {
  if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
    const text = element.value;
    const pos = element.selectionStart;
    if (pos === undefined) return null;

    // Find word boundaries around cursor
    let start = pos;
    let end = pos;
    while (start > 0 && /[a-zA-Z]/.test(text[start - 1])) start--;
    while (end < text.length && /[a-zA-Z]/.test(text[end])) end++;

    return text.slice(start, end);
  }

  // For contenteditable
  const selection = window.getSelection();
  if (!selection.rangeCount) return null;

  const range = selection.getRangeAt(0);
  const text = range.startContainer.textContent || '';
  const pos = range.startOffset;

  let start = pos;
  let end = pos;
  while (start > 0 && /[a-zA-Z]/.test(text[start - 1])) start--;
  while (end < text.length && /[a-zA-Z]/.test(text[end])) end++;

  return text.slice(start, end);
}

function showAddTooltip(word, x, y) {
  removeTooltip();

  tooltip = document.createElement('div');
  tooltip.className = 'spell-it-tooltip';
  tooltip.innerHTML = `
    <span class="spell-it-tooltip-text">Add "<b>${escapeHtml(word)}</b>" to Spell It?</span>
    <button class="spell-it-tooltip-btn spell-it-tooltip-add">Add</button>
    <button class="spell-it-tooltip-btn spell-it-tooltip-close">&times;</button>
  `;

  // Position near the cursor but within viewport
  const tooltipWidth = 280;
  const tooltipHeight = 40;
  let left = Math.min(x, window.innerWidth - tooltipWidth - 10);
  let top = y - tooltipHeight - 10;
  if (top < 0) top = y + 20;

  tooltip.style.left = left + 'px';
  tooltip.style.top = top + 'px';

  tooltip.querySelector('.spell-it-tooltip-add').addEventListener('click', () => {
    addWord(word.toLowerCase());
    removeTooltip();
  });
  tooltip.querySelector('.spell-it-tooltip-close').addEventListener('click', removeTooltip);

  document.body.appendChild(tooltip);

  // Auto-remove after 5 seconds
  setTimeout(removeTooltip, 5000);
}

function removeTooltip() {
  if (tooltip && tooltip.parentNode) {
    tooltip.parentNode.removeChild(tooltip);
  }
  tooltip = null;
}

function addWord(word) {
  chrome.runtime.sendMessage({
    type: 'addWordFromContent',
    word: word
  });

  // Show brief confirmation
  showNotification(`"${word}" added to Spell It!`);
}

function showNotification(message) {
  const notif = document.createElement('div');
  notif.className = 'spell-it-notification';
  notif.textContent = message;
  document.body.appendChild(notif);

  // Trigger animation
  requestAnimationFrame(() => notif.classList.add('show'));

  setTimeout(() => {
    notif.classList.remove('show');
    setTimeout(() => {
      if (notif.parentNode) notif.parentNode.removeChild(notif);
    }, 300);
  }, 2000);
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function debounce(fn, delay) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

// Listen for results from background
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'wordAddResult') {
    showNotification(msg.message);
  }
});

// Also handle the addWordFromContent in background
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // This is handled in background.js
});
