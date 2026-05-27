(function () {
  'use strict';

  const SELECTORS = [
    '.text-body-medium',
    '.pv-text-details__left-panel span',
    '.feed-shared-actor__description',
    '.artdeco-entity-lockup__subtitle',
  ];

  // Multi-word phrases sorted longest-first at runtime to avoid partial-match gaps
  const STRIP_PHRASES = [
    'dog dad', 'cat mom', 'human capital', 'revenue growth',
    'thought leader', 'top voice', 'servant leader',
    'on a mission to', 'passionate about', 'obsessed with',
    'visionary', 'ninja', 'guru', 'rockstar', 'wizard',
    'disruptor', 'synergy', 'synergistic', 'evangelist', 'maven',
    'ecosystem', 'leverage', 'stakeholder',
    'speaker', 'coach', 'dad', 'mom', 'husband', 'wife',
    'tedx', 'forbes',
  ];

  const SENIORITY_WORDS = [
    'head of', 'vice president',
    'senior', 'director', 'principal', 'associate',
    'executive', 'junior', 'lead', 'chief', 'staff',
    'vp', 'sr', 'jr',
  ];

  let settings = { enabled: true, tone: 'blunt' };
  let deflatedCount = 0;
  let observer = null;

  // ── Styles ────────────────────────────────────────────────────────────────

  function injectStyles() {
    if (document.getElementById('titledrop-styles')) return;
    const s = document.createElement('style');
    s.id = 'titledrop-styles';
    s.textContent = `
      .td-badge {
        display: inline-flex;
        align-items: center;
        position: relative;
        background: #0a66c2;
        color: #fff !important;
        font-size: 11px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
        font-weight: 500;
        letter-spacing: 0.01em;
        line-height: 1.5;
        white-space: nowrap;
        padding: 2px 10px 2px 12px;
        border-radius: 999px;
        margin-left: 10px;
        vertical-align: middle;
        cursor: default;
        flex-shrink: 0;
        text-decoration: none !important;
      }
      /* left-pointing speech-bubble tail */
      .td-badge::before {
        content: '';
        position: absolute;
        left: -6px;
        top: 50%;
        transform: translateY(-50%);
        width: 0;
        height: 0;
        border-top: 5px solid transparent;
        border-bottom: 5px solid transparent;
        border-right: 6px solid #0a66c2;
      }
    `;
    document.head.appendChild(s);
  }

  // ── Deflation logic ───────────────────────────────────────────────────────

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function deflate(originalText) {
    // LinkedIn feed items start with a visually-hidden "•" child node,
    // so take the first non-empty segment rather than blindly taking [0].
    const parts = originalText.split(/[|•]/);
    let result = parts.find(p => p.trim().length > 0) || originalText;

    result = result.replace(/(\p{Emoji_Presentation}|\p{Extended_Pictographic})/gu, '');

    const sortedPhrases = [...STRIP_PHRASES].sort((a, b) => b.length - a.length);
    for (const phrase of sortedPhrases) {
      result = result.replace(new RegExp(`\\b${escapeRegex(phrase)}\\b`, 'gi'), ' ');
    }

    if (settings.tone === 'blunt' || settings.tone === 'savage') {
      const sortedSeniority = [...SENIORITY_WORDS].sort((a, b) => b.length - a.length);
      for (const word of sortedSeniority) {
        result = result.replace(new RegExp(`\\b${escapeRegex(word)}\\b`, 'gi'), ' ');
      }
    }

    result = result
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^[,;\-|&\s]+|[,;\-|&\s]+$/g, '')
      .trim();

    if (settings.tone === 'savage' && result.length > 0) {
      result += ' (probably)';
    }

    return result;
  }

  // ── DOM manipulation ──────────────────────────────────────────────────────

  function processElement(el) {
    // Skip already-processed elements and our own badges
    if (el.hasAttribute('data-td') || el.classList.contains('td-badge')) return;

    const text = el.textContent.trim();
    if (!text || text.length < 3 || text.length > 200) return;

    const deflated = deflate(text);
    if (!deflated || deflated === text) return;

    el.setAttribute('data-td', '1');

    const badge = document.createElement('span');
    badge.className = 'td-badge';
    badge.textContent = deflated;
    // Append inside the element so the badge is inline with the title text.
    // insertAdjacentElement('afterend') puts it as a sibling which ends up
    // on a new line inside LinkedIn's flex-column containers.
    el.appendChild(badge);

    console.log('[TitleDrop]', `"${text}" → "${deflated}"`);

    deflatedCount++;
    chrome.storage.local.set({ titledrop_count: deflatedCount });
  }

  function processAll() {
    SELECTORS.forEach(sel => document.querySelectorAll(sel).forEach(processElement));
  }

  function restoreAll() {
    document.querySelectorAll('.td-badge').forEach(el => el.remove());
    document.querySelectorAll('[data-td]').forEach(el => el.removeAttribute('data-td'));
  }

  function reprocessAll() {
    restoreAll();
    processAll();
  }

  // ── Observer ──────────────────────────────────────────────────────────────

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver(mutations => {
      for (const { addedNodes } of mutations) {
        for (const node of addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.classList?.contains('td-badge')) continue;
          SELECTORS.forEach(sel => {
            if (node.matches?.(sel)) processElement(node);
            node.querySelectorAll(sel).forEach(processElement);
          });
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function stopObserver() {
    observer?.disconnect();
    observer = null;
  }

  // ── Boot ──────────────────────────────────────────────────────────────────

  chrome.storage.local.get(
    ['titledrop_enabled', 'titledrop_tone', 'titledrop_count'],
    ({ titledrop_enabled, titledrop_tone, titledrop_count }) => {
      settings.enabled = titledrop_enabled !== false;
      settings.tone = titledrop_tone || 'blunt';
      deflatedCount = titledrop_count || 0;

      if (settings.enabled) {
        injectStyles();
        processAll();
        startObserver();
      }
    }
  );

  chrome.storage.onChanged.addListener(changes => {
    if ('titledrop_enabled' in changes) {
      settings.enabled = changes.titledrop_enabled.newValue;
      if (settings.enabled) {
        injectStyles();
        processAll();
        startObserver();
      } else {
        stopObserver();
        restoreAll();
      }
    }

    if ('titledrop_tone' in changes) {
      settings.tone = changes.titledrop_tone.newValue;
      if (settings.enabled) reprocessAll();
    }
  });
})();
