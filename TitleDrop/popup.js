const toggle = document.getElementById('enableToggle');
const toneButtons = document.querySelectorAll('.tone-btn');
const counterNum = document.getElementById('counterNum');

function setDisabledState(disabled) {
  document.body.classList.toggle('disabled', disabled);
}

function setActiveTone(tone) {
  toneButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.tone === tone));
}

// Load initial state
chrome.storage.local.get(
  ['titledrop_enabled', 'titledrop_tone', 'titledrop_count'],
  ({ titledrop_enabled, titledrop_tone, titledrop_count }) => {
    const enabled = titledrop_enabled !== false;
    toggle.checked = enabled;
    setDisabledState(!enabled);
    setActiveTone(titledrop_tone || 'blunt');
    counterNum.textContent = titledrop_count || 0;
  }
);

// Watch for counter updates from the content script
chrome.storage.onChanged.addListener(changes => {
  if ('titledrop_count' in changes) {
    counterNum.textContent = changes.titledrop_count.newValue;
  }
});

toggle.addEventListener('change', () => {
  const enabled = toggle.checked;
  setDisabledState(!enabled);
  chrome.storage.local.set({ titledrop_enabled: enabled });
});

toneButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveTone(btn.dataset.tone);
    chrome.storage.local.set({ titledrop_tone: btn.dataset.tone });
  });
});
