/**
 * ============================================================================
 * EmergencyMed QR — Dedicated Client-Side Web Application Firewall (WAF)
 * File: src/security/firewall.js
 * ============================================================================
 * Provides payload inspection (XSS & SQLi filtering), brute-force rate limiting
 * with timed lockouts, strict Admin credential verification, and persistent
 * security audit logging in localStorage.
 */

const FIREWALL_LOGS_KEY = 'pep_firewall_logs_v1';
const RATE_LIMIT_KEY = 'pep_rate_limits_v1';

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_SECONDS = 60;
const MAX_STORED_LOGS = 200;

/**
 * Hardcoded Authorized Admin / Attending Physician Credentials.
 * Strictly restricted to these 3 Phone Number | Password pairs.
 */
const AUTHORIZED_ADMINS = [
  {
    phone: '8668007876',
    password: '26122008',
    name: 'Dr. Karthik Subramanian',
    role: 'Chief Emergency Officer',
  },
  {
    phone: '9345044154',
    password: '16122008',
    name: 'Dr. Meera Krishnan',
    role: 'Senior Trauma Specialist',
  },
  {
    phone: '9345042371',
    password: '09072009',
    name: 'Dr. Aditya Verma',
    role: 'Attending Triage Physician',
  },
];

/**
 * WAF Signature Ruleset:
 * Detects Cross-Site Scripting (XSS) and SQL Injection (SQLi) vectors.
 */
const WAF_SIGNATURES = [
  // Cross-Site Scripting (XSS) Signatures
  {
    id: 'WAF-XSS-001',
    attackType: 'XSS Injection (<script>)',
    category: 'XSS',
    severity: 'CRITICAL',
    regex: /<\s*\/?\s*script\b[^>]*>/i,
  },
  {
    id: 'WAF-XSS-002',
    attackType: 'XSS Injection (Inline Event Handler)',
    category: 'XSS',
    severity: 'CRITICAL',
    regex: /\bon(error|load|click|mouseover|focus|blur|submit|input)\s*=/i,
  },
  {
    id: 'WAF-XSS-003',
    attackType: 'XSS Injection (javascript: URI)',
    category: 'XSS',
    severity: 'CRITICAL',
    regex: /javascript\s*:/i,
  },
  {
    id: 'WAF-XSS-004',
    attackType: 'XSS Injection (Embedded Tag / SVG)',
    category: 'XSS',
    severity: 'HIGH',
    regex: /<\s*(iframe|object|embed|svg)\b[^>]*>/i,
  },

  // SQL Injection (SQLi) Signatures
  {
    id: 'WAF-SQLI-001',
    attackType: 'SQL Injection (Tautology / OR 1=1)',
    category: 'SQLi',
    severity: 'CRITICAL',
    regex: /(?:\bOR\b|\bAND\b)\s+['"]?\d+['"]?\s*=\s*['"]?\d+['"]?|'\s*(?:OR|AND)\s+['"]?[a-z0-9_]+['"]?\s*=\s*['"]?[a-z0-9_]+['"]?/i,
  },
  {
    id: 'WAF-SQLI-002',
    attackType: 'SQL Injection (DROP TABLE)',
    category: 'SQLi',
    severity: 'CRITICAL',
    regex: /\bDROP\s+(?:TABLE|DATABASE|SCHEMA|INDEX)\b/i,
  },
  {
    id: 'WAF-SQLI-003',
    attackType: 'SQL Injection (UNION SELECT)',
    category: 'SQLi',
    severity: 'CRITICAL',
    regex: /\bUNION\s+(?:ALL\s+)?SELECT\b/i,
  },
  {
    id: 'WAF-SQLI-004',
    attackType: 'SQL Injection (Statement Stacking / Comment)',
    category: 'SQLi',
    severity: 'HIGH',
    regex: /(?:;\s*(?:SELECT|INSERT|UPDATE|DELETE|DROP|ALTER)\b|'\s*;\s*--)/i,
  },
];

function safeReadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

function generateEventId() {
  return `FW-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

/**
 * Persists an ALLOWED, BLOCKED, or LOCKOUT security audit event in localStorage.
 *
 * @param {Object} event
 * @param {'ALLOWED'|'BLOCKED'|'LOCKOUT'} event.status
 * @param {string} event.attackType
 * @param {'INFO'|'MEDIUM'|'HIGH'|'CRITICAL'} event.severity
 * @param {string} [event.source]
 * @param {string} [event.identifier]
 * @param {string} [event.details]
 * @returns {Object} The stored audit log record
 */
export function logSecurityEvent(event) {
  const existingLogs = getFirewallLogs();
  const entry = {
    id: generateEventId(),
    timestamp: new Date().toISOString(),
    status: event.status || 'ALLOWED',
    attackType: event.attackType || 'Routine Request',
    severity: event.severity || 'INFO',
    source: event.source || 'Application',
    identifier: event.identifier || 'anonymous',
    details: event.details || '',
  };

  const updated = [entry, ...existingLogs].slice(0, MAX_STORED_LOGS);
  safeWriteStorage(FIREWALL_LOGS_KEY, updated);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pep-firewall-updated', { detail: entry }));
  }

  return entry;
}

/**
 * Retrieves all persisted firewall audit logs (newest first).
 * Seeds an initial baseline audit event if none exist yet.
 *
 * @returns {Array<Object>}
 */
export function getFirewallLogs() {
  const logs = safeReadStorage(FIREWALL_LOGS_KEY, null);
  if (Array.isArray(logs)) {
    return logs;
  }

  const initialLog = [
    {
      id: 'FW-BOOT-INIT',
      timestamp: new Date().toISOString(),
      status: 'ALLOWED',
      attackType: 'WAF Engine Initialized',
      severity: 'INFO',
      source: 'Firewall Core',
      identifier: 'system',
      details: 'XSS/SQLi payload inspection and 5-attempt rate limiter active.',
    },
  ];
  safeWriteStorage(FIREWALL_LOGS_KEY, initialLog);
  return initialLog;
}

/**
 * Clears all firewall logs back to a fresh audit state.
 */
export function clearFirewallLogs() {
  const resetLog = [
    {
      id: generateEventId(),
      timestamp: new Date().toISOString(),
      status: 'ALLOWED',
      attackType: 'Audit Log Cleared by Admin',
      severity: 'INFO',
      source: 'Firewall Monitor',
      identifier: 'admin',
      details: 'Security audit trail reset.',
    },
  ];
  safeWriteStorage(FIREWALL_LOGS_KEY, resetLog);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pep-firewall-updated'));
  }
  return resetLog;
}

/**
 * Regex Web Application Firewall (WAF) filter.
 * Inspects user input for XSS (<script>, onerror=, javascript:) and
 * SQL injection (OR 1=1, DROP TABLE, UNION SELECT) patterns.
 *
 * @param {string} input - Raw string input from forms, logins, or search bars
 * @param {Object} [options]
 * @param {string} [options.source] - UI component or route name
 * @param {string} [options.field] - Field name being inspected
 * @param {string} [options.identifier] - User/phone identifier if available
 * @param {boolean} [options.skipLog] - Optional flag to suppress duplicate logging
 * @returns {{ safe: boolean, blocked: boolean, ruleId: string|null, attackType: string|null, severity: string, matchedText: string|null }}
 */
export function inspectPayload(input, options = {}) {
  if (input === null || input === undefined) {
    return {
      safe: true,
      blocked: false,
      ruleId: null,
      attackType: null,
      severity: 'INFO',
      matchedText: null,
    };
  }

  const normalized = String(input);
  if (!normalized.trim()) {
    return {
      safe: true,
      blocked: false,
      ruleId: null,
      attackType: null,
      severity: 'INFO',
      matchedText: null,
    };
  }

  for (const signature of WAF_SIGNATURES) {
    const match = normalized.match(signature.regex);
    if (match) {
      if (!options.skipLog) {
        logSecurityEvent({
          status: 'BLOCKED',
          attackType: signature.attackType,
          severity: signature.severity,
          source: options.source || 'Input Inspection',
          identifier: options.identifier || options.field || 'input',
          details: `Rule ${signature.id} blocked suspicious payload in "${options.field || 'field'}": ${normalized.slice(0, 80)}`,
        });
      }

      return {
        safe: false,
        blocked: true,
        ruleId: signature.id,
        attackType: signature.attackType,
        severity: signature.severity,
        matchedText: match[0],
      };
    }
  }

  return {
    safe: true,
    blocked: false,
    ruleId: null,
    attackType: null,
    severity: 'INFO',
    matchedText: null,
  };
}

/**
 * Convenience helper to inspect all string fields of a form payload object.
 *
 * @param {Record<string, any>} fields
 * @param {Object} [options]
 * @returns {{ safe: boolean, blocked: boolean, field?: string, attackType?: string, ruleId?: string, severity?: string }}
 */
export function inspectFormFields(fields, options = {}) {
  for (const [field, value] of Object.entries(fields || {})) {
    if (typeof value === 'string' && value.trim()) {
      const result = inspectPayload(value, {
        ...options,
        field,
      });
      if (result.blocked) {
        return {
          ...result,
          field,
        };
      }
    }
  }
  return { safe: true, blocked: false };
}

/**
 * Checks rate-limit state for a given identifier (e.g., "login:9876543210",
 * "admin:8668007876", or "unlock:PEP-1001").
 * Automatically clears expired lockouts once the countdown reaches 0.
 *
 * @param {string} identifier
 * @returns {{ allowed: boolean, locked: boolean, failedAttempts: number, remainingAttempts: number, remainingSeconds: number, lockedUntil: number|null }}
 */
export function checkRateLimit(identifier) {
  const key = String(identifier || 'default').trim().toLowerCase();
  const store = safeReadStorage(RATE_LIMIT_KEY, {});
  const record = store[key];

  if (!record) {
    return {
      allowed: true,
      locked: false,
      failedAttempts: 0,
      remainingAttempts: MAX_FAILED_ATTEMPTS,
      remainingSeconds: 0,
      lockedUntil: null,
    };
  }

  const now = Date.now();

  if (record.lockedUntil && now < record.lockedUntil) {
    const remainingSeconds = Math.ceil((record.lockedUntil - now) / 1000);
    return {
      allowed: false,
      locked: true,
      failedAttempts: record.failedAttempts,
      remainingAttempts: 0,
      remainingSeconds,
      lockedUntil: record.lockedUntil,
    };
  }

  // Lockout expired — reset record cleanly
  if (record.lockedUntil && now >= record.lockedUntil) {
    delete store[key];
    safeWriteStorage(RATE_LIMIT_KEY, store);
    return {
      allowed: true,
      locked: false,
      failedAttempts: 0,
      remainingAttempts: MAX_FAILED_ATTEMPTS,
      remainingSeconds: 0,
      lockedUntil: null,
    };
  }

  return {
    allowed: true,
    locked: false,
    failedAttempts: record.failedAttempts || 0,
    remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - (record.failedAttempts || 0)),
    remainingSeconds: 0,
    lockedUntil: null,
  };
}

/**
 * Records a failed authentication attempt for an identifier.
 * Triggers a timed LOCKOUT after 5 failed attempts.
 *
 * @param {string} identifier
 * @param {string} [source]
 * @returns {{ allowed: boolean, locked: boolean, failedAttempts: number, remainingAttempts: number, remainingSeconds: number, lockedUntil: number|null }}
 */
export function recordFailedAttempt(identifier, source = 'Authentication') {
  const key = String(identifier || 'default').trim().toLowerCase();
  const current = checkRateLimit(key);

  if (current.locked) {
    return current;
  }

  const store = safeReadStorage(RATE_LIMIT_KEY, {});
  const nextAttempts = (current.failedAttempts || 0) + 1;
  const now = Date.now();

  if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
    const lockedUntil = now + LOCKOUT_DURATION_SECONDS * 1000;
    store[key] = {
      failedAttempts: nextAttempts,
      lockedUntil,
      lastAttemptAt: now,
    };
    safeWriteStorage(RATE_LIMIT_KEY, store);

    logSecurityEvent({
      status: 'LOCKOUT',
      attackType: 'Brute-Force Threshold Exceeded (5/5)',
      severity: 'CRITICAL',
      source,
      identifier: key,
      details: `Identifier locked out for ${LOCKOUT_DURATION_SECONDS}s after ${nextAttempts} consecutive failed attempts.`,
    });

    return {
      allowed: false,
      locked: true,
      failedAttempts: nextAttempts,
      remainingAttempts: 0,
      remainingSeconds: LOCKOUT_DURATION_SECONDS,
      lockedUntil,
    };
  }

  store[key] = {
    failedAttempts: nextAttempts,
    lockedUntil: null,
    lastAttemptAt: now,
  };
  safeWriteStorage(RATE_LIMIT_KEY, store);

  logSecurityEvent({
    status: 'BLOCKED',
    attackType: 'Failed Authentication Attempt',
    severity: nextAttempts >= 3 ? 'HIGH' : 'MEDIUM',
    source,
    identifier: key,
    details: `Attempt ${nextAttempts}/${MAX_FAILED_ATTEMPTS} failed (${MAX_FAILED_ATTEMPTS - nextAttempts} remaining before lockout).`,
  });

  return {
    allowed: true,
    locked: false,
    failedAttempts: nextAttempts,
    remainingAttempts: MAX_FAILED_ATTEMPTS - nextAttempts,
    remainingSeconds: 0,
    lockedUntil: null,
  };
}

/**
 * Resets rate-limit failure counter after successful authentication.
 *
 * @param {string} identifier
 */
export function resetRateLimit(identifier) {
  const key = String(identifier || 'default').trim().toLowerCase();
  const store = safeReadStorage(RATE_LIMIT_KEY, {});
  if (store[key]) {
    delete store[key];
    safeWriteStorage(RATE_LIMIT_KEY, store);
  }
}

/**
 * Verifies whether a phone + password pair belongs to one of the 3 authorized
 * Admin/Doctor accounts. Enforces WAF payload inspection and 5-attempt lockout.
 *
 * @param {string} phone
 * @param {string} password
 * @param {Object} [options]
 * @param {string} [options.source]
 * @param {string} [options.rateLimitKey]
 * @returns {{ authorized: boolean, status: 'ALLOWED'|'BLOCKED'|'LOCKOUT', error?: string, admin?: Object, rateLimit?: Object }}
 */
export function verifyAdminAccess(phone, password, options = {}) {
  const cleanPhone = String(phone || '').trim();
  const cleanPassword = String(password || '').trim();
  const source = options.source || 'Admin Portal';
  const rateKey = options.rateLimitKey || `admin:${cleanPhone || 'portal'}`;

  // 1. Inspect payload for XSS or SQLi before evaluating credentials
  const wafCheck = inspectFormFields(
    { phone: cleanPhone, password: cleanPassword },
    { source, identifier: cleanPhone || 'admin-attempt' }
  );

  if (wafCheck.blocked) {
    return {
      authorized: false,
      status: 'BLOCKED',
      error: `Security Alert: Firewall blocked ${wafCheck.attackType} in ${wafCheck.field}.`,
      waf: wafCheck,
    };
  }

  // 2. Enforce rate limit
  const rateState = checkRateLimit(rateKey);
  if (!rateState.allowed) {
    return {
      authorized: false,
      status: 'LOCKOUT',
      error: `Too many failed attempts. Locked for ${rateState.remainingSeconds}s.`,
      rateLimit: rateState,
    };
  }

  // 3. Strictly match against the 3 authorized Admin credentials
  const matchedAdmin = AUTHORIZED_ADMINS.find(
    (admin) => admin.phone === cleanPhone && admin.password === cleanPassword
  );

  if (!matchedAdmin) {
    const nextRateState = recordFailedAttempt(rateKey, source);
    return {
      authorized: false,
      status: nextRateState.locked ? 'LOCKOUT' : 'BLOCKED',
      error: nextRateState.locked
        ? `Security Lockout: Too many failed attempts. Try again in ${nextRateState.remainingSeconds}s.`
        : 'Access denied. Invalid admin credentials.',
      rateLimit: nextRateState,
    };
  }

  resetRateLimit(rateKey);
  logSecurityEvent({
    status: 'ALLOWED',
    attackType: 'Authorized Admin Verification',
    severity: 'INFO',
    source,
    identifier: matchedAdmin.phone,
    details: `${matchedAdmin.name} (${matchedAdmin.role}) authenticated.`,
  });

  return {
    authorized: true,
    status: 'ALLOWED',
    admin: {
      phone: matchedAdmin.phone,
      name: matchedAdmin.name,
      role: matchedAdmin.role,
    },
  };
}

/**
 * Silent check helper (without logging/incrementing attempts) used when
 * checking whether a phone/password matches an Admin account alongside patient unlock.
 */
export function isAuthorizedAdminPair(phone, password) {
  const cleanPhone = String(phone || '').trim();
  const cleanPassword = String(password || '').trim();
  return AUTHORIZED_ADMINS.find(
    (admin) => admin.phone === cleanPhone && admin.password === cleanPassword
  ) || null;
}
