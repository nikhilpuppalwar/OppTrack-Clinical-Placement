const User = require('../models/User');
const Profile = require('../models/Profile');
const Opportunity = require('../models/Opportunity');
const ActivityLog = require('../models/ActivityLog');
const reminderService = require('../services/reminder.service');
const aiService = require('../services/aiExtraction.service');
const cryptoUtil = require('../utils/crypto.util');

/**
 * Safely decrypt a stored sensitive field. Returns plain text.
 * If decryption fails (legacy plain-text values), returns the raw value as-is.
 */
function safeDecrypt(value) {
  if (!value) return '';
  try {
    return cryptoUtil.decrypt(value);
  } catch {
    // Not encrypted (legacy plain-text) — return as-is
    return value;
  }
}

function resolveApiKeyAndProvider(userSettings = {}) {
  let provider = (userSettings.llmProvider || 'groq').toLowerCase().trim();
  let apiKey = safeDecrypt(userSettings.llmApiKey)?.trim();
  let model = userSettings.llmModel?.trim();
  let baseUrl = userSettings.llmBaseUrl?.trim() || '';

  // Only auto-detect if provider is not explicitly set or set to default 'groq' without user selection
  if (!userSettings.llmProvider) {
    if (apiKey) {
      if (apiKey.startsWith('gsk_')) provider = 'groq';
      else if (apiKey.startsWith('sk-or-')) provider = 'openrouter';
      else if (apiKey.startsWith('AIzaSy')) provider = 'gemini';
      else if (apiKey.startsWith('sk-') && !apiKey.startsWith('sk-or-')) provider = 'openai';
    }
  }

  // Model safety validation: only migrate known decommissioned/discontinued models or placeholder 'other'
  if (provider === 'groq') {
    const deprecatedGroqModels = [
      'llama3-70b-8192', 'llama3-8b-8192', 'mixtral-8x7b-32768', 'gemma2-9b-it',
      'llama-3.1-8b-instant', 'llama-3.3-70b-versatile', 'qwen/qwen3.8-27b'
    ];
    if (!model || model === 'other' || deprecatedGroqModels.includes(model)) {
      model = 'openai/gpt-oss-120b';
    }
  } else if (provider === 'gemini') {
    const deprecatedGeminiModels = ['gemini-2.0-flash-exp', 'gemini-1.0-pro', 'gemini-1.0-pro-vision'];
    if (!model || model === 'other' || deprecatedGeminiModels.includes(model)) {
      model = 'gemini-2.0-flash';
    }
  } else if (provider === 'openai') {
    const deprecatedOpenAiModels = ['gpt-3.5-turbo', 'gpt-3.5-turbo-instruct', 'gpt-4-0613', 'gpt-4-1106-preview'];
    if (!model || model === 'other' || deprecatedOpenAiModels.includes(model)) {
      model = 'gpt-4o-mini';
    }
  } else if (provider === 'openrouter') {
    if (!model || model === 'other') {
      model = 'meta-llama/llama-3.3-70b-instruct';
    }
  } else if (provider === 'deepseek') {
    if (!model || model === 'other') {
      model = 'deepseek-chat';
    }
  } else if (provider === 'together') {
    if (!model || model === 'other') {
      model = 'meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo';
    }
  } else if (provider === 'mistral') {
    if (!model || model === 'other') {
      model = 'mistral-large-latest';
    }
  } else if (provider === 'ollama') {
    if (!model || model === 'other') {
      model = 'llama3.3';
    }
    if (!baseUrl) {
      baseUrl = 'http://localhost:11434/v1';
    }
  }

  return { apiKey, provider, model, baseUrl };
}

// @GET /api/settings
const getSettings = async (req, res) => {
  const userSettings = req.user.settings || {};
  // Decrypt sensitive fields before sending to client
  const plainApiKey = safeDecrypt(userSettings.llmApiKey);
  const plainSmtpPass = safeDecrypt(userSettings.smtpPass);
  const settingsForClient = {
    ...userSettings,
    llmApiKey: plainApiKey,
    smtpPass: plainSmtpPass,
  };
  const { apiKey, provider, model, baseUrl } = resolveApiKeyAndProvider(settingsForClient);

  res.json({
    ...settingsForClient,
    llmProvider: userSettings.llmProvider || provider || 'groq',
    llmApiKey: plainApiKey,
    llmModel: userSettings.llmModel || model || '',
    llmBaseUrl: userSettings.llmBaseUrl || baseUrl || '',
    hasApiKey: !!plainApiKey,
  });
};

// @PUT /api/settings
const updateSettings = async (req, res) => {
  const user = await User.findById(req.user._id);
  const updates = { ...req.body };

  // Encrypt sensitive fields before storing
  if (updates.llmApiKey !== undefined) {
    updates.llmApiKey = updates.llmApiKey ? cryptoUtil.encrypt(updates.llmApiKey.trim()) : '';
  }
  if (updates.smtpPass !== undefined) {
    updates.smtpPass = updates.smtpPass ? cryptoUtil.encrypt(updates.smtpPass.trim()) : '';
  }

  user.settings = { ...user.settings, ...updates };
  await user.save();

  // Decrypt for response so client gets the plain values back
  const plainApiKey = safeDecrypt(user.settings.llmApiKey);
  const { provider, model } = resolveApiKeyAndProvider({ ...user.settings, llmApiKey: plainApiKey });

  res.json({
    ...user.settings,
    llmApiKey: plainApiKey,
    smtpPass: safeDecrypt(user.settings.smtpPass),
    hasApiKey: !!plainApiKey,
    effectiveProvider: provider,
    effectiveModel: model,
  });
};

// @POST /api/settings/test-email
const testEmail = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const settingsToTest = { ...user.settings, ...req.body };
    const authUser = settingsToTest.smtpUser || process.env.SMTP_USER;
    const authPass = settingsToTest.smtpPass || process.env.SMTP_PASS;
    if (!authUser || !authPass) {
      return res.status(400).json({
        isKeyMissing: true,
        keyType: 'Email',
        message: 'Server SMTP credentials are not configured in .env',
      });
    }
    user.settings = settingsToTest;
    await user.save();
    await reminderService.sendTestEmail(user);
    res.json({ message: `Test email sent successfully to ${user.email}!` });
  } catch (err) {
    res.status(400).json({
      isKeyMissing: err.message?.includes('SMTP Email') || err.message?.includes('credentials'),
      keyType: 'Email',
      message: err.message || 'Failed to send test email.',
    });
  }
};

// @POST /api/settings/test-ai
const testAiKey = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const settingsToTest = { ...user.settings, ...req.body };
    const { apiKey, provider, model, baseUrl } = resolveApiKeyAndProvider(settingsToTest);

    const isLocal = provider === 'ollama' || (baseUrl && (baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1')));
    if (!apiKey && !isLocal) {
      return res.status(400).json({
        isKeyMissing: true,
        keyType: 'AI',
        message: 'No API Key found in your account settings. Please enter your LLM API Key in Settings.',
      });
    }

    const effectiveApiKey = apiKey || (isLocal ? 'ollama-local-key' : '');
    const sampleText = 'Company: TestCorp, Role: Software Engineer, CTC: 10 LPA, Deadline: 2026-12-31';
    const result = await aiService.extract(sampleText, {
      llmProvider: provider,
      llmApiKey: effectiveApiKey,
      llmModel: model,
      llmBaseUrl: baseUrl,
    });

    res.json({
      message: `AI Connection Successful! (${provider} — ${model || 'default'})`,
      result,
    });
  } catch (err) {
    res.status(400).json({
      isKeyMissing: err.isKeyMissing || err.message?.includes('missing'),
      keyType: 'AI',
      message: err.message || 'AI API Key validation failed. Check your Provider, Model, and API Key.',
    });
  }
};

// @POST /api/settings/test-notification
const testNotification = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const result = await reminderService.sendTestNotification(user, req.body);
    res.json(result);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to dispatch test notification' });
  }
};

// @GET /api/settings/upcoming-reminders
const getUpcomingReminders = async (req, res) => {
  try {
    const reminders = await reminderService.getUpcomingReminders(req.user._id);
    res.json({ reminders, count: reminders.length });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to load upcoming reminders' });
  }
};

// @GET /api/settings/export
const exportData = async (req, res) => {
  const userId = req.user._id;
  const [user, profile, opportunities, history] = await Promise.all([
    User.findById(userId).select('-passwordHash'),
    Profile.findOne({ userId }),
    Opportunity.find({ userId }),
    ActivityLog.find({ userId }).sort({ createdAt: -1 }),
  ]);

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    version: '1.5.0',
    stats: {
      opportunitiesCount: opportunities.length,
      historyCount: history.length,
    },
    user,
    profile,
    opportunities,
    history,
  };

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename=opptrack-export-${Date.now()}.json`);
  res.json(exportPayload);
};

// @GET /api/settings/export-csv
const exportCsv = async (req, res) => {
  try {
    const userId = req.user._id;
    const opportunities = await Opportunity.find({ userId }).sort({ createdAt: -1 }).lean();

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""';
      let str = String(val).replace(/\r?\n/g, ' ').trim();
      // Prevent CSV formula injection in Excel/Sheets
      if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };

    const formatDate = (dateVal) => {
      if (!dateVal) return '';
      const d = new Date(dateVal);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleString('en-IN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    };

    const headers = [
      'Company',
      'Role',
      'Employment Type',
      'Status',
      'CTC',
      'Stipend',
      'PPO',
      'Min CGPA',
      'Allowed Branches',
      'Application Deadline',
      'OA / Test Date',
      'Campus Drive Date',
      'Interview Date',
      'Shortlist Updates',
      'Location',
      'Application URL',
      'Notes',
      'Created At',
    ];

    const rows = opportunities.map((opp) => {
      const primaryUrl = Array.isArray(opp.links) && opp.links.length > 0
        ? opp.links.map((l) => l.url).filter(Boolean).join(' | ')
        : '';

      return [
        escapeCsv(opp.company),
        escapeCsv(opp.role),
        escapeCsv(opp.employmentType || 'placement'),
        escapeCsv(opp.status),
        escapeCsv(opp.ctc),
        escapeCsv(opp.stipend),
        escapeCsv(opp.ppo),
        escapeCsv(opp.eligibility?.minCGPA ?? ''),
        escapeCsv((opp.eligibility?.allowedBranches || []).join('; ')),
        escapeCsv(formatDate(opp.deadline)),
        escapeCsv(formatDate(opp.testDate)),
        escapeCsv(formatDate(opp.driveDate)),
        escapeCsv(formatDate(opp.interviewDate)),
        escapeCsv(opp.shortlistInfo),
        escapeCsv(opp.location),
        escapeCsv(primaryUrl),
        escapeCsv(opp.notes),
        escapeCsv(formatDate(opp.createdAt)),
      ];
    });

    // Include UTF-8 BOM so Excel renders Unicode symbols (e.g. ₹) properly
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="opptrack-opportunities-${Date.now()}.csv"`);
    res.send(csvContent);
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to export CSV' });
  }
};

// @POST /api/settings/import-backup
const importBackup = async (req, res) => {
  try {
    const userId = req.user._id;
    const { backupData, mode = 'merge' } = req.body;

    if (!backupData || typeof backupData !== 'object') {
      return res.status(400).json({ message: 'Invalid backup file payload. Must be a valid JSON object.' });
    }

    let opportunitiesRestored = 0;
    let profileRestored = false;
    let historyRestored = 0;

    // Handle opportunities
    const rawOpps = backupData.opportunities || backupData.jobs || [];
    if (Array.isArray(rawOpps) && rawOpps.length > 0) {
      if (mode === 'replace') {
        await Opportunity.deleteMany({ userId });
      }

      for (const item of rawOpps) {
        if (!item.company) continue;
        const oppData = {
          userId,
          company: item.company,
          role: item.role || 'Software Engineer',
          type: item.type || 'placement',
          status: item.status || 'not_applied',
          package: item.package || '',
          allowedBranches: Array.isArray(item.allowedBranches) ? item.allowedBranches : [],
          deadline: item.deadline || null,
          testDate: item.testDate || null,
          driveDate: item.driveDate || null,
          interviewDate: item.interviewDate || null,
          shortlistInfo: item.shortlistInfo || '',
          location: item.location || '',
          applyUrl: item.applyUrl || '',
          description: item.description || '',
          eligibilityCriteria: item.eligibilityCriteria || '',
          notes: item.notes || '',
          customFields: item.customFields || {},
        };

        if (mode === 'merge') {
          await Opportunity.findOneAndUpdate(
            { userId, company: oppData.company, role: oppData.role },
            { $set: oppData },
            { upsert: true, new: true }
          );
        } else {
          await Opportunity.create(oppData);
        }
        opportunitiesRestored++;
      }
    }

    // Handle profile
    if (backupData.profile && typeof backupData.profile === 'object') {
      const p = { ...backupData.profile };
      delete p._id;
      delete p.userId;
      delete p.__v;
      await Profile.findOneAndUpdate({ userId }, { $set: { ...p, userId } }, { upsert: true, new: true });
      profileRestored = true;
    }

    // Log Activity
    await ActivityLog.create({
      userId,
      eventType: 'backup_restored',
      description: `Restored backup: ${opportunitiesRestored} opportunities (${mode} mode).`,
    });

    res.json({
      success: true,
      message: `Successfully restored ${opportunitiesRestored} opportunities and profile data.`,
      stats: {
        opportunitiesRestored,
        profileRestored,
        historyRestored,
      },
    });
  } catch (err) {
    console.error('Import backup error:', err);
    res.status(500).json({ message: err.message || 'Failed to restore backup.' });
  }
};

module.exports = {
  getSettings,
  updateSettings,
  testEmail,
  testAiKey,
  testNotification,
  getUpcomingReminders,
  exportData,
  exportCsv,
  importBackup,
};
