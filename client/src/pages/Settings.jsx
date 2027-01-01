import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { settingsAPI, googleAPI, gmailAPI, calendarAPI } from '../api';
import {
  Eye, EyeOff, Download, Check, ChevronDown,
  RefreshCw, Plus, Trash2, Upload, FileSpreadsheet,
  CheckCheck, Mail
} from 'lucide-react';
import toast from 'react-hot-toast';
import MissingKeyModal from '../components/MissingKeyModal';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendDesktopNotification
} from '../utils/notifications';

const DEFAULT_SETTINGS = {
  reminderLeadHours: 24,
  notificationChannel: 'browser',
  notifyTests: true,
  notifyDeadlines: true,
  notifyDrives: true,
  notifyInterviews: true,
  llmProvider: 'groq',
  llmApiKey: '',
  llmModel: 'openai/gpt-oss-120b',
  llmBaseUrl: '',
  smtpHost: 'smtp.gmail.com',
  smtpPort: 587,
  smtpUser: '',
  smtpPass: '',
};

const PRESET_PROVIDERS = [
  { value: 'gemini', label: 'Google Gemini' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic Claude' },
  { value: 'deepseek', label: 'DeepSeek AI' },
  { value: 'openrouter', label: 'OpenRouter.ai (Multi-Model API)' },
  { value: 'together', label: 'Together AI' },
  { value: 'mistral', label: 'Mistral AI' },
  { value: 'groq', label: 'Groq Cloud (Recommended)' },
  { value: 'ollama', label: 'Ollama / Local LLM (Self-hosted)' },
  { value: 'other', label: 'Custom Provider / OpenAI-Compatible Endpoint...' },
];

const PRESET_MODELS = {
  gemini: [
    { value: 'gemini-3.8-flash', label: 'gemini-3.8-flash (Recommended)' },
    { value: 'gemini-3.7-flash', label: 'gemini-3.7-flash' },
    { value: 'gemini-3.6-flash', label: 'gemini-3.6-flash' },
    { value: 'gemini-3.5-flash', label: 'gemini-3.5-flash' },
    { value: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite' },
    { value: 'other', label: 'Custom Model Name...' },
  ],
  openai: [
    { value: 'gpt-5.6-sol', label: 'gpt-5.6-sol (Recommended)' },
    { value: 'gpt-5.6-terra', label: 'gpt-5.6-terra' },
    { value: 'gpt-5.6-luna', label: 'gpt-5.6-luna' },
    { value: 'gpt-5.6-cyber', label: 'gpt-5.6-cyber' },
    { value: 'gpt-5.3-codex', label: 'gpt-5.3-codex' },
    { value: 'other', label: 'Custom Model Name...' },
  ],
  anthropic: [
    { value: 'claude-fable-5', label: 'claude-fable-5 (Recommended)' },
    { value: 'claude-opus-5', label: 'claude-opus-5' },
    { value: 'claude-sonnet-5', label: 'claude-sonnet-5' },
    { value: 'claude-opus-4-8', label: 'claude-opus-4-8' },
    { value: 'claude-sonnet-4-6', label: 'claude-sonnet-4-6' },
    { value: 'other', label: 'Custom Model Name...' },
  ],
  deepseek: [
    { value: 'deepseek-chat', label: 'deepseek-chat (Recommended)' },
    { value: 'deepseek-reasoner', label: 'deepseek-reasoner' },
    { value: 'deepseek-v3', label: 'deepseek-v3' },
    { value: 'deepseek-r1', label: 'deepseek-r1' },
    { value: 'deepseek-coder', label: 'deepseek-coder' },
    { value: 'other', label: 'Custom Model Name...' },
  ],
  openrouter: [
    { value: 'openai/gpt-5', label: 'openai/gpt-5' },
    { value: 'anthropic/claude-sonnet', label: 'anthropic/claude-sonnet' },
    { value: 'google/gemini', label: 'google/gemini' },
    { value: 'deepseek/deepseek-chat', label: 'deepseek/deepseek-chat' },
    { value: 'mistralai/mistral-large', label: 'mistralai/mistral-large' },
    { value: 'other', label: 'Custom Model Name...' },
  ],
  together: [
    { value: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', label: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
    { value: 'Qwen/Qwen3-235B-A22B-Instruct', label: 'Qwen/Qwen3-235B-A22B-Instruct' },
    { value: 'deepseek-ai/DeepSeek-V3', label: 'deepseek-ai/DeepSeek-V3' },
    { value: 'deepseek-ai/DeepSeek-R1', label: 'deepseek-ai/DeepSeek-R1' },
    { value: 'mistralai/Mistral-7B-Instruct-v0.3', label: 'mistralai/Mistral-7B-Instruct-v0.3' },
    { value: 'other', label: 'Custom Model Name...' },
  ],
  mistral: [
    { value: 'mistral-medium-latest', label: 'mistral-medium-latest' },
    { value: 'mistral-large-latest', label: 'mistral-large-latest' },
    { value: 'mistral-small-latest', label: 'mistral-small-latest' },
    { value: 'mistral-large-3', label: 'mistral-large-3' },
    { value: 'mistral-small-4', label: 'mistral-small-4' },
    { value: 'other', label: 'Custom Model Name...' },
  ],
  groq: [
    { value: 'openai/gpt-oss-120b', label: 'openai/gpt-oss-120b (Recommended)' },
    { value: 'openai/gpt-oss-20b', label: 'openai/gpt-oss-20b (Fast)' },
    { value: 'llama-3.3-70b-specdec', label: 'llama-3.3-70b-specdec' },
    { value: 'llama-3.1-70b-versatile', label: 'llama-3.1-70b-versatile' },
    { value: 'other', label: 'Custom Model Name...' },
  ],
  ollama: [
    { value: 'llama3.3', label: 'llama3.3 (Local)' },
    { value: 'mistral', label: 'mistral (Local)' },
    { value: 'qwen2.5', label: 'qwen2.5 (Local)' },
    { value: 'deepseek-r1', label: 'deepseek-r1 (Local)' },
    { value: 'other', label: 'Custom Model Name...' },
  ],
  other: [
    { value: 'other', label: 'Enter Custom Model Name...' },
  ],
};

function TextInput({ id, type = 'text', placeholder, value, onChange, prefix, suffix, describedBy }) {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      background: 'var(--input-bg)',
      border: `1px solid ${focused ? 'var(--primary-brand)' : 'var(--input-border)'}`,
      boxShadow: focused ? '0 0 0 3px var(--primary-brand-glow)' : 'none',
      borderRadius: 'var(--radius-sm)',
      overflow: 'hidden',
      transition: 'border-color var(--motion-fast) var(--ease-standard), box-shadow var(--motion-fast) var(--ease-standard)',
    }}>
      {prefix && (
        <span style={{ paddingLeft: 12, color: focused ? 'var(--primary-brand)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
          {prefix}
        </span>
      )}
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        aria-describedby={describedBy}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          flex: 1,
          minWidth: 0,
          background: 'transparent',
          border: 'none',
          outline: 'none',
          color: 'var(--input-text)',
          fontSize: 13.5,
          padding: '9px 12px',
          fontFamily: type === 'password' ? 'ui-monospace, monospace' : 'inherit',
        }}
      />
      {suffix}
    </div>
  );
}

function SelectInput({ id, value, onChange, options, describedBy }) {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      background: 'var(--input-bg)',
      border: `1px solid ${focused ? 'var(--primary-brand)' : 'var(--input-border)'}`,
      boxShadow: focused ? '0 0 0 3px var(--primary-brand-glow)' : 'none',
      borderRadius: 'var(--radius-sm)',
      overflow: 'hidden',
      position: 'relative',
      transition: 'border-color var(--motion-fast) var(--ease-standard), box-shadow var(--motion-fast) var(--ease-standard)',
    }}>
      <select
        id={id}
        value={value}
        onChange={onChange}
        aria-describedby={describedBy}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          flex: 1,
          minWidth: 0,
          background: 'transparent',
          border: 'none',
          outline: 'none',
          color: 'var(--input-text)',
          fontSize: 13.5,
          padding: '9px 34px 9px 12px',
          appearance: 'none',
          cursor: 'pointer',
        }}
      >
        {options.map(o => (
          <option key={o.value} value={o.value} style={{ background: 'var(--surface)', color: 'var(--text-primary)' }}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={15} aria-hidden="true" style={{ position: 'absolute', right: 11, color: 'var(--text-muted)', pointerEvents: 'none' }} />
    </div>
  );
}

function FieldLabel({ children, htmlFor }) {
  return (
    <label htmlFor={htmlFor} style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
      {children}
    </label>
  );
}

function ToggleSwitch({ id, checked, onChange, label, description, disabled = false }) {
  return (
    <div className="settings-row">
      <div style={{ minWidth: 0 }}>
        <label htmlFor={id} style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', cursor: disabled ? 'not-allowed' : 'pointer' }}>
          {label}
        </label>
        {description && (
          <p style={{ margin: '2px 0 0 0', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            {description}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="toggle-switch"
      >
        <span className="toggle-switch-thumb" />
      </button>
    </div>
  );
}

export default function Settings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [initialSettings, setInitialSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [isCustomProvider, setIsCustomProvider] = useState(false);
  const [isCustomModel, setIsCustomModel] = useState(false);
  const [keyModal, setKeyModal] = useState({ isOpen: false, keyType: 'AI', message: '' });

  // Google OAuth & Sync State
  const [googleStatus, setGoogleStatus] = useState({
    isConnected: false,
    tokenExpired: false,
    connectedAt: null,
    googleEmail: null,
    gmailSyncEnabled: false,
    calendarSyncEnabled: false,
    lastGmailSyncAt: null,
  });
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [trustedSenders, setTrustedSenders] = useState([]);
  const [loadingSenders, setLoadingSenders] = useState(false);
  const [newSender, setNewSender] = useState({ email: '', name: '' });
  const [addingSender, setAddingSender] = useState(false);
  const [syncingGmail, setSyncingGmail] = useState(false);
  const [syncingCalendar, setSyncingCalendar] = useState(false);

  // Notification & Reminders State
  const [browserPermission, setBrowserPermission] = useState(getNotificationPermission());
  const [upcomingReminders, setUpcomingReminders] = useState([]);

  // Data & Backup State
  const [exportingCsv, setExportingCsv] = useState(false);
  const [backupFile, setBackupFile] = useState(null);
  const [backupData, setBackupData] = useState(null);
  const [backupMode, setBackupMode] = useState('merge');
  const [importingBackup, setImportingBackup] = useState(false);

  const fetchGoogleStatus = async () => {
    try {
      const { data } = await googleAPI.getStatus();
      setGoogleStatus(data);
    } catch (err) {
      console.warn('Could not fetch Google status', err);
    }
  };

  const fetchSenders = async () => {
    try {
      setLoadingSenders(true);
      const { data } = await gmailAPI.getSenders();
      setTrustedSenders(data);
    } catch (err) {
      console.warn('Could not fetch trusted senders', err);
    } finally {
      setLoadingSenders(false);
    }
  };

  const fetchUpcomingReminders = async () => {
    try {
      const { data } = await settingsAPI.getUpcomingReminders();
      setUpcomingReminders(data?.reminders || []);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    settingsAPI.get()
      .then(({ data }) => {
        const loaded = { ...DEFAULT_SETTINGS, ...data };
        setSettings(loaded);
        setInitialSettings(loaded);
        const isKnownProvider = PRESET_PROVIDERS.some(p => p.value === loaded.llmProvider && p.value !== 'other');
        const customProv = !isKnownProvider || loaded.llmProvider === 'other';
        setIsCustomProvider(customProv);
        const providerPresets = PRESET_MODELS[customProv ? 'other' : loaded.llmProvider] || [];
        const isKnownModel = providerPresets.some(m => m.value === loaded.llmModel && m.value !== 'other');
        setIsCustomModel(!isKnownModel || loaded.llmModel === 'other');
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    fetchGoogleStatus();
    fetchSenders();
    fetchUpcomingReminders();

    const params = new URLSearchParams(window.location.search);
    if (params.get('google') === 'connected') {
      toast.success('Google Account connected.');
      window.history.replaceState({}, document.title, window.location.pathname);
      fetchGoogleStatus();
    } else if (params.get('google') === 'error') {
      toast.error(`Google connection failed: ${params.get('message') || 'Authentication cancelled'}`);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const isDirty = JSON.stringify(settings) !== JSON.stringify(initialSettings);

  const handleSave = async () => {
    setSaving(true);
    try {
      await settingsAPI.update(settings);
      setInitialSettings(settings);
      toast.success('Settings saved.');
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleTestAi = async () => {
    const isLocalProvider = settings.llmProvider === 'ollama' || settings.llmBaseUrl?.includes('localhost') || settings.llmBaseUrl?.includes('127.0.0.1');
    if (!settings.llmApiKey && !isLocalProvider) {
      return setKeyModal({
        isOpen: true,
        keyType: 'AI',
        message: 'No API Key found in your account settings. Please enter your LLM API Key before testing.',
      });
    }
    setTestingAi(true);
    const id = toast.loading(`Testing ${settings.llmProvider || 'AI'} connection (${settings.llmModel || 'default'})...`);
    try {
      const { data } = await settingsAPI.testAiKey({
        ...settings,
        llmApiKey: settings.llmApiKey || (isLocalProvider ? 'ollama' : '')
      });
      toast.success(data.message || 'AI connected.', { id });
    } catch (err) {
      if (err.response?.data?.isKeyMissing) {
        toast.dismiss(id);
        setKeyModal({
          isOpen: true,
          keyType: 'AI',
          message: err.response.data.message || 'AI API Key is missing.',
        });
      } else {
        toast.error(err.response?.data?.message || 'AI test failed.', { id });
      }
    } finally {
      setTestingAi(false);
    }
  };

  const handleEnableDesktopNotifications = async () => {
    const perm = await requestNotificationPermission();
    setBrowserPermission(perm);
    if (perm === 'granted') {
      sendDesktopNotification({
        title: 'Desktop Notifications Enabled',
        body: 'You will now receive alerts for upcoming assessment tests, campus drives, and deadlines.',
      });
      toast.success('Desktop notifications enabled.');
    } else if (perm === 'denied') {
      toast.error('Notifications were blocked by your browser. Allow notifications in browser site settings.');
    }
  };

  const handleExport = async () => {
    try {
      const res = await settingsAPI.export();
      const blob = res.data instanceof Blob ? res.data : new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `opptrack-backup-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success('JSON backup downloaded.');
    } catch {
      toast.error('Export failed');
    }
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    const toastId = toast.loading('Exporting opportunities CSV...');
    try {
      const res = await settingsAPI.exportCsv();
      const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `opptrack-opportunities-${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success('Opportunities CSV downloaded.', { id: toastId });
    } catch (err) {
      toast.error(err.response?.data?.message || 'CSV export failed', { id: toastId });
    } finally {
      setExportingCsv(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.json')) {
      return toast.error('Please upload a valid JSON backup file (.json)');
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!parsed || typeof parsed !== 'object') {
          return toast.error('Invalid backup structure in JSON file.');
        }
        setBackupFile(file);
        setBackupData(parsed);
        const count = parsed.opportunities?.length || parsed.jobs?.length || 0;
        toast.success(`Backup file loaded (${count} opportunities).`);
      } catch (err) {
        toast.error('Could not parse JSON file: ' + err.message);
      }
    };
    reader.readAsText(file);
  };

  const handleRestoreBackup = async () => {
    if (!backupData) return toast.error('Please select a backup JSON file first.');
    if (backupMode === 'replace') {
      const confirmed = window.confirm('Replace mode will overwrite all current opportunities with this backup file. Continue?');
      if (!confirmed) return;
    }
    setImportingBackup(true);
    const toastId = toast.loading('Restoring opportunities and profile from backup...');
    try {
      const { data } = await settingsAPI.importBackup({
        backupData,
        mode: backupMode,
      });
      toast.success(data.message || 'Backup restored.', { id: toastId });
      setBackupFile(null);
      setBackupData(null);
      fetchUpcomingReminders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Restore failed', { id: toastId });
    } finally {
      setImportingBackup(false);
    }
  };

  const handleConnectGoogle = async () => {
    setConnectingGoogle(true);
    const toastId = toast.loading('Opening Google Consent screen...');
    try {
      const { data } = await googleAPI.getAuthUrl();
      if (data.url) {
        toast.dismiss(toastId);
        window.location.href = data.url;
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to initiate Google OAuth. Check server .env settings.', { id: toastId });
    } finally {
      setConnectingGoogle(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    if (!window.confirm('Disconnect Google Account? Gmail auto-fetch and Google Calendar sync will be disabled.')) return;
    try {
      await googleAPI.disconnect();
      toast.success('Google Account disconnected.');
      fetchGoogleStatus();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Disconnect failed');
    }
  };

  const handleToggleGmailSync = async () => {
    try {
      const nextVal = !googleStatus.gmailSyncEnabled;
      const { data } = await googleAPI.updateSettings({ gmailSyncEnabled: nextVal });
      setGoogleStatus(prev => ({ ...prev, gmailSyncEnabled: data.gmailSyncEnabled }));
      toast.success(nextVal ? 'Gmail auto-fetch enabled.' : 'Gmail auto-fetch disabled.');
    } catch {
      toast.error('Failed to update Gmail sync setting.');
    }
  };

  const handleToggleCalendarSync = async () => {
    try {
      const nextVal = !googleStatus.calendarSyncEnabled;
      const { data } = await googleAPI.updateSettings({ calendarSyncEnabled: nextVal });
      setGoogleStatus(prev => ({ ...prev, calendarSyncEnabled: data.calendarSyncEnabled }));
      toast.success(nextVal ? 'Google Calendar sync enabled.' : 'Google Calendar sync disabled.');
    } catch {
      toast.error('Failed to update Calendar sync setting.');
    }
  };

  const handleAddSender = async (e) => {
    if (e) e.preventDefault();
    if (!newSender.email.trim()) return toast.error('Enter an email address');
    setAddingSender(true);
    try {
      const { data } = await gmailAPI.addSender(newSender);
      setTrustedSenders(prev => [data, ...prev]);
      setNewSender({ email: '', name: '' });
      toast.success(`Added ${data.email} to trusted senders.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add sender');
    } finally {
      setAddingSender(false);
    }
  };

  const handleAddPresetTpo = async () => {
    setAddingSender(true);
    try {
      const { data } = await gmailAPI.addSender({
        email: 'srawandale@gmail.com',
        name: 'PCCOE Placement Cell (TPO)',
      });
      setTrustedSenders(prev => [data, ...prev]);
      toast.success('Added PCCOE TPO to trusted senders.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add preset sender');
    } finally {
      setAddingSender(false);
    }
  };

  const handleDeleteSender = async (id, email) => {
    try {
      await gmailAPI.deleteSender(id);
      setTrustedSenders(prev => prev.filter(s => s._id !== id));
      toast.success(`Removed ${email}`);
    } catch {
      toast.error('Failed to remove sender');
    }
  };

  const handleSyncGmailNow = async () => {
    setSyncingGmail(true);
    const toastId = toast.loading('Checking trusted sender emails via Gmail API...');
    try {
      const { data } = await gmailAPI.sync();
      toast.success(data.message || `Sync completed. Found ${data.newCount || 0} new opportunities.`, { id: toastId });
      fetchGoogleStatus();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gmail sync failed', { id: toastId });
    } finally {
      setSyncingGmail(false);
    }
  };

  const handleSyncCalendarNow = async () => {
    setSyncingCalendar(true);
    const toastId = toast.loading('Syncing deadlines and test dates to Google Calendar...');
    try {
      const { data } = await calendarAPI.syncAll();
      toast.success(`Synced ${data.syncedCount || 0} milestones to Google Calendar.`, { id: toastId });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Calendar sync failed', { id: toastId });
    } finally {
      setSyncingCalendar(false);
    }
  };

  const activeProviderKey = isCustomProvider ? 'other' : settings.llmProvider;
  const currentModels = PRESET_MODELS[activeProviderKey] || PRESET_MODELS.other || [
    { value: 'other', label: 'Enter Custom Model Name...' },
  ];

  if (loading) return <div className="loading-center"><div className="spinner" /></div>;

  return (
    <div className="settings-shell">
      {/* ── PAGE HEADER ── */}
      <header style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
          Settings
        </h1>
        <p style={{ margin: '3px 0 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
          Manage your Google integrations, AI extraction, notifications, and data preferences.
        </p>
      </header>

      {/* ── TWO-COLUMN SETTINGS GRID (Matches Reference Layout) ── */}
      <div className="settings-grid">
        {/* ════════════ LEFT COLUMN ════════════ */}
        <div className="settings-column">
          {/* ── GOOGLE CLOUD & OAUTH ── */}
          <section className="settings-card" aria-labelledby="heading-google">
            <div className="settings-card-header">
              <div>
                <h2 id="heading-google" className="settings-card-title">Google Cloud &amp; OAuth</h2>
                <p className="settings-card-desc">
                  Connect Gmail read-only access and Google Calendar milestone sync.
                </p>
              </div>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: googleStatus.isConnected ? 'var(--success)' : googleStatus.tokenExpired ? 'var(--warning)' : 'var(--text-secondary)',
                }}
              >
                {googleStatus.isConnected ? 'Connected' : googleStatus.tokenExpired ? 'Session Expired' : 'Not Connected'}
              </span>
            </div>

            <div className="settings-row" style={{ flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {googleStatus.isConnected
                    ? googleStatus.googleEmail || 'Google Account Connected'
                    : googleStatus.tokenExpired
                      ? `Session Expired (${googleStatus.googleEmail || 'Google Account'})`
                      : 'Google Account'}
                </div>
                <p style={{ margin: '2px 0 0 0', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {googleStatus.isConnected
                    ? `Connected on ${new Date(googleStatus.connectedAt).toLocaleDateString('en-IN')}.`
                    : googleStatus.tokenExpired
                      ? 'Authorization expired or was revoked. Reconnect to restore sync.'
                      : 'Authorize via OAuth 2.0 to enable placement email polling.'}
                </p>
              </div>

              {googleStatus.isConnected ? (
                <button type="button" onClick={handleDisconnectGoogle} className="btn btn-danger btn-sm">
                  Disconnect
                </button>
              ) : (
                <button type="button" onClick={handleConnectGoogle} disabled={connectingGoogle} className="btn btn-primary btn-sm">
                  {googleStatus.tokenExpired && <RefreshCw size={13} className={connectingGoogle ? 'spin' : ''} aria-hidden="true" />}
                  {connectingGoogle ? 'Connecting...' : googleStatus.tokenExpired ? 'Reconnect Google' : 'Connect Google'}
                </button>
              )}
            </div>

            {googleStatus.isConnected && (
              <>
                <div className="settings-row" style={{ flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                    <label htmlFor="switch-gmail-sync" style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}>
                      Automatic Gmail Polling
                    </label>
                    <p style={{ margin: '2px 0 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                      Periodically fetches emails from your trusted senders.
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <button type="button" onClick={handleSyncGmailNow} disabled={syncingGmail} className="btn btn-secondary btn-sm">
                      <RefreshCw size={12} className={syncingGmail ? 'spin' : ''} aria-hidden="true" />
                      {syncingGmail ? 'Checking...' : 'Check Inbox'}
                    </button>
                    <button
                      id="switch-gmail-sync"
                      type="button"
                      role="switch"
                      aria-checked={Boolean(googleStatus.gmailSyncEnabled)}
                      onClick={handleToggleGmailSync}
                      className="toggle-switch"
                    >
                      <span className="toggle-switch-thumb" />
                    </button>
                  </div>
                </div>

                <div className="settings-row" style={{ flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                    <label htmlFor="switch-calendar-sync" style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}>
                      Google Calendar Sync
                    </label>
                    <p style={{ margin: '2px 0 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                      Mirrors deadlines, OA tests, drives, and interviews.
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <button type="button" onClick={handleSyncCalendarNow} disabled={syncingCalendar} className="btn btn-secondary btn-sm">
                      <RefreshCw size={12} className={syncingCalendar ? 'spin' : ''} aria-hidden="true" />
                      {syncingCalendar ? 'Syncing...' : 'Sync Now'}
                    </button>
                    <button
                      id="switch-calendar-sync"
                      type="button"
                      role="switch"
                      aria-checked={Boolean(googleStatus.calendarSyncEnabled)}
                      onClick={handleToggleCalendarSync}
                      className="toggle-switch"
                    >
                      <span className="toggle-switch-thumb" />
                    </button>
                  </div>
                </div>
              </>
            )}

            <div className="settings-row">
              <div style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                  OAuth Testing Access
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Request Gmail authorization if your account is not on the test user list.
                </span>
              </div>
              <Link to="/google-tester" className="btn btn-secondary btn-sm">
                Manage Access
              </Link>
            </div>
          </section>

          {/* ── AI EXTRACTION ENGINE ── */}
          <section className="settings-card" aria-labelledby="heading-ai">
            <div className="settings-card-header">
              <div>
                <h2 id="heading-ai" className="settings-card-title">AI Extraction Engine</h2>
                <p className="settings-card-desc">
                  Powers email parsing, autofill extraction, and shortlist tracking.
                </p>
              </div>
              <button type="button" onClick={handleTestAi} disabled={testingAi} className="btn btn-secondary btn-sm">
                {testingAi ? 'Testing...' : 'Test Connection'}
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              <div>
                <FieldLabel htmlFor="llmProvider">AI Provider</FieldLabel>
                <SelectInput
                  id="llmProvider"
                  value={isCustomProvider ? 'other' : settings.llmProvider}
                  onChange={e => {
                    if (e.target.value === 'other') {
                      setIsCustomProvider(true);
                      setSettings(s => ({ ...s, llmProvider: '' }));
                    } else {
                      setIsCustomProvider(false);
                      const newP = e.target.value;
                      const defModel = PRESET_MODELS[newP]?.[0]?.value || '';
                      setSettings(s => ({
                        ...s,
                        llmProvider: newP,
                        llmModel: defModel,
                        llmBaseUrl: newP === 'ollama' ? 'http://localhost:11434/v1' : s.llmBaseUrl
                      }));
                    }
                  }}
                  options={PRESET_PROVIDERS}
                />
              </div>

              <div>
                <FieldLabel htmlFor="llmModel">Model</FieldLabel>
                <SelectInput
                  id="llmModel"
                  value={isCustomModel ? 'other' : settings.llmModel}
                  onChange={e => {
                    if (e.target.value === 'other') {
                      setIsCustomModel(true);
                      setSettings(s => ({ ...s, llmModel: '' }));
                    } else {
                      setIsCustomModel(false);
                      setSettings(s => ({ ...s, llmModel: e.target.value }));
                    }
                  }}
                  options={currentModels}
                />
              </div>
            </div>

            {isCustomProvider && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginTop: 12 }}>
                <div>
                  <FieldLabel htmlFor="customProviderInput">Custom Provider</FieldLabel>
                  <TextInput
                    id="customProviderInput"
                    placeholder="e.g. vllm, lmstudio"
                    value={settings.llmProvider}
                    onChange={e => setSettings(s => ({ ...s, llmProvider: e.target.value }))}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="llmBaseUrl">API Base URL</FieldLabel>
                  <TextInput
                    id="llmBaseUrl"
                    placeholder="e.g. http://localhost:11434/v1"
                    value={settings.llmBaseUrl || ''}
                    onChange={e => setSettings(s => ({ ...s, llmBaseUrl: e.target.value }))}
                  />
                </div>
              </div>
            )}

            {isCustomModel && (
              <div style={{ marginTop: 12 }}>
                <FieldLabel htmlFor="customModelInput">Custom Model Name</FieldLabel>
                <TextInput
                  id="customModelInput"
                  placeholder="e.g. gpt-4.5-preview, llama-3.3:70b"
                  value={settings.llmModel}
                  onChange={e => setSettings(s => ({ ...s, llmModel: e.target.value }))}
                />
              </div>
            )}

            <div style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <FieldLabel htmlFor="llmApiKey">LLM API Key</FieldLabel>
                {(settings.llmProvider === 'ollama' || settings.llmBaseUrl?.includes('localhost')) && (
                  <span style={{ fontSize: 12, color: 'var(--success)', fontWeight: 600 }}>
                    Optional for local endpoint
                  </span>
                )}
              </div>
              <TextInput
                id="llmApiKey"
                type={showKey ? 'text' : 'password'}
                placeholder={
                  settings.llmProvider === 'ollama' || settings.llmBaseUrl?.includes('localhost')
                    ? 'Optional for local Ollama / LM Studio'
                    : 'Enter your API key (e.g. gsk_... or AIzaSy... or sk-...)'
                }
                value={settings.llmApiKey}
                onChange={e => setSettings(s => ({ ...s, llmApiKey: e.target.value }))}
                suffix={
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="btn btn-ghost btn-sm"
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  >
                    {showKey ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                  </button>
                }
              />
            </div>
          </section>
        </div>

        {/* ════════════ RIGHT COLUMN ════════════ */}
        <div className="settings-column">
          {/* ── NOTIFICATION SETTINGS ── */}
          <section className="settings-card" aria-labelledby="heading-notifications">
            <div className="settings-card-header">
              <div>
                <h2 id="heading-notifications" className="settings-card-title">Notification Settings</h2>
                <p className="settings-card-desc">
                  Desktop alerts and reminders for upcoming placement milestones.
                </p>
              </div>
            </div>

            <div>
              <ToggleSwitch
                id="switch-desktop-alerts"
                checked={browserPermission === 'granted'}
                onChange={handleEnableDesktopNotifications}
                label="Desktop Browser Alerts"
                description={
                  browserPermission === 'granted'
                    ? 'Instant browser popups are enabled.'
                    : 'Allow browser notifications for deadline alerts.'
                }
              />
              <ToggleSwitch
                id="switch-notify-tests"
                checked={settings.notifyTests !== false}
                onChange={val => setSettings(s => ({ ...s, notifyTests: val }))}
                label="Online Assessments & Tests"
                description="Remind before scheduled OA or coding tests."
              />
              <ToggleSwitch
                id="switch-notify-deadlines"
                checked={settings.notifyDeadlines !== false}
                onChange={val => setSettings(s => ({ ...s, notifyDeadlines: val }))}
                label="Application Deadlines"
                description="Remind before form submission cutoffs."
              />
              <ToggleSwitch
                id="switch-notify-drives"
                checked={settings.notifyDrives !== false}
                onChange={val => setSettings(s => ({ ...s, notifyDrives: val }))}
                label="Campus Drive Dates"
                description="Remind before on-campus or virtual drives."
              />
              <ToggleSwitch
                id="switch-notify-interviews"
                checked={settings.notifyInterviews !== false}
                onChange={val => setSettings(s => ({ ...s, notifyInterviews: val }))}
                label="Interview & Selection Rounds"
                description="Remind before technical or HR interviews."
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
              <div>
                <FieldLabel htmlFor="reminderLeadHours">Lead Time</FieldLabel>
                <SelectInput
                  id="reminderLeadHours"
                  value={settings.reminderLeadHours}
                  onChange={e => setSettings(s => ({ ...s, reminderLeadHours: Number(e.target.value) }))}
                  options={[
                    { value: 1, label: '1 Hour Before' },
                    { value: 2, label: '2 Hours Before' },
                    { value: 6, label: '6 Hours Before' },
                    { value: 12, label: '12 Hours Before' },
                    { value: 24, label: '24 Hours Before' },
                    { value: 48, label: '48 Hours Before' },
                  ]}
                />
              </div>

              <div>
                <FieldLabel htmlFor="notificationChannel">Delivery Channel</FieldLabel>
                <SelectInput
                  id="notificationChannel"
                  value={settings.notificationChannel}
                  onChange={e => setSettings(s => ({ ...s, notificationChannel: e.target.value }))}
                  options={[
                    { value: 'browser', label: 'Browser Desktop' },
                    { value: 'email', label: 'Email Notifications' },
                    { value: 'both', label: 'Both Browser & Email' },
                  ]}
                />
              </div>
            </div>

            {/* Upcoming Reminders */}
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                  Upcoming Reminders ({upcomingReminders.length})
                </span>
                <button
                  type="button"
                  onClick={fetchUpcomingReminders}
                  className="btn btn-secondary btn-sm"
                  aria-label="Refresh upcoming reminders"
                >
                  <RefreshCw size={12} aria-hidden="true" /> Refresh
                </button>
              </div>

              {upcomingReminders.length === 0 ? (
                <div style={{ padding: '10px 12px', background: 'var(--card-subtle)', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)', fontSize: 12 }}>
                  No pending milestones due in the next 14 days.
                </div>
              ) : (
                <div>
                  {upcomingReminders.slice(0, 4).map(rem => (
                    <div key={rem.id} className="settings-row">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                          {rem.company} — {rem.milestoneLabel}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {rem.role} · {new Date(rem.date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: rem.isUrgent ? 'var(--danger)' : 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {rem.hoursLeft > 0 ? `In ${rem.hoursLeft}h` : 'Due today'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* ── DATA & PRIVACY (Trusted Senders + Exports & Backup) ── */}
          <section className="settings-card" aria-labelledby="heading-data">
            <div className="settings-card-header">
              <div>
                <h2 id="heading-data" className="settings-card-title">Data &amp; Privacy</h2>
                <p className="settings-card-desc">
                  Manage trusted placement email senders, exports, and backups.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddPresetTpo}
                disabled={addingSender}
                className="btn btn-primary btn-sm"
              >
                <Plus size={13} aria-hidden="true" /> Add PCCOE TPO
              </button>
            </div>

            {/* Trusted Senders */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>
                Trusted Placement Senders ({trustedSenders.length})
              </div>

              <form
                onSubmit={handleAddSender}
                className="settings-sender-form"
                style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, marginBottom: 10 }}
              >
                <TextInput
                  id="new-sender-email"
                  type="email"
                  placeholder="tpo@college.edu"
                  value={newSender.email}
                  onChange={e => setNewSender(s => ({ ...s, email: e.target.value }))}
                  prefix={<Mail size={14} aria-hidden="true" />}
                />
                <TextInput
                  id="new-sender-label"
                  placeholder="Label (optional)"
                  value={newSender.name}
                  onChange={e => setNewSender(s => ({ ...s, name: e.target.value }))}
                />
                <button type="submit" disabled={addingSender} className="btn btn-primary btn-sm">
                  <Plus size={14} aria-hidden="true" /> Add Sender
                </button>
              </form>

              {loadingSenders ? (
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', padding: '6px 0' }}>Loading senders...</div>
              ) : trustedSenders.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '10px 12px', background: 'var(--card-subtle)', borderRadius: 'var(--radius-sm)' }}>
                  No trusted senders registered yet.
                </div>
              ) : (
                <div>
                  {trustedSenders.map(s => (
                    <div key={s._id} className="settings-row">
                      <div style={{ minWidth: 0 }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{s.email}</span>
                        {s.name && <span style={{ fontSize: 12, color: 'var(--text-secondary)', marginLeft: 8 }}>({s.name})</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSender(s._id, s.email)}
                        className="btn btn-ghost btn-sm"
                        aria-label={`Remove ${s.email}`}
                        title="Remove sender"
                      >
                        <Trash2 size={14} color="var(--danger)" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Export & Restore */}
            <div style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
              <div className="settings-row">
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Export Opportunities (CSV)</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Excel-compatible spreadsheet of tracked roles.</div>
                </div>
                <button type="button" onClick={handleExportCsv} disabled={exportingCsv} className="btn btn-secondary btn-sm">
                  <FileSpreadsheet size={13} aria-hidden="true" />
                  {exportingCsv ? 'Exporting...' : 'Export CSV'}
                </button>
              </div>

              <div className="settings-row">
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Export Full Backup (JSON)</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Portable backup of opportunities and profile.</div>
                </div>
                <button type="button" onClick={handleExport} className="btn btn-secondary btn-sm">
                  <Download size={13} aria-hidden="true" /> Export JSON
                </button>
              </div>

              <div style={{ background: 'var(--card-subtle)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 14, marginTop: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>
                  Restore from Backup
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 10 }}>
                  <input
                    type="file"
                    id="backupFileInput"
                    accept=".json,application/json"
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                  />
                  <label htmlFor="backupFileInput" className="btn btn-secondary btn-sm">
                    <Upload size={13} aria-hidden="true" />
                    {backupFile ? backupFile.name : 'Choose JSON File...'}
                  </label>
                  {backupFile && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--success)', fontWeight: 600 }}>
                      <Check size={13} aria-hidden="true" /> Loaded ({Math.round(backupFile.size / 1024)} KB)
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-primary)', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="backupMode"
                        value="merge"
                        checked={backupMode === 'merge'}
                        onChange={() => setBackupMode('merge')}
                        style={{ accentColor: 'var(--primary-brand)' }}
                      />
                      <span>Merge</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: backupMode === 'replace' ? 'var(--danger)' : 'var(--text-primary)', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="backupMode"
                        value="replace"
                        checked={backupMode === 'replace'}
                        onChange={() => setBackupMode('replace')}
                        style={{ accentColor: 'var(--danger)' }}
                      />
                      <span>Replace All</span>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={handleRestoreBackup}
                    disabled={!backupData || importingBackup}
                    className="btn btn-primary btn-sm"
                  >
                    <CheckCheck size={13} aria-hidden="true" />
                    {importingBackup ? 'Restoring...' : 'Restore Data'}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, fontSize: 12, color: 'var(--text-secondary)' }}>
                <span>Privacy Policy &amp; Terms</span>
                <div style={{ display: 'flex', gap: 12 }}>
                  <Link to="/privacy" style={{ color: 'var(--primary-brand)', textDecoration: 'none', fontWeight: 600 }}>Privacy</Link>
                  <Link to="/cookies" style={{ color: 'var(--primary-brand)', textDecoration: 'none', fontWeight: 600 }}>Cookies</Link>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* ── FULL-WIDTH CONFIRMATION FOOTER BAR (Applies to both columns) ── */}
      <footer
        className="settings-card"
        style={{
          marginTop: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
            {isDirty ? 'You have unsaved changes' : 'Confirm to apply the new settings'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Please review your configuration before submitting.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            disabled={!isDirty || saving}
            onClick={() => setSettings(initialSettings)}
            className="btn btn-secondary btn-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="btn btn-primary btn-sm"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </footer>

      {/* Missing Key Modal Popup */}
      <MissingKeyModal
        isOpen={keyModal.isOpen}
        onClose={() => setKeyModal(k => ({ ...k, isOpen: false }))}
        keyType={keyModal.keyType}
        message={keyModal.message}
      />
    </div>
  );
}
