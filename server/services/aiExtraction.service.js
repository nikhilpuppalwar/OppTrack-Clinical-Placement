/**
 * aiExtraction.service.js
 * Calls LLM API to extract structured placement opportunity data from raw email text.
 * Returns both flat fields AND a structured `sections` array for the dynamic field builder.
 */

const cryptoUtil = require('../utils/crypto.util');

/**
 * Safely decrypt a stored sensitive value. Falls back to raw value if not encrypted.
 */
function safeDecrypt(value) {
  if (!value) return '';
  try {
    return cryptoUtil.decrypt(value);
  } catch {
    return value; // legacy plain-text
  }
}
const SCHEMA_PROMPT = `You are a placement/internship opportunity extractor for a college student's tracker app. 
You will receive RAW email text that varies wildly in format — some are internship-only, 
some are placement-only, some offer internship+PPO, some are off-campus drives. Fields may 
appear in any order, with different labels, bullet styles, or missing entirely. 
Extract what is present; never fabricate what is absent.

Return ONLY a valid JSON object — no markdown, no explanation, no code fences.

═══════════════════════════════════════
GENERAL PRINCIPLES
═══════════════════════════════════════
1. Never invent values. If a fact is not explicitly stated or clearly implied by 
   context, set it to null (or "" inside "sections" fields — never guess a number/date).
2. Treat field labels flexibly — companies use different wording for the same thing:
   - "Package" / "CTC" / "Salary" / "Compensation" → ctc
   - "Stipend" / "Monthly stipend" / "Remuneration" → stipend
   - "PPO" / "Pre-placement offer" / "PPI" / "Full-time conversion" → ppo
   - "Eligibility" / "Criteria" / "Who can apply" → eligibility
   - "Last date" / "Deadline" / "Apply by" / "Registration closes" → deadline
   - "Selection process" / "Rounds" / "Hiring process" / "Interview process" → pipelineStages
3. Determine "employmentType" from context, not just keywords:
   - Only stipend mentioned, no CTC/PPO → "internship"
   - Stipend + PPO mentioned → "internship+ppo"
   - Only CTC mentioned, no stipend → "placement"
   - Explicitly says "off-campus" → "off-campus"
   - If genuinely ambiguous, use your best judgment and lower confidence flag for it.
4. SINGLE SOURCE OF TRUTH: The "sections" array is NOT a separate extraction — it is a re-formatted VIEW of the exact same top-level field values. Extract each fact ONCE, mentally, then write that identical value into both the flat top-level field AND the matching section field. Never let the two representations disagree.

═══════════════════════════════════════
MONEY FIELDS — DO NOT CROSS-CONTAMINATE
═══════════════════════════════════════
An email may mention 0, 1, 2, or 3 of these. Map each to its correct field ONLY:
  - "ctc": full-time/placement package — a number/range followed by LPA, "per annum", 
    "annual package", etc. Applies to direct full-time hires.
  - "stipend": recurring monthly internship pay — a number followed by "per month", 
    "/month", "pm", "monthly".
  - "ppo": package offered AFTER internship completion, conditional on performance — 
    look for words like "PPO", "pre-placement offer", "on successful completion", 
    "conversion to full-time".
  If an email is internship-only, "ctc" MUST be null. If placement-only, "stipend" 
  and "ppo" MUST be null. Never copy one value into another field just because one 
  is missing — leave it null instead.

═══════════════════════════════════════
DATES — HANDLE ANY FORMAT SEEN
═══════════════════════════════════════
Indian college emails use inconsistent date formats. Handle all of these correctly:
  - "06-08-2026" or "06/08/2026" → DAY-MONTH-YEAR (NOT month-day). = 6 Aug 2026.
  - "6th August 2026", "August 6, 2026", "6 Aug'26" → parse naturally.
  - If only day+month given with no year, assume the nearest FUTURE occurrence 
    of that date relative to today.
  - Always output ISO 8601: "YYYY-MM-DDTHH:mm:ss".
  - If a time is given ("4 PM", "16:00", "till 5:30 pm"), convert to 24-hour format.
  - If no time is given at all, default time to "23:59:59".
  - If BOTH a "last date to register" and a separate "test date"/"interview date" 
    are mentioned, "deadline" = the REGISTRATION deadline, not the test/interview date. 
    Capture the test/interview date instead inside "suggestions" or the relevant section fields.

═══════════════════════════════════════
ELIGIBILITY — HANDLE VARIED PHRASING
═══════════════════════════════════════
- Percentage/CGPA thresholds may be given as a single combined line ("70% throughout"), 
  or split separately per level (10th / 12th / diploma / degree). Extract into the most 
  specific fields available; if only one combined number is given, apply it to all of 
  minTenthPercent, minTwelfthPercent, and minCGPA equally, and note this in eligibility.rawText.
- CGPA vs percentage: if given as "7.0 CGPA", put it in minCGPA as a number (not %). 
  If given as a %, put it in the percent fields. Do not convert between them.
- Backlog phrasing varies: "no active backlog", "no live backlog", "no standing arrears", 
  "backlog allowed up to 2" — parse the actual condition, don't assume it's always zero-tolerance.
- Branch eligibility may be full names, abbreviations, or combined ("CS/IT/AI&DS", 
  "Computer, IT, AIML branches only", "CSE and allied branches") — extract as a clean 
  comma-separated list of the specific branches/abbreviations mentioned.
- ALWAYS also copy the full original eligibility text verbatim into eligibility.rawText, 
  regardless of how well you parsed the structured fields — this is the fallback of record.

═══════════════════════════════════════
LINKS — LABEL BY CONTEXT, NOT POSITION
═══════════════════════════════════════
- Some emails have ONE registration link, others have TWO (company portal + college 
  portal), others have THREE+ (registration + job description PDF + brochure PDF).
- Label each based on the sentence immediately preceding/following it in the raw text 
  (e.g. "Company Registration Link", "College Registration Link", "Job Description", 
  "Brochure", "Portal Link"). Never leave a link labeled generically as "Link" if 
  context suggests a better label.

═══════════════════════════════════════
SELECTION PROCESS / PIPELINE
═══════════════════════════════════════
- Extract stages in the exact order listed, regardless of formatting (numbered list, 
  bullet list, arrows "→", or a plain sentence like "process includes OA, GD, then HR").
- Normalize obviously redundant stage names but preserve meaning (e.g. "Techno-Manager 
  round along with HR" → keep as one combined stage, don't split arbitrarily).
- If no selection process is mentioned at all, return an empty array — do NOT default 
  to a generic guess like ["OA", "Interview", "HR"].

═══════════════════════════════════════
SUGGESTED / DYNAMIC FIELDS
═══════════════════════════════════════
- After extracting all standard fields, scan for any OTHER opportunity-specific 
  information mentioned in the email that isn't covered above (e.g. internship period 
  dates like "Jan to May", company industry/domain, HQ location, prior-offer 
  restrictions, number of openings, work mode, notice period, dress code, dedicated 
  test date separate from the registration deadline).
- Add these as extra fields inside the most relevant existing section (per your 
  existing rules) rather than dropping them.
- Separately, suggest 4-8 commonly useful fields that were NOT found in this email at 
  all but are typically relevant for this type of opportunity (internship vs placement 
  vs off-campus) — put these in "suggestions" as before.

═══════════════════════════════════════
CONFIDENCE FLAGGING
═══════════════════════════════════════
For every field in confidenceFlags, set true only if the value was explicitly and 
unambiguously stated in the raw text. Set false if you inferred, guessed, defaulted, 
or the field was genuinely absent (even if you left it null).

JSON Schema:
{
  "company": "string",
  "role": "string",
  "employmentType": "internship | placement | internship+ppo | off-campus",
  "ctc": "string (e.g. '7 LPA') — full-time package ONLY, null if this is an internship-only email",
  "stipend": "string (e.g. '15000 per month') — internship stipend ONLY, null if not an internship",
  "ppo": "string (e.g. '7 LPA') — PPO package after internship, null if not mentioned",
  "durationMonths": "string (e.g. '3-4 months') — internship duration if applicable, else null",
  "location": "string",
  "bond": {
    "required": boolean,
    "durationMonths": number | null,
    "breachAmount": number | null
  },
  "eligibility": {
    "minTenthPercent": number | null,
    "minTwelfthPercent": number | null,
    "minCGPA": number | null,
    "backlogAllowed": boolean,
    "allowedBranches": ["CS", "IT"],
    "rawText": "string"
  },
  "links": [{ "label": "string", "url": "string" }],
  "applicationNo": "string | null",
  "contactPerson": { "name": "string | null", "phone": "string | null" },
  "deadline": "ISO 8601 date string | null",
  "testDate": "ISO 8601 date string | null (OA or online test date if mentioned)",
  "driveDate": "ISO 8601 date string | null (Placement drive date if mentioned)",
  "interviewDate": "ISO 8601 date string | null (Interview / Round 2 date if mentioned)",
  "pipelineStages": ["OA", "GD", "Tech Interview", "HR"],
  "notes": "string | null",
  "confidenceFlags": {
    "ctc": boolean,
    "stipend": boolean,
    "ppo": boolean,
    "deadline": boolean,
    "eligibility": boolean,
    "links": boolean
  },
  "sections": [
    {
      "name": "1. General & Job Details",
      "fields": [
        { "id": "company", "label": "Company Name", "value": "<extracted>", "fieldType": "short_text" },
        { "id": "role", "label": "Role / Profile", "value": "<extracted>", "fieldType": "short_text" },
        { "id": "ctc", "label": "CTC / Package", "value": "<extracted or empty string, blank if internship-only>", "fieldType": "short_text" },
        { "id": "stipend", "label": "Internship Stipend", "value": "<extracted or empty string, blank if not internship>", "fieldType": "short_text" },
        { "id": "ppo", "label": "PPO Package", "value": "<extracted or empty string, blank if not mentioned>", "fieldType": "short_text" },
        { "id": "durationMonths", "label": "Internship Duration", "value": "<extracted or empty string>", "fieldType": "short_text" },
        { "id": "employmentType", "label": "Employment Type", "value": "placement | internship | internship+ppo | off-campus", "fieldType": "select", "options": ["placement", "internship", "internship+ppo", "off-campus"] },
        { "id": "location", "label": "Work Location", "value": "<extracted or empty string>", "fieldType": "short_text" },
        { "id": "deadline", "label": "Application Deadline", "value": "<ISO string or empty>", "fieldType": "datetime-local" },
        { "id": "applicationNo", "label": "Application / Registration ID", "value": "<extracted or empty>", "fieldType": "short_text" }
      ]
    },
    {
      "name": "2. Eligibility Criteria",
      "fields": [
        { "id": "majorBranch", "label": "Allowed Branches", "value": "<e.g. CS, IT, CS AI-ML>", "fieldType": "short_text" },
        { "id": "minCGPA", "label": "Min CGPA", "value": "<number as string or empty>", "fieldType": "short_text" },
        { "id": "minTenthPercent", "label": "Min 10th %", "value": "<number as string or empty>", "fieldType": "short_text" },
        { "id": "minTwelfthPercent", "label": "Min 12th % / Diploma %", "value": "<number as string or empty>", "fieldType": "short_text" },
        { "id": "backlogAllowed", "label": "Active Backlogs Allowed", "value": "Yes | No", "fieldType": "select", "options": ["No", "Yes"] },
        { "id": "passoutYear", "label": "Passout Year", "value": "<if mentioned>", "fieldType": "short_text" }
      ]
    },
    {
      "name": "3. Bond & Legal Details",
      "fields": [
        { "id": "bondRequired", "label": "Service Bond Required", "value": "Yes | No", "fieldType": "select", "options": ["No", "Yes"] },
        { "id": "bondDuration", "label": "Bond Duration (Months)", "value": "<number as string or empty>", "fieldType": "short_text" },
        { "id": "bondPenalty", "label": "Breach Penalty Amount", "value": "<amount or empty>", "fieldType": "short_text" }
      ]
    },
    {
      "name": "4. Contact & HR Details",
      "fields": [
        { "id": "hrName", "label": "Contact Person / HR Name", "value": "<extracted or empty>", "fieldType": "short_text" },
        { "id": "hrPhone", "label": "HR Phone / Email", "value": "<extracted or empty>", "fieldType": "short_text" }
      ]
    },
    {
      "name": "5. Registration & Important Links",
      "fields": [
        { "id": "companyLink", "label": "Company Registration Link", "value": "<extracted URL or empty>", "fieldType": "url" },
        { "id": "tpoLink", "label": "College / TPO Registration Link", "value": "<extracted URL or empty>", "fieldType": "url" },
        { "id": "jdLink", "label": "Job Description / Brochure Link", "value": "<extracted URL or empty>", "fieldType": "url" }
      ]
    }
  ],
  "suggestions": [
    {
      "section": "1. General & Job Details",
      "label": "<field name not found in email but commonly needed>",
      "placeholder": "<example value>",
      "reason": "<1 sentence: why this field is useful to track>"
    }
  ]
}

RULES:
- Always populate all standard fields. Set value to empty string "" if not found (never null for section fields).
- If you find ANY extra information (e.g. dress code, venue, selection rounds, stipend for internship, service agreement, joining date), add additional fields to the relevant section instead of suggestions.
- For deadline: convert to ISO 8601 format (e.g. 2026-09-15T00:00:00.000Z). If no year given, assume current year.
- For allowedBranches: join as comma-separated string like "CS, IT, CS AI-ML".
- For suggestions: suggest 4-8 fields that were NOT found in the email but are commonly useful for placement tracking. Examples: "Interview Mode (Online/Offline)", "Number of Interview Rounds", "Selection Process Overview", "Joining Date / Batch", "Dress Code", "Stipend (if internship)", "Required Documents", "Drive Venue / Address", "Resume Submission Deadline", "Referral / Promo Code", "Campus Ambassador Contact". Pick the most relevant ones based on company type and role.

Raw Email:
`;

function isLocalLlm(provider, baseUrl = '') {
  return (
    provider === 'ollama' ||
    String(baseUrl || '').includes('localhost') ||
    String(baseUrl || '').includes('127.0.0.1')
  );
}

function parseNumeric(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const cleaned = String(val).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  if (!cleaned) return null;
  const num = Number(cleaned[0]);
  return Number.isFinite(num) ? num : null;
}

function normalizeIsoDate(val) {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function normalizeEmploymentType(val, ctc, stipend, ppo) {
  const raw = String(val || '').toLowerCase().trim();
  if (['internship', 'placement', 'internship+ppo', 'off-campus'].includes(raw)) {
    return raw;
  }
  if (raw.includes('off') && raw.includes('campus')) return 'off-campus';
  if (raw.includes('ppo') || (stipend && (ppo || ctc))) return 'internship+ppo';
  if (raw.includes('intern') || (stipend && !ctc)) return 'internship';
  return 'placement';
}

function getSectionFieldValue(sections, id) {
  if (!Array.isArray(sections)) return '';
  for (const sec of sections) {
    const field = (sec.fields || []).find((f) => f && f.id === id);
    if (field && field.value !== undefined && field.value !== null && String(field.value).trim() !== '') {
      return String(field.value).trim();
    }
  }
  return '';
}

function inferLinkLabel(rawLabel, urlStr, company = '') {
  const label = String(rawLabel || '').trim();
  const isGeneric = !label || /^(link|url|registration link|application link|portal link|apply|click here|link\s*\d+)$/i.test(label);
  if (!isGeneric) return label;

  const lower = String(urlStr || '').toLowerCase();
  if (lower.includes('forms.gle') || lower.includes('docs.google.com/forms')) return 'Google Form Registration';
  if (lower.includes('docs.google.com/document') || lower.includes('drive.google.com') || lower.endsWith('.pdf')) return 'Job Description / Brochure';
  if (lower.includes('joinsuperset.com') || lower.includes('superset')) return 'Superset Registration Portal';
  if (lower.includes('calyxpod') || lower.includes('pod.ai')) return 'Campus Placement Portal';
  if (lower.includes('unstop.com')) return 'Unstop Registration Link';
  if (lower.includes('hackerrank.com') || lower.includes('hackerearth.com') || lower.includes('codility.com') || lower.includes('mettl.com') || lower.includes('amcat')) {
    return 'Online Assessment (OA) Link';
  }
  if (lower.includes('meet.google.com') || lower.includes('zoom.us') || lower.includes('teams.microsoft.com')) return 'Interview / Meeting Link';
  if (lower.includes('linkedin.com')) return 'LinkedIn Job Posting';
  if (lower.includes('tpo') || lower.includes('pccoe')) return 'College / TPO Registration Portal';

  try {
    const host = new URL(urlStr).hostname.replace(/^www\./, '');
    return company ? `${company} Portal (${host})` : `Application Portal (${host})`;
  } catch {
    return label || 'Application Link';
  }
}

function normalizeExtractedOpportunity(raw = {}) {
  const sections = Array.isArray(raw.sections) ? raw.sections : [];
  const company = String(raw.company || getSectionFieldValue(sections, 'company') || '').trim();
  const role = String(raw.role || getSectionFieldValue(sections, 'role') || '').trim();
  const ctc = raw.ctc ? String(raw.ctc).trim() : (getSectionFieldValue(sections, 'ctc') || null);
  const stipend = raw.stipend ? String(raw.stipend).trim() : (getSectionFieldValue(sections, 'stipend') || null);
  const ppo = raw.ppo ? String(raw.ppo).trim() : (getSectionFieldValue(sections, 'ppo') || null);
  const employmentType = normalizeEmploymentType(
    raw.employmentType || getSectionFieldValue(sections, 'employmentType'),
    ctc,
    stipend,
    ppo
  );

  const rawBranches = raw.eligibility?.allowedBranches;
  let allowedBranches = [];
  if (Array.isArray(rawBranches)) {
    allowedBranches = rawBranches.map((b) => String(b).trim()).filter(Boolean);
  } else if (typeof rawBranches === 'string') {
    allowedBranches = rawBranches.split(/[,;/]+/).map((b) => b.trim()).filter(Boolean);
  } else {
    const secBranches = getSectionFieldValue(sections, 'majorBranch');
    if (secBranches) {
      allowedBranches = secBranches.split(/[,;/]+/).map((b) => b.trim()).filter(Boolean);
    }
  }

  const rawLinks = Array.isArray(raw.links) ? raw.links : [];
  const links = rawLinks
    .filter((l) => l && typeof l.url === 'string' && l.url.trim())
    .map((l) => ({
      label: inferLinkLabel(l.label, l.url.trim(), company),
      url: l.url.trim(),
    }));

  return {
    ...raw,
    company: company || 'Untitled Opportunity',
    role: role || 'Role Not Specified',
    ctc: ctc || null,
    stipend: stipend || null,
    ppo: ppo || null,
    durationMonths: parseNumeric(raw.durationMonths ?? getSectionFieldValue(sections, 'durationMonths')),
    employmentType,
    location: raw.location ? String(raw.location).trim() : (getSectionFieldValue(sections, 'location') || null),
    bond: {
      required: Boolean(raw.bond?.required),
      durationMonths: parseNumeric(raw.bond?.durationMonths),
      breachAmount: parseNumeric(raw.bond?.breachAmount),
    },
    eligibility: {
      minTenthPercent: parseNumeric(raw.eligibility?.minTenthPercent),
      minTwelfthPercent: parseNumeric(raw.eligibility?.minTwelfthPercent),
      minCGPA: parseNumeric(raw.eligibility?.minCGPA),
      backlogAllowed: Boolean(raw.eligibility?.backlogAllowed),
      allowedBranches,
      rawText: raw.eligibility?.rawText ? String(raw.eligibility.rawText).trim() : '',
    },
    links,
    applicationNo: raw.applicationNo ? String(raw.applicationNo).trim() : null,
    contactPerson: {
      name: raw.contactPerson?.name ? String(raw.contactPerson.name).trim() : '',
      phone: raw.contactPerson?.phone ? String(raw.contactPerson.phone).trim() : '',
    },
    deadline: normalizeIsoDate(raw.deadline || getSectionFieldValue(sections, 'deadline')),
    testDate: normalizeIsoDate(raw.testDate),
    driveDate: normalizeIsoDate(raw.driveDate),
    interviewDate: normalizeIsoDate(raw.interviewDate),
    pipelineStages: Array.isArray(raw.pipelineStages) && raw.pipelineStages.length > 0
      ? raw.pipelineStages.map((s) => String(s).trim()).filter(Boolean)
      : ['Applied', 'OA', 'Tech Interview', 'HR', 'Offer'],
    notes: raw.notes ? String(raw.notes).trim() : '',
    confidenceFlags: raw.confidenceFlags && typeof raw.confidenceFlags === 'object' ? raw.confidenceFlags : {},
    sections,
    suggestions: Array.isArray(raw.suggestions) ? raw.suggestions : [],
  };
}

const extract = async (rawText, userSettings = {}) => {
  let provider = (userSettings?.llmProvider || 'groq').toLowerCase().trim();
  // Decrypt apiKey — it may be stored encrypted in DB or plain-text from client
  const apiKey = safeDecrypt(userSettings?.llmApiKey);
  let model = userSettings?.llmModel?.trim();
  const baseUrl = userSettings?.llmBaseUrl?.trim() || '';
  const localEndpoint = isLocalLlm(provider, baseUrl);

  // Only auto-detect if provider was not explicitly configured
  if (!userSettings?.llmProvider) {
    if (apiKey && apiKey.startsWith('gsk_')) provider = 'groq';
    else if (apiKey && apiKey.startsWith('sk-or-')) provider = 'openrouter';
    else if (apiKey && apiKey.startsWith('AIzaSy')) provider = 'gemini';
    else if (apiKey && apiKey.startsWith('sk-') && !apiKey.startsWith('sk-or-')) provider = 'openai';
  }

  if (!localEndpoint && (!apiKey || apiKey === 'your_llm_api_key_here')) {
    const err = new Error('AI API Key is missing. Please configure your LLM API Key in Settings.');
    err.isKeyMissing = true;
    err.keyType = 'AI';
    throw err;
  }

  // Model safety validation per provider: gracefully migrate known decommissioned models
  if (provider === 'groq') {
    const deprecatedGroqModels = [
      'llama3-70b-8192', 'llama3-8b-8192', 'mixtral-8x7b-32768', 'gemma2-9b-it',
      'llama-3.1-8b-instant', 'llama-3.3-70b-versatile', 'qwen/qwen3.8-27b'
    ];
    if (!model || model === 'other' || deprecatedGroqModels.includes(model)) model = 'openai/gpt-oss-120b';
  } else if (provider === 'gemini') {
    const deprecatedGeminiModels = ['gemini-2.0-flash-exp', 'gemini-1.0-pro', 'gemini-1.0-pro-vision'];
    if (!model || model === 'other' || deprecatedGeminiModels.includes(model)) model = 'gemini-2.0-flash';
  } else if (provider === 'openai') {
    const deprecatedOpenAiModels = ['gpt-3.5-turbo', 'gpt-3.5-turbo-instruct', 'gpt-4-0613', 'gpt-4-1106-preview'];
    if (!model || model === 'other' || deprecatedOpenAiModels.includes(model)) model = 'gpt-4o-mini';
  } else if (provider === 'openrouter') {
    if (!model || model === 'other') model = 'meta-llama/llama-3.3-70b-instruct';
  }

  let result;
  if (provider === 'groq') {
    result = await extractWithGroq(rawText, apiKey, model);
  } else if (provider === 'gemini') {
    result = await extractWithGemini(rawText, apiKey, model);
  } else if (provider === 'openai') {
    result = await extractWithOpenAI(rawText, apiKey, model);
  } else if (provider === 'anthropic') {
    result = await extractWithAnthropic(rawText, apiKey, model || 'claude-3-5-haiku-latest');
  } else if (provider === 'openrouter') {
    result = await extractWithOpenRouter(rawText, apiKey, model);
  } else {
    // Custom Provider or OpenAI-compatible endpoint (DeepSeek, Together, Mistral, Ollama, LM Studio, etc.)
    result = await extractWithOpenAICompatible(rawText, apiKey, model || 'gpt-4o-mini', provider, baseUrl);
  }

  return normalizeExtractedOpportunity(result);
};

function cleanAndParseJSON(text) {
  if (!text) throw new Error('Empty response received from LLM.');
  if (typeof text === 'object') return text;

  let cleaned = text
    .replace(/^```[a-z]*\n?/im, '')
    .replace(/\n?```$/im, '')
    .trim();

  const firstCurly = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');
  let startIdx = -1;

  if (firstCurly !== -1 && firstBracket !== -1) {
    startIdx = Math.min(firstCurly, firstBracket);
  } else if (firstCurly !== -1) {
    startIdx = firstCurly;
  } else if (firstBracket !== -1) {
    startIdx = firstBracket;
  }

  if (startIdx !== -1) {
    const endCurly = cleaned.lastIndexOf('}');
    const endBracket = cleaned.lastIndexOf(']');
    const endIdx = Math.max(endCurly, endBracket);

    if (endIdx > startIdx) {
      cleaned = cleaned.substring(startIdx, endIdx + 1);
    }
  }

  cleaned = cleaned
    .replace(/,\s*([\]}])/g, '$1')
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, (match) => {
      if (match === '\n' || match === '\r' || match === '\t') return match;
      return '';
    });

  try {
    return JSON.parse(cleaned);
  } catch (parseErr) {
    try {
      const sanitized = cleaned
        .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
        .replace(/'/g, '"');
      return JSON.parse(sanitized);
    } catch {
      throw new Error(`LLM output format error: ${parseErr.message}`);
    }
  }
}

const GROQ_FALLBACK_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'llama-3.3-70b-specdec',
  'llama-3.1-70b-versatile',
];

const extractWithGroq = async (rawText, apiKey, preferredModel) => {
  const modelsToTry = [
    preferredModel,
    ...GROQ_FALLBACK_MODELS.filter((m) => m !== preferredModel),
  ].filter(Boolean);

  let lastError = null;

  for (const modelCandidate of modelsToTry) {
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: modelCandidate,
          messages: [
            { role: 'system', content: 'You are a JSON-only extraction assistant. Return valid JSON only.' },
            { role: 'user', content: SCHEMA_PROMPT + rawText },
          ],
          temperature: 0.1,
          max_tokens: 3000,
          response_format: { type: 'json_object' },
        }),
      });

      const data = await response.json();
      if (data.error) {
        const msg = data.error.message || (typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
        if (msg.includes('does not exist') || msg.includes('not have access') || msg.includes('decommissioned') || msg.includes('Rate limit')) {
          lastError = new Error(msg);
          continue;
        }
        throw new Error(`Groq API Error: ${msg}`);
      }

      return cleanAndParseJSON(data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '');
    } catch (err) {
      if (err.message?.includes('does not exist') || err.message?.includes('not have access') || err.message?.includes('decommissioned') || err.message?.includes('Rate limit')) {
        lastError = err;
        continue;
      }
      throw err;
    }
  }

  throw new Error(`Groq API Error: ${lastError ? lastError.message : 'All model attempts failed.'}`);
};

const extractWithOpenAI = async (rawText, apiKey, model) => {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: model || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are a JSON-only extraction assistant. Return only valid JSON.' },
        { role: 'user', content: SCHEMA_PROMPT + rawText },
      ],
      temperature: 0.1,
      max_tokens: 3000,
    }),
  });
  const data = await response.json();
  if (data.error) {
    const msg = data.error.message || (typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
    throw new Error(`OpenAI Error: ${msg}`);
  }
  return cleanAndParseJSON(data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '');
};

const extractWithOpenRouter = async (rawText, apiKey, model) => {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: model || 'meta-llama/llama-3.3-70b-instruct',
      messages: [
        { role: 'system', content: 'You are a JSON-only extraction assistant. Return only valid JSON.' },
        { role: 'user', content: SCHEMA_PROMPT + rawText },
      ],
      temperature: 0.1,
    }),
  });
  const data = await response.json();
  if (data.error) {
    const msg = data.error.message || (typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
    throw new Error(`OpenRouter Error: ${msg}`);
  }
  return cleanAndParseJSON(data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '');
};

const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
];

const extractWithGemini = async (rawText, apiKey, model) => {
  const modelsToTry = [
    model,
    ...GEMINI_FALLBACK_MODELS.filter((m) => m !== model),
  ].filter(Boolean);

  const systemInstruction = 'You are a JSON-only extraction assistant. Return only valid JSON that matches the schema. No markdown, no explanations.';
  let lastError = null;

  for (const selectedModel of modelsToTry) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [
          {
            role: 'user',
            parts: [{ text: SCHEMA_PROMPT + rawText }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 3000,
          responseMimeType: 'application/json',
        },
      }),
    });

    const data = await response.json();
    if (data.error) {
      const msg = data.error.message || (typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
      if (msg.includes('not found') || msg.includes('not supported') || msg.includes('does not exist')) {
        lastError = new Error(msg);
        continue;
      }
      throw new Error(`Google Gemini Error: ${msg}`);
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return cleanAndParseJSON(text);
  }

  throw new Error(`Google Gemini Error: ${lastError ? lastError.message : 'All model attempts failed.'}`);
};

const extractWithAnthropic = async (rawText, apiKey, model) => {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: model || 'claude-3-5-haiku-latest',
      max_tokens: 4096,
      messages: [{ role: 'user', content: SCHEMA_PROMPT + rawText + '\n\nReturn ONLY valid JSON.' }],
    }),
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error.message);
  const text = data.content?.[0]?.text || '';
  return cleanAndParseJSON(text);
};

const extractWithOpenAICompatible = async (rawText, apiKey, model, providerName = '', customBaseUrl = '') => {
  let baseUrl = 'https://api.groq.com/openai/v1/chat/completions';
  if (customBaseUrl) {
    baseUrl = customBaseUrl.endsWith('/chat/completions')
      ? customBaseUrl
      : customBaseUrl.replace(/\/+$/, '') + '/chat/completions';
  } else if (providerName.includes('together')) baseUrl = 'https://api.together.xyz/v1/chat/completions';
  else if (providerName.includes('deepseek')) baseUrl = 'https://api.deepseek.com/chat/completions';
  else if (providerName.includes('mistral')) baseUrl = 'https://api.mistral.ai/v1/chat/completions';
  else if (providerName.includes('perplexity')) baseUrl = 'https://api.perplexity.ai/chat/completions';
  else if (providerName.includes('ollama')) baseUrl = 'http://localhost:11434/v1/chat/completions';
  else if (providerName.includes('openrouter')) baseUrl = 'https://openrouter.ai/api/v1/chat/completions';

  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: apiKey ? `Bearer ${apiKey}` : undefined,
    },
    body: JSON.stringify({
      model: model || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are a JSON-only extraction assistant. Return only valid JSON.' },
        { role: 'user', content: SCHEMA_PROMPT + rawText },
      ],
      temperature: 0.1,
    }),
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error.message || (typeof data.error === 'string' ? data.error : JSON.stringify(data.error)));
  const content = data.choices?.[0]?.message?.content || '';
  return cleanAndParseJSON(content);
};

const getMockExtraction = (rawText) => {
  const now = new Date();
  now.setDate(now.getDate() + 7);
  return {
    company: 'TCS Limited',
    role: 'Software Engineer',
    ctc: '7 LPA',
    stipend: null,
    ppo: null,
    durationMonths: null,
    employmentType: 'placement',
    location: 'Pune / Hybrid',
    bond: { required: true, durationMonths: 12, breachAmount: 50000 },
    eligibility: {
      minTenthPercent: 60,
      minTwelfthPercent: 60,
      minCGPA: 7.0,
      backlogAllowed: false,
      allowedBranches: ['CS', 'IT', 'CS AI-ML'],
      rawText: 'Min 7.0 CGPA, No active backlogs, 60% in 10th and 12th, Branches: CS/IT/AI-ML',
    },
    links: [
      { label: 'TCS iON Application Portal', url: 'https://careers.tcs.com' },
      { label: 'College TPO Registration', url: 'https://tpo.pccoe.edu.in' },
    ],
    applicationNo: null,
    contactPerson: { name: 'TPO Office', phone: 'tpo@pccoe.edu.in' },
    deadline: now.toISOString(),
    pipelineStages: ['Applied', 'OA', 'Tech Interview', 'HR', 'Offer'],
    notes: 'Demo extraction — paste a real placement email and configure your LLM API key in Settings.',
    confidenceFlags: { ctc: false, stipend: false, ppo: false, deadline: true, eligibility: false, links: false },
    sections: [
      {
        name: '1. General & Job Details',
        fields: [
          { id: 'company', label: 'Company Name', value: 'TCS Limited', fieldType: 'short_text', hidden: false },
          { id: 'role', label: 'Role / Profile', value: 'Software Engineer', fieldType: 'short_text', hidden: false },
          { id: 'ctc', label: 'CTC / Package', value: '7 LPA', fieldType: 'short_text', hidden: false },
          { id: 'stipend', label: 'Internship Stipend', value: '', fieldType: 'short_text', hidden: false },
          { id: 'ppo', label: 'PPO Package', value: '', fieldType: 'short_text', hidden: false },
          { id: 'durationMonths', label: 'Internship Duration', value: '', fieldType: 'short_text', hidden: false },
          { id: 'employmentType', label: 'Employment Type', value: 'placement', fieldType: 'select', options: ['placement', 'internship', 'internship+ppo', 'off-campus'], hidden: false },
          { id: 'location', label: 'Work Location', value: 'Pune / Hybrid', fieldType: 'short_text', hidden: false },
          { id: 'deadline', label: 'Application Deadline', value: now.toISOString().slice(0, 16), fieldType: 'datetime-local', hidden: false },
          { id: 'applicationNo', label: 'Application / Registration ID', value: '', fieldType: 'short_text', hidden: false },
        ],
      },
      {
        name: '2. Eligibility Criteria',
        fields: [
          { id: 'majorBranch', label: 'Allowed Branches', value: 'CS, IT, CS AI-ML', fieldType: 'short_text', hidden: false },
          { id: 'minCGPA', label: 'Min CGPA', value: '7.0', fieldType: 'short_text', hidden: false },
          { id: 'minTenthPercent', label: 'Min 10th %', value: '60', fieldType: 'short_text', hidden: false },
          { id: 'minTwelfthPercent', label: 'Min 12th % / Diploma %', value: '60', fieldType: 'short_text', hidden: false },
          { id: 'backlogAllowed', label: 'Active Backlogs Allowed', value: 'No', fieldType: 'select', options: ['No', 'Yes'], hidden: false },
          { id: 'passoutYear', label: 'Passout Year', value: '2026', fieldType: 'short_text', hidden: false },
        ],
      },
      {
        name: '3. Bond & Legal Details',
        fields: [
          { id: 'bondRequired', label: 'Service Bond Required', value: 'Yes', fieldType: 'select', options: ['No', 'Yes'], hidden: false },
          { id: 'bondDuration', label: 'Bond Duration (Months)', value: '12', fieldType: 'short_text', hidden: false },
          { id: 'bondPenalty', label: 'Breach Penalty Amount', value: '50000', fieldType: 'short_text', hidden: false },
        ],
      },
      {
        name: '4. Contact & HR Details',
        fields: [
          { id: 'hrName', label: 'Contact Person / HR Name', value: 'TPO Office', fieldType: 'short_text', hidden: false },
          { id: 'hrPhone', label: 'HR Phone / Email', value: 'tpo@pccoe.edu.in', fieldType: 'short_text', hidden: false },
        ],
      },
    ],
    suggestions: [
      { section: '1. General & Job Details', label: 'Interview Mode', placeholder: 'Online / Offline / Hybrid', reason: 'Helps you prepare the right environment for the interview.' },
      { section: '1. General & Job Details', label: 'Joining Date / Batch', placeholder: 'July 2027', reason: 'Useful to know when you would start if selected.' },
      { section: '2. Eligibility Criteria', label: 'Gender Restriction', placeholder: 'All / Male only / Female only', reason: 'Some companies have gender-specific drives.' },
      { section: '2. Eligibility Criteria', label: 'Number of Active KTs Allowed', placeholder: '0', reason: 'Many companies have a strict zero-KT policy not always mentioned.' },
      { section: '3. Bond & Legal Details', label: 'Training / Probation Period', placeholder: '6 months', reason: 'Training period may affect your start salary or bond terms.' },
      { section: '4. Contact & HR Details', label: 'Drive Venue / Address', placeholder: 'PCCOE, Ravet', reason: 'For offline drives, having the venue saved helps with planning.' },
      { section: '1. General & Job Details', label: 'Selection Process Overview', placeholder: 'OA → Tech Interview → HR', reason: 'Knowing rounds in advance helps you prepare strategically.' },
    ],
  };
};

const UPDATE_SCHEMA_PROMPT = `You are a placement opportunity update assistant. You are given an existing record of custom fields and deadline for a placement opportunity, plus a NEW follow-up email (e.g. announcing test dates, interview venue, dress code, slot timing, exam link, etc.).

CRITICAL RULE - DATES: Indian placement emails write dates as DD-MM-YYYY (day first), NOT MM-DD-YYYY. For example "06-08-2026" means 6th August 2026, NOT June 8. Always convert any new event/test date or deadline to ISO 8601 "YYYY-MM-DDTHH:mm:ss".

Your goal:
1. Update existing field values if the follow-up email gives updated or more accurate information.
2. Extract any NEW fields mentioned in the follow-up email (such as Test Date, Exam Venue, Slot Time, Meeting Link, Instructions) and place them in the appropriate section.
3. If a new Test Date, Deadline, or Event Date is mentioned in the email, extract it as an ISO 8601 date string for "updatedDeadline".
4. Provide a list of "changesSummary" strings describing what was added or updated.

Return ONLY a valid JSON object matching this schema:
{
  "updatedDeadline": "ISO 8601 date string | null (application closing deadline)",
  "updatedTestDate": "ISO 8601 date string | null (if OA / assessment test date is announced or updated)",
  "updatedDriveDate": "ISO 8601 date string | null (if campus placement drive date is announced)",
  "updatedInterviewDate": "ISO 8601 date string | null (if interview / round 2 date is announced)",
  "shortlistInfo": "string | null (brief summary of shortlist, e.g. 'Round 1 results declared - 14 students shortlisted for Technical Interview' or specific instructions)",
  "newStatus": "oa | interview | offer | null (if email indicates progression to OA or Interview stage)",
  "updatedCustomFields": [
    {
      "id": "string",
      "section": "string",
      "label": "string",
      "value": "string",
      "fieldType": "short_text | select | datetime-local",
      "hidden": false
    }
  ],
  "changesSummary": [
    "string — e.g. 'Updated Placement Drive Date to 25 Aug 2026'",
    "string — e.g. 'Shortlisted 14 students for Round 2 Interview'",
    "string — e.g. 'Added field Test Venue: PCCOE Lab 3 in 1. General & Job Details'"
  ]
}

EXISTING FIELDS & DEADLINE:
`;

const updateExtraction = async (rawText, existingCustomFields = [], existingDeadline = null, userSettings = {}) => {
  let provider = (userSettings?.llmProvider || 'groq').toLowerCase().trim();
  // Decrypt apiKey — it may be stored encrypted in DB or plain-text from client
  const apiKey = safeDecrypt(userSettings?.llmApiKey);
  let model = userSettings?.llmModel;

  if (apiKey && apiKey.startsWith('gsk_') && provider !== 'groq') provider = 'groq';
  else if (apiKey && apiKey.startsWith('sk-or-') && provider !== 'openrouter') provider = 'openrouter';

  const contextPrompt = UPDATE_SCHEMA_PROMPT + JSON.stringify({ existingDeadline, existingCustomFields }, null, 2) + '\n\nNEW FOLLOW-UP EMAIL:\n' + rawText;

  if (!isLocalLlm(provider, userSettings?.llmBaseUrl) && (!apiKey || apiKey === 'your_llm_api_key_here')) {
    const err = new Error('AI API Key is missing. Please configure your LLM API Key in Settings.');
    err.isKeyMissing = true;
    err.keyType = 'AI';
    throw err;
  }

  let result;
  if (provider === 'groq') {
    result = await extractUpdateWithGroq(contextPrompt, apiKey, model || 'openai/gpt-oss-120b');
  } else if (provider === 'openai') {
    result = await extractUpdateWithOpenAI(contextPrompt, apiKey, model || 'gpt-4o-mini');
  } else if (provider === 'openrouter') {
    result = await extractUpdateWithOpenRouter(contextPrompt, apiKey, model || 'meta-llama/llama-3.3-70b-instruct');
  } else {
    result = await extractWithOpenAICompatible(contextPrompt, apiKey, model || 'gpt-4o-mini', provider, userSettings?.llmBaseUrl);
  }

  return result;
};

const extractUpdateWithGroq = async (prompt, apiKey, model) => {
  const modelsToTry = [
    model,
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b',
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant',
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  let lastError = null;

  for (const candidate of modelsToTry) {
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: candidate,
          messages: [
            { role: 'system', content: 'You are a JSON-only opportunity update assistant. Return only valid JSON.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.1,
          response_format: { type: 'json_object' },
        }),
      });

      const data = await response.json();
      if (data.error) {
        const msg = data.error.message || JSON.stringify(data.error);
        if (msg.includes('does not exist') || msg.includes('not have access') || msg.includes('decommissioned') || msg.includes('Rate limit')) {
          lastError = new Error(msg);
          continue;
        }
        throw new Error(msg);
      }

      return cleanAndParseJSON(data.choices?.[0]?.message?.content || '');
    } catch (err) {
      if (err.message?.includes('does not exist') || err.message?.includes('not have access') || err.message?.includes('decommissioned') || err.message?.includes('Rate limit')) {
        lastError = err;
        continue;
      }
      throw err;
    }
  }

  if (lastError) throw lastError;
};

const extractUpdateWithOpenAI = async (prompt, apiKey, model) => {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: model || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are a JSON-only opportunity update assistant. Return only valid JSON.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.1,
      response_format: { type: 'json_object' },
    }),
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));
  return cleanAndParseJSON(data.choices?.[0]?.message?.content || '');
};

const extractUpdateWithOpenRouter = async (prompt, apiKey, model) => {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: model || 'meta-llama/llama-3.3-70b-instruct',
      messages: [
        { role: 'system', content: 'You are a JSON-only opportunity update assistant. Return only valid JSON.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.1,
    }),
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));
  const content = data.choices?.[0]?.message?.content || '';
  return cleanAndParseJSON(content);
};

const getMockUpdateExtraction = (rawText, existingCustomFields = [], existingDeadline = null) => {
  const now = new Date();
  now.setDate(now.getDate() + 5);
  const updatedDeadline = now.toISOString();

  const updatedFields = [...existingCustomFields];
  
  updatedFields.push(
    { id: 'field_test_date_' + Date.now(), section: '1. General & Job Details', label: 'OA / Test Date', value: now.toLocaleString('en-IN'), fieldType: 'short_text', hidden: false },
    { id: 'field_test_venue_' + Date.now(), section: '1. General & Job Details', label: 'Test Venue / Platform', value: 'HackerRank Online Portal', fieldType: 'short_text', hidden: false }
  );

  return {
    updatedDeadline,
    updatedCustomFields: updatedFields,
    changesSummary: [
      `Updated Test / Event Date to ${now.toLocaleDateString('en-IN')}`,
      `Added field 'OA / Test Date' in 1. General & Job Details`,
      `Added field 'Test Venue / Platform' in 1. General & Job Details`,
    ],
  };
};

module.exports = { extract, updateExtraction };
