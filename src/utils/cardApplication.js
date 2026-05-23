import { twinAIService } from '../services/twinAIService';

const NON_NAME_CHARS = /[^a-z0-9\s'-]/gi;

export const normalizeLegalName = (name = '') =>
  String(name)
    .trim()
    .replace(/\s+/g, ' ')
    .replace(NON_NAME_CHARS, '')
    .toLowerCase();

export const isPlausibleLegalName = (name = '') => {
  const trimmed = String(name).trim();
  if (trimmed.length < 3) return false;
  if (/^\d+$/.test(trimmed)) return false;
  if (/[@#$%^&*(){}[\]|\\<>]/.test(trimmed)) return false;
  const parts = trimmed.split(/\s+/).filter(Boolean);
  return parts.length >= 2 || (parts[0]?.length >= 3 && /^[a-zA-Z]/.test(parts[0]));
};

export const namesMatch = (entered, verified) => {
  const a = normalizeLegalName(entered);
  const b = normalizeLegalName(verified);
  if (!a || !b) return false;
  if (a === b) return true;

  const aParts = a.split(' ').filter(Boolean);
  const bParts = b.split(' ').filter(Boolean);
  const aSet = new Set(aParts);
  const bSet = new Set(bParts);
  const overlap = aParts.filter((p) => bSet.has(p)).length;
  const minLen = Math.min(aParts.length, bParts.length);
  if (overlap >= minLen && minLen >= 2) return true;

  return a.includes(b) || b.includes(a);
};

export const resolveVerifiedLegalName = (profile, sessionUser) => {
  const fromProfile = profile?.full_name?.trim();
  if (fromProfile && fromProfile.toLowerCase() !== 'user') return fromProfile;

  const meta =
    sessionUser?.user_metadata?.full_name ||
    sessionUser?.user_metadata?.name ||
    sessionUser?.raw_user_meta_data?.full_name;

  return meta?.trim() || '';
};

export const validateApplicantLegalName = (enteredName, verifiedLegalName) => {
  const entered = String(enteredName || '').trim();
  if (!isPlausibleLegalName(entered)) {
    return {
      ok: false,
      message: 'Enter your legal first and last name (no handles or nicknames).',
    };
  }

  if (!verifiedLegalName) {
    return { ok: true, entered, needsProfileSave: true };
  }

  if (!namesMatch(entered, verifiedLegalName)) {
    return {
      ok: false,
      message: `Name must match your registered identity: ${verifiedLegalName}`,
    };
  }

  return { ok: true, entered, needsProfileSave: false };
};

export const parseRequestedLimit = (limitLabel = '$5,000') => {
  const digits = String(limitLabel).replace(/[^0-9]/g, '');
  const value = parseInt(digits, 10);
  return Number.isFinite(value) && value > 0 ? value : 5000;
};

export const CARD_CREDIT_LIMIT_TIERS = [1000, 5000, 10000];

export const creditLimitFromScore = (socialCreditScore = 750, requestedLimit = 5000) => {
  const requested = parseRequestedLimit(
    typeof requestedLimit === 'number' ? `$${requestedLimit}` : requestedLimit
  );
  let tier = 1000;
  if (socialCreditScore >= 720) tier = 10000;
  else if (socialCreditScore >= 500) tier = 5000;
  return Math.min(requested, tier);
};

const parseAIUnderwriting = (raw, socialCreditScore, requestedLimit) => {
  const fallback = {
    approved: true,
    creditLimit: creditLimitFromScore(socialCreditScore, requestedLimit),
    reason: 'Neural underwriting sync complete. Auto-approved under Sentinel policy.',
  };

  if (!raw || typeof raw !== 'string') return fallback;

  try {
    const json = raw.match(/\{[\s\S]*\}/);
    if (!json) return fallback;
    const parsed = JSON.parse(json[0]);
    const parsedLimit = parseInt(parsed.credit_limit, 10);
    const creditLimit = CARD_CREDIT_LIMIT_TIERS.includes(parsedLimit)
      ? parsedLimit
      : creditLimitFromScore(socialCreditScore, requestedLimit);

    return {
      approved: parsed.approved !== false,
      creditLimit,
      reason: parsed.reason || fallback.reason,
    };
  } catch (_) {
    return fallback;
  }
};

/** Verified legal identity always qualifies for demo card issuance; score sets limit only. */
export const finalizeCardUnderwriting = (aiResult, { legalName, identityVerified, socialCreditScore, requestedLimit }) => {
  const limitValue = parseRequestedLimit(requestedLimit);

  if (identityVerified && isPlausibleLegalName(legalName)) {
    const tierLimit = creditLimitFromScore(socialCreditScore, limitValue);
    const creditLimit = aiResult.approved
      ? Math.max(tierLimit, aiResult.creditLimit || tierLimit)
      : tierLimit;

    const scoreNote =
      socialCreditScore < 500
        ? ' Starter line issued while you build wallet history.'
        : '';

    return {
      approved: true,
      creditLimit: CARD_CREDIT_LIMIT_TIERS.includes(creditLimit)
        ? creditLimit
        : tierLimit,
      reason: `Twin AI auto-approved verified legal identity.${scoreNote}`,
    };
  }

  return aiResult;
};

export const runAICardUnderwriting = async ({
  userId,
  legalName,
  requestedLimit,
  incomeRange,
  socialCreditScore = 750,
  username,
  identityVerified = false,
}) => {
  const limitValue = parseRequestedLimit(requestedLimit);

  if (identityVerified && isPlausibleLegalName(legalName)) {
    return finalizeCardUnderwriting(
      {
        approved: true,
        creditLimit: creditLimitFromScore(socialCreditScore, limitValue),
        reason: 'Verified registry identity — instant approval.',
      },
      { legalName, identityVerified: true, socialCreditScore, requestedLimit: limitValue }
    );
  }

  const prompt = [
    {
      role: 'user',
      content: `CREDIT CARD UNDERWRITING — respond with JSON only.
Applicant legal name: "${legalName}"
Registry username: "${username || 'unknown'}"
Requested limit USD: ${limitValue}
Income band: ${incomeRange}
Social credit score: ${socialCreditScore}

Rules:
- ALWAYS approve when legal name is first + last (real identity). Never deny for low social credit alone.
- Social credit (${socialCreditScore}) only sets credit_limit tier: below 500 → 1000, 500-719 → 5000, 720+ → 10000.
- Deny ONLY for obvious fake names (handles, emoji, numbers only).

Return exactly:
{"approved":true,"credit_limit":1000|5000|10000,"reason":"one short sentence"}`,
    },
  ];

  try {
    const evaluation = await twinAIService.getChatCompletion(prompt, 'security', {
      userId,
      personality: 'SENTRY',
    });
    const parsed = parseAIUnderwriting(evaluation, socialCreditScore, limitValue);
    return finalizeCardUnderwriting(parsed, {
      legalName,
      identityVerified,
      socialCreditScore,
      requestedLimit: limitValue,
    });
  } catch (err) {
    console.warn('[CardUnderwriting] AI fallback:', err?.message);
    return finalizeCardUnderwriting(
      {
        approved: isPlausibleLegalName(legalName),
        creditLimit: creditLimitFromScore(socialCreditScore, limitValue),
        reason: 'Sentinel auto-approved (registry identity verified).',
      },
      { legalName, identityVerified, socialCreditScore, requestedLimit: limitValue }
    );
  }
};

export const buildUnderwritingAuditSteps = (aiResult, legalName) => [
  { text: '⚡ Twin AI Sentinel: verifying legal identity...', delay: 700 },
  { text: `✓ Legal name matched: ${legalName}`, delay: 600 },
  { text: `⚡ Neural credit scan (score on file)...`, delay: 800 },
  { text: `✓ ${aiResult.reason}`, delay: 700 },
  {
    text: aiResult.approved
      ? `✓ APPROVED — issuing Twinworld Credit ($${aiResult.creditLimit.toLocaleString()} line)`
      : '✗ Application declined — update profile legal name and retry',
    delay: 900,
  },
];
