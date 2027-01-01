/**
 * formFieldPolicy.service.js
 * Determines whether a scanned form field is mandatory or optional,
 * and checks whether it is applicable to the candidate's academic background
 * (e.g., Diploma students without 12th/Degree marks).
 */

const DIPLOMA_NOT_APPLICABLE_PATTERNS = [
  /12th|twelfth|hsc|higher\s*secondary/i,
  /bachelor|b\.?tech|b\.?e\b|undergraduate\s*degree/i,
];

function isFieldMandatory(field = {}) {
  if (typeof field.required === 'boolean') return field.required;
  const label = String(field.label || '');
  return /\*\s*$/.test(label) || /\brequired\b/i.test(label);
}

function checkFieldApplicability(field = {}, profile = {}) {
  const mandatory = isFieldMandatory(field);
  const label = String(field.label || '');
  const streamOrBranch = `${profile.stream || ''} ${profile.branch || ''} ${profile.collegeName || ''}`.toLowerCase();
  const isDiplomaStudent =
    profile.educationTrack === 'diploma_dse' ||
    streamOrBranch.includes('diploma') ||
    (profile.twelfthPercent == null && (profile.fields || []).some((f) => /diploma/i.test(f.label || '') && f.value));

  let applicable = true;
  let applicabilityReason = mandatory ? 'Mandatory field on this form' : 'Optional field on this form';

  if (isDiplomaStudent && DIPLOMA_NOT_APPLICABLE_PATTERNS.some((rx) => rx.test(label))) {
    applicable = false;
    applicabilityReason = 'Diploma profile detected — you can mark this as N/A if you do not have this qualification.';
  }

  return {
    mandatory,
    applicable,
    applicabilityReason,
  };
}

module.exports = {
  isFieldMandatory,
  checkFieldApplicability,
};
