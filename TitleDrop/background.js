chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    titledrop_enabled: true,
    titledrop_tone: 'blunt',
    titledrop_count: 0,
  });
});
