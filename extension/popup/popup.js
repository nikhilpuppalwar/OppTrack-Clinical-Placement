/**
 * OppTrack Extension — Popup Logic
 *
 * Fully synchronized with Website AI Integration Settings (Groq, OpenAI, Anthropic, OpenRouter, DeepSeek, etc.)
 */

const $ = (id) => document.getElementById(id);

let currentTab = null;
let matchedOpp = null;

const PRESET_PROVIDERS = [
  { value: 'groq', label: 'Groq Cloud (Fast LPU Inference — Recommended)' },
  { value: 'gemini', label: 'Google Gemini (gemini-2.0-flash / 1.5-flash)' },
  { value: 'openai', label: 'OpenAI (GPT-4o / GPT-4o-mini)' },
  { value: 'anthropic', label: 'Anthropic (Claude 3.5 / 3.7)' },
  { value: 'deepseek', label: 'DeepSeek AI (V3 / R1)' },
  { value: 'openrouter', label: 'OpenRouter.ai (Universal Multi-Model API)' },
  { value: 'together', label: 'Together.ai (Open Source Models)' },
  { value: 'mistral', label: 'Mistral AI (Codestral / Large)' },
  { value: 'ollama', label: 'Ollama / Local LLM (Self-hosted)' },
  { value: 'other', label: '✏️ Custom Provider / OpenAI-Compatible Endpoint...' },
];

const PRESET_MODELS = {
  groq: [
    { value: 'openai/gpt-oss-120b', label: 'openai/gpt-oss-120b (Recommended — High Quality & Fast)' },
    { value: 'openai/gpt-oss-20b', label: 'openai/gpt-oss-20b (Ultra Fast)' },
    { value: 'llama-3.3-70b-specdec', label: 'llama-3.3-70b-specdec (Speculative Decoding)' },
    { value: 'llama-3.1-70b-versatile', label: 'llama-3.1-70b-versatile (Active)' },
    { value: 'meta-llama/llama-guard-3-8b', label: 'meta-llama/llama-guard-3-8b' },
    { value: 'other', label: '✏️ Custom Model Name...' },
  ],
  gemini: [
    { value: 'gemini-2.0-flash', label: 'gemini-2.0-flash (Recommended — Latest & Fastest)' },
    { value: 'gemini-2.0-flash-lite', label: 'gemini-2.0-flash-lite (Cost-effective)' },
    { value: 'gemini-1.5-flash-latest', label: 'gemini-1.5-flash-latest (Reliable)' },
    { value: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Next-Gen Preview)' },
    { value: 'other', label: '✏️ Custom Model Name...' },
  ],
  openai: [
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini (Recommended — Fast & Low Cost)' },
    { value: 'gpt-4o', label: 'gpt-4o (High Reasoning Accuracy)' },
    { value: 'o3-mini', label: 'o3-mini (Advanced Reasoning)' },
    { value: 'gpt-4-turbo', label: 'gpt-4-turbo (Production Standard)' },
    { value: 'other', label: '✏️ Custom Model Name...' },
  ],
  anthropic: [
    { value: 'claude-3-5-haiku-latest', label: 'claude-3-5-haiku-latest (Recommended — Fast & Sharp)' },
    { value: 'claude-3-5-sonnet-latest', label: 'claude-3-5-sonnet-latest (Top Reasoning)' },
    { value: 'claude-3-7-sonnet-latest', label: 'claude-3-7-sonnet-latest (Hybrid Reasoning)' },
    { value: 'other', label: '✏️ Custom Model Name...' },
  ],
  openrouter: [
    { value: 'meta-llama/llama-3.3-70b-instruct', label: 'meta-llama/llama-3.3-70b-instruct' },
    { value: 'deepseek/deepseek-chat', label: 'deepseek/deepseek-chat (DeepSeek V3)' },
    { value: 'deepseek/deepseek-r1', label: 'deepseek/deepseek-r1 (Reasoning)' },
    { value: 'google/gemini-2.0-flash-001', label: 'google/gemini-2.0-flash-001' },
    { value: 'other', label: '✏️ Custom Model Name...' },
  ],
  deepseek: [
    { value: 'deepseek-chat', label: 'deepseek-chat (DeepSeek V3 — Recommended)' },
    { value: 'deepseek-reasoner', label: 'deepseek-reasoner (DeepSeek R1)' },
    { value: 'other', label: '✏️ Custom Model Name...' },
  ],
  together: [
    { value: 'meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo', label: 'Meta-Llama-3.1-70B-Instruct-Turbo' },
    { value: 'mistralai/Mixtral-8x22B-Instruct-v0.1', label: 'Mixtral-8x22B-Instruct-v0.1' },
    { value: 'deepseek-ai/DeepSeek-V3', label: 'deepseek-ai/DeepSeek-V3' },
    { value: 'other', label: '✏️ Custom Model Name...' },
  ],
  mistral: [
    { value: 'mistral-large-latest', label: 'mistral-large-latest' },
    { value: 'mistral-small-latest', label: 'mistral-small-latest' },
    { value: 'codestral-latest', label: 'codestral-latest' },
    { value: 'other', label: '✏️ Custom Model Name...' },
  ],
  ollama: [
    { value: 'llama3.3', label: 'llama3.3 (Local)' },
    { value: 'mistral', label: 'mistral (Local)' },
    { value: 'qwen2.5', label: 'qwen2.5 (Local)' },
    { value: 'deepseek-r1', label: 'deepseek-r1 (Local)' },
    { value: 'other', label: '✏️ Custom Model Name...' },
  ],
  other: [
    { value: 'other', label: '✏️ Enter Custom Model Name...' },
  ],
};

let isCustomProvider = false;
let isCustomModel = false;

function setLoadingProgress(percent, text) {
  const bar = $('loading-progress-bar');
  const track = $('loading-progress-track');
  const statusEl = $('loading-status-text');
  if (bar) bar.style.width = `${Math.min(100, Math.max(0, percent))}%`;
  if (track) track.setAttribute('aria-valuenow', String(Math.round(percent)));
  if (statusEl && text) statusEl.textContent = text;
}

function updateServerPill(id, state, label) {
  const el = $(id);
  if (!el) return;
  el.className = `loading-server-pill ${state}`;
  el.textContent = label;
}

async function ensureServersReady() {
  const retryBtn = $('retry-servers-btn');
  if (retryBtn) retryBtn.classList.add('hidden');

  updateServerPill('vercel-server-pill', 'checking', 'Checking…');
  updateServerPill('render-server-pill', 'checking', 'Checking…');
  setLoadingProgress(15, 'Checking Vercel & Render servers…');

  const maxAttempts = 18; // ~45s max for Render free-tier cold start
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await msg('CHECK_SERVERS');
    const vercelOk = Boolean(res?.vercelOk);
    const renderOk = Boolean(res?.renderOk);

    updateServerPill('vercel-server-pill', vercelOk ? 'online' : 'starting', vercelOk ? 'Online' : 'Waking up…');
    updateServerPill('render-server-pill', renderOk ? 'online' : 'starting', renderOk ? 'Online' : 'Starting…');

    if (vercelOk && renderOk) {
      setLoadingProgress(75, 'Servers online — verifying session…');
      return true;
    }

    const progress = 20 + Math.min(50, Math.round((attempt / maxAttempts) * 50));
    const target = !renderOk && !vercelOk ? 'Render & Vercel servers' : !renderOk ? 'Render API server' : 'Vercel web server';
    setLoadingProgress(progress, `Starting ${target}… (${attempt}/${maxAttempts})`);

    await new Promise(r => setTimeout(r, 2500));
  }

  // Final state if still unreachable
  const finalCheck = await msg('CHECK_SERVERS');
  updateServerPill('vercel-server-pill', finalCheck?.vercelOk ? 'online' : 'offline', finalCheck?.vercelOk ? 'Online' : 'Offline');
  updateServerPill('render-server-pill', finalCheck?.renderOk ? 'online' : 'offline', finalCheck?.renderOk ? 'Online' : 'Offline');

  if (finalCheck?.renderOk && finalCheck?.vercelOk) {
    setLoadingProgress(75, 'Servers online — verifying session…');
    return true;
  }

  setLoadingProgress(70, 'Server did not respond in time. Please retry.');
  if (retryBtn) {
    retryBtn.classList.remove('hidden');
    retryBtn.onclick = () => init();
  }
  return false;
}

// ─── Init ─────────────────────────────────────────────────────────────────────
async function init() {
  await setupTheme();

  show('loading-view');
  hide('login-view');
  hide('main-view');

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab;

  const serversReady = await ensureServersReady();
  if (!serversReady) return;

  setLoadingProgress(85, 'Syncing OppTrack session…');
  let auth = await msg('GET_AUTH');

  if (!auth.token) {
    // Attempt silent auto-sync from any open OppTrack tab
    const autoSynced = await tryAutoSyncWebSession(false);
    if (autoSynced) {
      auth = await msg('GET_AUTH');
    }
  }

  if (!auth.token) {
    setLoadingProgress(100, 'Ready');
    hide('loading-view');
    show('login-view');
    hide('main-view');
    return;
  }

  // Actively verify token with backend
  setLoadingProgress(95, 'Loading your profile…');
  const verifyRes = await msg('GET_PROFILE');
  if (!verifyRes.ok && verifyRes.status === 401) {
    console.warn('OppTrack: Token expired or rejected by server.');
    await msg('LOGOUT');
    showError('Your previous session expired. Please sign in or sync from web tab.');
    hide('loading-view');
    show('login-view');
    hide('main-view');
    return;
  }

  setLoadingProgress(100, 'Ready');
  hide('loading-view');
  show('main-view');
  hide('login-view');
  const name = verifyRes.data?.candidateName || auth.user?.name || auth.user?.email || 'User';
  $('user-name').textContent = name;

  // Load Settings (API Key, Provider, Model, Base URL)
  loadSettings();

  // Determine if current page is a Google Form
  const isGoogleForm =
    tab?.url?.includes('docs.google.com/forms') && !tab?.url?.includes('formResponse');

  if (isGoogleForm) {
    $('status-dot').className = 'status-dot ready';
    $('status-text').textContent = 'Google Form detected — ready for AI fill';
    $('autofill-btn').disabled = false;
    $('analyze-btn').disabled = false;
    if ($('save-to-opp-btn')) $('save-to-opp-btn').disabled = false;

    try {
      const formKey = new URL(tab.url).origin + new URL(tab.url).pathname;
      const draftData = await chrome.storage.local.get(`opptrack_draft_${formKey}`);
      if (draftData?.[`opptrack_draft_${formKey}`]?.answers?.length && $('restore-draft-btn')) {
        $('restore-draft-btn').classList.remove('hidden');
      }
    } catch {}

    try {
      const res = await msg('MATCH_URL', { url: tab.url });
      if (res.ok && res.data) {
        matchedOpp = res.data;
        $('opp-title').textContent = `${matchedOpp.company} — ${matchedOpp.role}`;
        $('opp-banner').classList.remove('hidden');
        if ($('open-opp-detail-btn')) $('open-opp-detail-btn').classList.remove('hidden');

        if (matchedOpp.eligibilityCheckResult?.status === 'not_eligible' && $('elig-warning')) {
          const minCgpa = matchedOpp.eligibility?.minCGPA;
          $('elig-warning').textContent = minCgpa != null
            ? `Eligibility warning: Profile does not meet cut-off (Min CGPA: ${minCgpa}).`
            : 'Eligibility warning: Your profile may not meet this drive\'s criteria.';
          $('elig-warning').classList.remove('hidden');
        }

        await msg('REGISTER_PENDING_SUBMISSION', {
          tabId: tab.id,
          opportunityId: matchedOpp._id,
          company: matchedOpp.company,
          role: matchedOpp.role,
          formUrl: tab.url,
          userOptedIn: false,
        });
      } else if ($('track-unlinked-btn')) {
        $('track-unlinked-btn').classList.remove('hidden');
      }
    } catch (e) {
      console.error('OppTrack: match-url failed', e);
    }
  } else {
    $('status-dot').className = 'status-dot';
    $('status-text').textContent = 'Open a Google Form to use AI features';
    $('autofill-btn').disabled = true;
    $('analyze-btn').disabled = true;
    if ($('save-to-opp-btn')) $('save-to-opp-btn').disabled = true;
  }

  loadRecentForms();
}

function updateEndpointAndKeyHint(provider, baseUrl = '') {
  const isLocal = provider === 'ollama' || baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');
  const keyInput = $('llm-api-key');
  const keyHint = $('key-hint');
  const baseUrlGroup = $('base-url-group');

  if (baseUrlGroup) {
    if (provider === 'ollama' || provider === 'other' || isCustomProvider || baseUrl) {
      baseUrlGroup.classList.remove('hidden');
    } else {
      baseUrlGroup.classList.add('hidden');
    }
  }

  if (isLocal) {
    if (keyHint) {
      keyHint.textContent = 'Optional (Local)';
      keyHint.style.color = '#16A34A';
    }
    if (keyInput) keyInput.placeholder = 'Optional for local Ollama / LM Studio (or leave blank)';
  } else {
    if (keyHint) {
      keyHint.textContent = `Required for ${provider || 'AI'}`;
      keyHint.style.color = '';
    }
    if (keyInput) keyInput.placeholder = 'Paste your API key (gsk_… / sk-or-… / AIzaSy…)';
  }
}

// ─── Settings Logic (Synced 100% with Web App) ────────────────────────────────
async function loadSettings() {
  const res = await msg('GET_SETTINGS');
  if (res.ok && res.data) {
    const s = res.data;
    const provider = s.llmProvider || 'groq';
    const model = s.llmModel || 'openai/gpt-oss-120b';
    const baseUrl = s.llmBaseUrl || '';

    const isKnownProvider = PRESET_PROVIDERS.some((p) => p.value === provider);
    if (!isKnownProvider && provider) {
      setIsCustomProvider(true);
      $('custom-provider-input').value = provider;
    } else {
      setIsCustomProvider(false);
      $('llm-provider').value = provider;
    }

    if ($('llm-base-url')) {
      $('llm-base-url').value = baseUrl;
    }

    updateModelSelectOptions(provider, model);

    $('llm-api-key').value = s.llmApiKey || '';
    updateEndpointAndKeyHint(provider, baseUrl);

    const msgEl = $('settings-msg');
    const isLocal = provider === 'ollama' || baseUrl.includes('localhost');
    if (s.hasApiKey || isLocal) {
      msgEl.textContent = '🟢 AI Engine active & synced with database account!';
      msgEl.className = 'settings-msg success';
      msgEl.classList.remove('hidden');
    } else {
      msgEl.textContent = '⚠️ No AI API Key set. Enter your key above to enable AI.';
      msgEl.className = 'settings-msg error';
      msgEl.classList.remove('hidden');
    }
  }
}

function updateModelSelectOptions(provider, selectedModel) {
  const select = $('llm-model-select');
  select.innerHTML = '';

  const models = PRESET_MODELS[provider] || [
    { value: 'openai/gpt-oss-120b', label: 'openai/gpt-oss-120b' },
    { value: 'other', label: '✏️ Custom Model Name...' },
  ];

  models.forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m.value;
    opt.textContent = m.label;
    select.appendChild(opt);
  });

  const isKnownModel = models.some((m) => m.value === selectedModel);
  if (!isKnownModel && selectedModel) {
    setIsCustomModel(true);
    select.value = 'other';
    $('custom-model-input').value = selectedModel;
  } else {
    setIsCustomModel(false);
    select.value = selectedModel || models[0]?.value || '';
  }
}

function setIsCustomProvider(custom) {
  isCustomProvider = custom;
  if (custom) {
    $('llm-provider').classList.add('hidden');
    $('custom-provider-input').classList.remove('hidden');
    $('toggle-custom-provider').textContent = '← Presets';
    if ($('base-url-group')) $('base-url-group').classList.remove('hidden');
  } else {
    $('llm-provider').classList.remove('hidden');
    $('custom-provider-input').classList.add('hidden');
    $('toggle-custom-provider').textContent = '✏️ Custom';
  }
  updateEndpointAndKeyHint(
    custom ? $('custom-provider-input').value : $('llm-provider').value,
    $('llm-base-url')?.value
  );
}

function setIsCustomModel(custom) {
  isCustomModel = custom;
  if (custom) {
    $('llm-model-select').classList.add('hidden');
    $('custom-model-input').classList.remove('hidden');
    $('toggle-custom-model').textContent = '← Presets';
  } else {
    $('llm-model-select').classList.remove('hidden');
    $('custom-model-input').classList.add('hidden');
    $('toggle-custom-model').textContent = '✏️ Custom';
  }
}

// Provider Select Change
$('llm-provider').addEventListener('change', (e) => {
  const prov = e.target.value;
  if (prov === 'other') {
    setIsCustomProvider(true);
    return;
  }
  const defaultModels = {
    groq: 'openai/gpt-oss-120b',
    gemini: 'gemini-2.0-flash',
    openai: 'gpt-4o-mini',
    anthropic: 'claude-3-5-haiku-latest',
    openrouter: 'meta-llama/llama-3.3-70b-instruct',
    deepseek: 'deepseek-chat',
    together: 'meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo',
    mistral: 'mistral-large-latest',
    ollama: 'llama3.3',
  };
  const defModel = defaultModels[prov] || 'openai/gpt-oss-120b';
  updateModelSelectOptions(prov, defModel);

  if (prov === 'ollama' && $('llm-base-url') && !$('llm-base-url').value.trim()) {
    $('llm-base-url').value = 'http://localhost:11434/v1';
  }

  updateEndpointAndKeyHint(prov, $('llm-base-url')?.value);
});

// Custom Provider Input Change
$('custom-provider-input').addEventListener('input', (e) => {
  updateEndpointAndKeyHint(e.target.value, $('llm-base-url')?.value);
});

// Base URL Input Change
if ($('llm-base-url')) {
  $('llm-base-url').addEventListener('input', (e) => {
    const prov = isCustomProvider ? $('custom-provider-input').value : $('llm-provider').value;
    updateEndpointAndKeyHint(prov, e.target.value);
  });
}

// Model Select Change
$('llm-model-select').addEventListener('change', (e) => {
  if (e.target.value === 'other') {
    setIsCustomModel(true);
  }
});

// Toggles for Custom
$('toggle-custom-provider').addEventListener('click', () => {
  setIsCustomProvider(!isCustomProvider);
});

$('toggle-custom-model').addEventListener('click', () => {
  setIsCustomModel(!isCustomModel);
});

// Eye visibility toggle
$('toggle-key-visibility').addEventListener('click', () => {
  const input = $('llm-api-key');
  const isPass = input.type === 'password';
  input.type = isPass ? 'text' : 'password';
  $('toggle-key-visibility').innerHTML = isPass 
    ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>'
    : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
});

$('settings-toggle-btn').addEventListener('click', () => {
  const card = $('settings-card');
  card.classList.toggle('hidden');
});

// Helper to get active settings object
function getSettingsFromUI() {
  const provider = isCustomProvider
    ? $('custom-provider-input').value.trim()
    : $('llm-provider').value;

  const model = isCustomModel
    ? $('custom-model-input').value.trim()
    : $('llm-model-select').value;

  const baseUrl = $('llm-base-url') ? $('llm-base-url').value.trim() : '';

  return {
    llmProvider: provider,
    llmApiKey: $('llm-api-key').value.trim(),
    llmModel: model,
    llmBaseUrl: baseUrl,
  };
}

// Test AI Connection Button
$('test-ai-btn').addEventListener('click', async () => {
  const settings = getSettingsFromUI();
  const btn = $('test-ai-btn');
  btn.disabled = true;
  btn.textContent = 'Testing…';

  const msgEl = $('settings-msg');
  const res = await msg('TEST_AI_KEY', { settings });
  btn.disabled = false;
  btn.textContent = '✨ Test AI';

  if (res.ok) {
    msgEl.textContent = `✓ ${res.data?.message || 'AI Connected Successfully!'}`;
    msgEl.className = 'settings-msg success';
    msgEl.classList.remove('hidden');
  } else {
    msgEl.textContent = `Failed: ${res.data?.message || res.error || 'AI Key test failed.'}`;
    msgEl.className = 'settings-msg error';
    msgEl.classList.remove('hidden');
  }
});

// Save & Sync Settings Button
$('save-settings-btn').addEventListener('click', async () => {
  const settings = getSettingsFromUI();
  const btn = $('save-settings-btn');
  btn.disabled = true;
  btn.textContent = 'Saving…';

  const msgEl = $('settings-msg');
  const res = await msg('UPDATE_SETTINGS', { settings });
  btn.disabled = false;
  btn.textContent = '💾 Save AI Settings';

  if (res.ok) {
    msgEl.textContent = '✓ AI Settings saved and synced with web app!';
    msgEl.className = 'settings-msg success';
    msgEl.classList.remove('hidden');
    setTimeout(() => loadSettings(), 1500);
  } else {
    msgEl.textContent = `Failed: ${res.data?.message || res.error}`;
    msgEl.className = 'settings-msg error';
    msgEl.classList.remove('hidden');
  }
});

// ─── Theme Management (Light & Dark Mode) ───────────────────────────────────
let themeInitialized = false;

function applyTheme(theme) {
  const effectiveTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', effectiveTheme);
  const isDark = effectiveTheme === 'dark';
  document.querySelectorAll('.theme-toggle-btn').forEach((btn) => {
    btn.setAttribute('title', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode');
    btn.setAttribute('aria-label', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode');
  });
}

async function setupTheme() {
  const { opptrack_theme } = await chrome.storage.local.get('opptrack_theme');
  let currentTheme = opptrack_theme;
  if (!currentTheme) {
    currentTheme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  applyTheme(currentTheme);

  if (!themeInitialized) {
    themeInitialized = true;
    document.querySelectorAll('.theme-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const activeTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        const newTheme = activeTheme === 'dark' ? 'light' : 'dark';
        applyTheme(newTheme);
        await chrome.storage.local.set({ opptrack_theme: newTheme });
      });
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.opptrack_theme) {
        applyTheme(changes.opptrack_theme.newValue);
      }
    });
  }
}

async function tryAutoSyncWebSession(showFeedback = true) {
  const btn = $('sync-web-token-btn');
  if (btn && showFeedback) {
    btn.disabled = true;
    btn.textContent = '🔄 Inspecting open tabs…';
  }

  try {
    const tabs = await chrome.tabs.query({});
    const webTabs = tabs.filter(
      (t) =>
        t.url &&
        (t.url.includes('opp-track-clinical-placement.vercel.app') ||
          t.url.includes('localhost:') ||
          t.url.includes('127.0.0.1:'))
    );

    if (webTabs.length === 0) {
      if (showFeedback) {
        showError('No open OppTrack tab found. Please open OppTrack in a tab and log in.');
      }
      return false;
    }

    for (const tab of webTabs) {
      try {
        // Try content script message first
        const res = await chrome.tabs.sendMessage(tab.id, { type: 'GET_WEB_SESSION' }).catch(() => null);
        if (res?.token) {
          await msg('SYNC_TOKEN_FROM_WEB', res);
          if (res.theme) applyTheme(res.theme);
          if (showFeedback) hideError();
          return true;
        }

        // Direct script execution fallback
        const execRes = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => ({
            token: localStorage.getItem('opptrack_token'),
            user: localStorage.getItem('opptrack_user'),
            theme: localStorage.getItem('opptrack_theme'),
            origin: window.location.origin,
          }),
        }).catch(() => null);

        if (execRes && execRes[0]?.result?.token) {
          const item = execRes[0].result;
          let userObj = null;
          try { userObj = JSON.parse(item.user); } catch {}
          await msg('SYNC_TOKEN_FROM_WEB', {
            token: item.token,
            user: userObj,
            theme: item.theme,
            origin: item.origin,
          });
          if (item.theme) applyTheme(item.theme);
          if (showFeedback) hideError();
          return true;
        }
      } catch (err) {
        console.warn('Tab inspection error:', err);
      }
    }

    if (showFeedback) {
      showError('Found OppTrack tab, but no active login session was found. Please log in on the website.');
    }
    return false;
  } catch (err) {
    if (showFeedback) showError(`Auto-sync error: ${err.message}`);
    return false;
  } finally {
    if (btn && showFeedback) {
      btn.disabled = false;
      btn.textContent = '🔄 Sync Session from Web Tab';
    }
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
$('login-btn').addEventListener('click', async () => {
  const email = $('email').value.trim();
  const password = $('password').value;
  if (!email || !password) return showError('Please enter email and password.');

  $('login-btn').innerHTML = `
    <span>Signing in…</span>
  `;
  $('login-btn').disabled = true;

  const res = await msg('LOGIN', { email, password });
  if (res.ok) {
    hideError();
    await init();
  } else {
    showError(res.data?.message || 'Invalid credentials. Try again.');
    $('login-btn').innerHTML = `
      <span>Sign In to OppTrack</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <line x1="5" y1="12" x2="19" y2="12"></line>
        <polyline points="12 5 19 12 12 19"></polyline>
      </svg>
    `;
    $('login-btn').disabled = false;
  }
});

$('sync-web-token-btn')?.addEventListener('click', async () => {
  const ok = await tryAutoSyncWebSession(true);
  if (ok) {
    await init();
  }
});

$('toggle-manual-token')?.addEventListener('click', () => {
  $('manual-token-card')?.classList.toggle('hidden');
});

$('apply-manual-token-btn')?.addEventListener('click', async () => {
  const rawToken = $('manual-jwt-input').value.trim();
  if (!rawToken) {
    showError('Please paste a valid JWT token.');
    return;
  }
  const cleanToken = rawToken.replace(/^Bearer\s+/i, '');
  const applyRes = await msg('SET_MANUAL_TOKEN', { token: cleanToken });
  if (applyRes.ok) {
    hideError();
    $('manual-token-card')?.classList.add('hidden');
    $('manual-jwt-input').value = '';
    await init();
  } else {
    showError(applyRes.error || 'Failed to verify pasted token.');
  }
});

$('password').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('login-btn').click();
});

$('logout-btn').addEventListener('click', async () => {
  await msg('LOGOUT');
  hide('loading-view');
  show('login-view');
  hide('main-view');
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'AUTH_EXPIRED') {
    showError(msg.message || 'Session expired. Please log in or sync your token.');
    hide('loading-view');
    show('login-view');
    hide('main-view');
  }
});

// ─── Auto-apply toggle ───────────────────────────────────────────────────────
$('auto-apply-toggle').addEventListener('change', async (e) => {
  if (!currentTab) return;
  await msg('SET_OPT_IN', { tabId: currentTab.id, optIn: e.target.checked });
});

// ─── Autofill Trigger ─────────────────────────────────────────────────────────
$('autofill-btn').addEventListener('click', async () => {
  if (!currentTab) return;

  $('autofill-btn').innerHTML = `
    <div class="btn-icon-wrapper">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <path d="M21 12a9 9 0 1 1-6.219-8.56"></path>
      </svg>
    </div>
    <div class="btn-text-wrapper">
      <span class="btn-main-text">AI Vector Matching…</span>
      <span class="btn-sub-text">Analyzing form fields & Vault data</span>
    </div>
  `;
  $('autofill-btn').disabled = true;

  try {
    const result = await chrome.tabs.sendMessage(currentTab.id, { type: 'AUTOFILL_NOW' });

    if (result?.fieldsFilledCount !== undefined) {
      const total = result.totalQuestions || result.fieldsFilledCount;
      const scoreText = result.avgConfidence ? ` · ${result.avgConfidence}% avg match` : '';
      const skippedCount = result.skippedLabels?.length || 0;
      const skippedText = skippedCount > 0 ? ` (${skippedCount} need input)` : '';
      $('status-text').textContent = `Filled ${result.fieldsFilledCount}/${total} fields${scoreText}${skippedText}`;

      await msg('POST_FORM_HISTORY', {
        payload: {
          formUrl: currentTab.url,
          formTitle: currentTab.title || '',
          action: 'autofilled',
          matchedOpportunityId: matchedOpp?._id || null,
          fieldsFilledCount: result.fieldsFilledCount,
        },
      });

      loadRecentForms();
    }
  } catch (e) {
    $('status-text').textContent = 'AI Autofill error — reload page';
    $('status-dot').className = 'status-dot error';
  }

  $('autofill-btn').innerHTML = `
    <div class="btn-icon-wrapper">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    </div>
    <div class="btn-text-wrapper">
      <span class="btn-main-text">Autofill Complete!</span>
      <span class="btn-sub-text">Fields populated with Vault data</span>
    </div>
  `;
  setTimeout(() => {
    $('autofill-btn').innerHTML = `
      <div class="btn-icon-wrapper">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path>
        </svg>
      </div>
      <div class="btn-text-wrapper">
        <span class="btn-main-text">AI Vector Autofill</span>
        <span class="btn-sub-text">Fill matching fields with Vault data</span>
      </div>
    `;
    $('autofill-btn').disabled = false;
  }, 2500);
});

// ─── Restore Draft Trigger ────────────────────────────────────────────────────
if ($('restore-draft-btn')) {
  $('restore-draft-btn').addEventListener('click', async () => {
    if (!currentTab) return;
    $('restore-draft-btn').disabled = true;
    try {
      const res = await chrome.tabs.sendMessage(currentTab.id, { type: 'RESTORE_DRAFT' });
      if (res?.fieldsFilledCount !== undefined) {
        $('status-text').textContent = `Restored ${res.fieldsFilledCount} field(s) from draft cache`;
      }
    } catch {
      $('status-text').textContent = 'Could not restore draft — reload page';
    } finally {
      $('restore-draft-btn').disabled = false;
    }
  });
}

// ─── Save Filled Answers to OpportunityDetail ─────────────────────────────────
let pendingCapturedForm = null;

if ($('save-to-opp-btn')) {
  $('save-to-opp-btn').addEventListener('click', async () => {
    if (!currentTab) return;
    const btn = $('save-to-opp-btn');
    btn.disabled = true;
    try {
      const captured = await chrome.tabs.sendMessage(currentTab.id, { type: 'GET_FILLED_FORM_DATA' });
      if (!captured?.answers?.length) {
        $('status-text').textContent = 'No filled answers found on this form yet.';
        btn.disabled = false;
        return;
      }

      if (matchedOpp?._id) {
        const res = await msg('SAVE_FORM_TO_OPPORTUNITY', {
          opportunityId: matchedOpp._id,
          formUrl: captured.formUrl,
          formTitle: captured.formTitle,
          answers: captured.answers,
        });
        if (res.ok) {
          $('status-text').textContent = `Saved ${captured.answers.length} filled answer(s) to ${matchedOpp.company}!`;
          if ($('open-opp-detail-btn')) $('open-opp-detail-btn').classList.remove('hidden');
        } else {
          $('status-text').textContent = res.data?.message || 'Failed to save answers';
        }
        btn.disabled = false;
      } else {
        // Not fetched from Gmail — ask user for company & job details
        pendingCapturedForm = captured;
        const rawTitle = (captured.formTitle || '').replace(/\s*-\s*Google Forms\s*$/i, '').trim();
        if ($('new-opp-company')) $('new-opp-company').value = rawTitle.split(/[-|–:]/)[0]?.trim() || '';
        if ($('new-opp-role')) $('new-opp-role').value = rawTitle;
        if ($('new-opp-details-card')) $('new-opp-details-card').classList.remove('hidden');
        $('status-text').textContent = `Captured ${captured.answers.length} answers — enter company details below.`;
        btn.disabled = false;
      }
    } catch {
      $('status-text').textContent = 'Could not read form — reload the Google Form tab';
      btn.disabled = false;
    }
  });
}

if ($('cancel-save-opp-btn')) {
  $('cancel-save-opp-btn').addEventListener('click', () => {
    pendingCapturedForm = null;
    if ($('new-opp-details-card')) $('new-opp-details-card').classList.add('hidden');
  });
}

if ($('confirm-save-opp-btn')) {
  $('confirm-save-opp-btn').addEventListener('click', async () => {
    const company = $('new-opp-company')?.value.trim();
    const role = $('new-opp-role')?.value.trim();
    const ctc = $('new-opp-ctc')?.value.trim();
    const location = $('new-opp-location')?.value.trim();
    if (!company || !role) {
      $('status-text').textContent = 'Please enter both Company Name and Job Role.';
      return;
    }

    const confirmBtn = $('confirm-save-opp-btn');
    confirmBtn.disabled = true;
    const res = await msg('CREATE_OPPORTUNITY_FROM_FORM', {
      company,
      role,
      ctc,
      location,
      formUrl: pendingCapturedForm?.formUrl || currentTab?.url,
      formSubmissions: pendingCapturedForm
        ? [{
            formUrl: pendingCapturedForm.formUrl,
            formTitle: pendingCapturedForm.formTitle,
            answers: pendingCapturedForm.answers,
          }]
        : [],
    });
    confirmBtn.disabled = false;

    if (res.ok && res.data) {
      matchedOpp = res.data;
      $('opp-title').textContent = `${matchedOpp.company} — ${matchedOpp.role}`;
      $('opp-banner').classList.remove('hidden');
      if ($('open-opp-detail-btn')) $('open-opp-detail-btn').classList.remove('hidden');
      if ($('track-unlinked-btn')) $('track-unlinked-btn').classList.add('hidden');
      if ($('new-opp-details-card')) $('new-opp-details-card').classList.add('hidden');
      $('status-text').textContent = `Created ${matchedOpp.company} & saved ${pendingCapturedForm?.answers?.length || 0} answers!`;
      pendingCapturedForm = null;
    } else {
      $('status-text').textContent = res.data?.message || 'Failed to create opportunity';
    }
  });
}

if ($('open-opp-detail-btn')) {
  $('open-opp-detail-btn').addEventListener('click', () => {
    if (matchedOpp?._id) {
      chrome.tabs.create({ url: `https://opp-track-clinical-placement.vercel.app/opportunities/${matchedOpp._id}` });
    }
  });
}

// ─── Track Unlinked Form Trigger ──────────────────────────────────────────────
if ($('track-unlinked-btn')) {
  $('track-unlinked-btn').addEventListener('click', async () => {
    if (!currentTab) return;
    const btn = $('track-unlinked-btn');
    btn.disabled = true;
    const rawTitle = (currentTab.title || 'Campus Drive Form').replace(/\s*-\s*Google Forms\s*$/i, '').trim();
    const res = await msg('CREATE_OPPORTUNITY_FROM_FORM', {
      company: rawTitle.split(/[-|–:]/)[0]?.trim() || rawTitle,
      role: rawTitle,
      formUrl: currentTab.url,
    });
    if (res.ok && res.data) {
      matchedOpp = res.data;
      $('opp-title').textContent = `${matchedOpp.company} — ${matchedOpp.role}`;
      $('opp-banner').classList.remove('hidden');
      btn.classList.add('hidden');
      $('status-text').textContent = 'Tracked in OppTrack as Applied!';
    } else {
      btn.disabled = false;
      $('status-text').textContent = res.data?.message || 'Failed to track form';
    }
  });
}

// ─── Analyze & Save New Data Trigger ──────────────────────────────────────────
$('analyze-btn').addEventListener('click', async () => {
  if (!currentTab) return;

  try {
    await chrome.tabs.sendMessage(currentTab.id, { type: 'ANALYZE_NEW_DATA_NOW' });
    window.close();
  } catch (e) {
    alert('Analysis trigger failed. Try reloading the Google Form page.');
  }
});

// ─── Recent Forms ─────────────────────────────────────────────────────────────
async function loadRecentForms() {
  const list = $('recent-forms-list');
  if (!list) return;

  const res = await msg('GET_FORM_HISTORY');
  if (!res.ok || !res.data?.entries?.length) {
    list.innerHTML = '<div class="recent-empty">No recent form activity</div>';
    return;
  }

  list.innerHTML = res.data.entries
    .slice(0, 5)
    .map((entry) => {
      const title = entry.formTitle || shortenUrl(entry.formUrl);
      const opp = entry.matchedOpportunityId;
      const oppLabel = opp ? `${opp.company} — ${opp.role}` : 'No matched opportunity';
      const time = relativeTime(entry.createdAt);
      const actionClass = entry.action;

      return `
        <div class="recent-item">
          <div class="recent-action-dot ${actionClass}"></div>
          <div class="recent-info">
            <div class="recent-title" title="${escHtml(entry.formUrl)}">${escHtml(title)}</div>
            <div class="recent-meta">${escHtml(oppLabel)} · ${time}</div>
          </div>
          ${entry.fieldsFilledCount ? `<span class="recent-count">${entry.fieldsFilledCount}↑</span>` : ''}
        </div>
      `;
    })
    .join('');
}

function msg(type, extra = {}) {
  return chrome.runtime.sendMessage({ type, ...extra });
}

function show(id) { $(id).classList.remove('hidden'); }
function hide(id) { $(id).classList.add('hidden'); }
function showError(text) {
  const el = $('login-error');
  el.textContent = text;
  el.classList.remove('hidden');
}
function hideError() { $('login-error').classList.add('hidden'); }

function shortenUrl(url) {
  try {
    const u = new URL(url);
    return u.pathname.split('/')[3]?.slice(0, 30) || u.hostname;
  } catch {
    return url.slice(0, 40);
  }
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function relativeTime(isoStr) {
  const diff = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const WEBSITE_URL = 'https://opp-track-clinical-placement.vercel.app';

// ─── Register / Open Website Buttons ──────────────────────────────────────────
const regBtn = document.getElementById('open-register-btn');
if (regBtn) {
  regBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: `${WEBSITE_URL}/register` });
  });
}

const openWebsiteBtn = document.getElementById('open-website-btn');
if (openWebsiteBtn) {
  openWebsiteBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: WEBSITE_URL });
  });
}

init();
