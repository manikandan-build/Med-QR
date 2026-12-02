import {
  checkRateLimit,
  inspectFormFields,
  isAuthorizedAdminPair,
  logSecurityEvent,
  recordFailedAttempt,
  resetRateLimit,
} from '../security/firewall.js';

const PATIENTS_STORAGE_KEY = 'pep_patients_registry_v1';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/**
 * 5 realistic fictional Indian patient profiles pre-seeded into localStorage
 * on first load so the clinical prototype works immediately offline & on GitHub Pages.
 */
export const SEED_PATIENTS = [
  {
    id: 'PEP-1001',
    phone: '9840123451',
    password: 'arjun2025',
    fullName: 'Arjun Kumar',
    age: 34,
    dob: '1992-04-18',
    bloodGroup: 'O+',
    allergies: 'Penicillin (Severe Anaphylaxis), Cephalosporins (Cross-Reactivity)',
    medicalEmergencies: 'Type 1 Diabetes Mellitus — High Hypoglycemia Risk; Mild Exercise-Induced Asthma',
    currentMedications: 'Insulin Glargine 18 IU SC Nightly, Insulin Lispro PRN, Salbutamol Inhaler 100mcg',
    emergencyContact: 'Kavita Kumar (Spouse) — 9840199881',
    generalNotes: 'Carries glucose gel. Avoid beta-blockers if hypoglycemic masking suspected. Organ Donor: Yes.',
    securedHistory:
      'Confidential Clinical Record: Diagnosed with T1DM at age 14; 2023 ICU admission for DKA at Apollo Chennai (resolved). HbA1c 7.1% (Oct 2026). Mild background diabetic retinopathy (annual ophthalmology). Prior laparoscopic appendectomy (2016). No known substance dependency; anxiety managed conservatively without SSRIs.',
    createdAt: '2026-10-12T09:15:00.000Z',
  },
  {
    id: 'PEP-1002',
    phone: '9820456712',
    password: 'priya2025',
    fullName: 'Priya Sharma',
    age: 29,
    dob: '1997-08-25',
    bloodGroup: 'A+',
    allergies: 'Peanut & Tree Nut Anaphylaxis, Latex (Contact Urticaria)',
    medicalEmergencies: 'Severe Persistent Bronchial Asthma; History of Biphasic Anaphylaxis',
    currentMedications: 'Budesonide/Formoterol 200/6mcg BID, Montelukast 10mg OD, EpiPen 0.3mg Auto-Injector',
    emergencyContact: 'Rajesh Sharma (Father) — 9820456001',
    generalNotes: 'Use LATEX-FREE gloves and airway equipment strictly. EpiPen stored in right coat pocket.',
    securedHistory:
      'Confidential Clinical Record: Two emergency intubations for status asthmaticus (2019, 2022) at Lilavati Hospital Mumbai. IgE levels elevated (640 IU/mL). History of gestational hypertension during 2024 pregnancy (resolved postpartum). Strictly confidential reproductive health follow-up with Dr. Nair; no oral contraceptives due to migraine with aura.',
    createdAt: '2026-10-18T14:20:00.000Z',
  },
  {
    id: 'PEP-1003',
    phone: '9811789023',
    password: 'vikram2025',
    fullName: 'Vikram Singh',
    age: 58,
    dob: '1968-01-11',
    bloodGroup: 'B+',
    allergies: 'Sulfonamides / Sulfa Drugs (Stevens-Johnson Risk), Iodinated Contrast Dye',
    medicalEmergencies: 'Coronary Artery Disease (LAD Stent 2024), Paroxysmal Atrial Fibrillation, Dual-Chamber Pacemaker',
    currentMedications: 'Apixaban 5mg BID, Clopidogrel 75mg OD, Atorvastatin 40mg OD, Metoprolol Succinate 50mg OD',
    emergencyContact: 'Simran Kaur (Wife) — 9811789099',
    generalNotes: 'ANTICOAGULATED (Apixaban + Clopidogrel) — high bleed risk on trauma. MRI-conditional pacemaker (Medtronic Azure).',
    securedHistory:
      'Confidential Clinical Record: Inferior wall MI in March 2024 treated with PCI + DES to proximal LAD at Fortis Escorts Delhi. LVEF 48%. Pacemaker implanted Nov 2024 for sick sinus syndrome. Chronic Kidney Disease Stage 2 (eGFR 68) — pre-hydrate before any contrast imaging and use iso-osmolar non-ionic contrast with steroid prep. Advance directive on file: Full resuscitation.',
    createdAt: '2026-11-01T11:05:00.000Z',
  },
  {
    id: 'PEP-1004',
    phone: '9945332104',
    password: 'ananya2025',
    fullName: 'Ananya Nair',
    age: 24,
    dob: '2002-06-03',
    bloodGroup: 'AB-',
    allergies: 'NSAIDs / Ibuprofen (Severe Angioedema & Bronchospasm)',
    medicalEmergencies: 'Juvenile Myoclonic Epilepsy; Rare AB- Negative Blood Type',
    currentMedications: 'Levetiracetam 750mg BID, Folic Acid 5mg OD',
    emergencyContact: 'Meenakshi Nair (Mother) — 9945332900',
    generalNotes: 'DO NOT administer NSAIDs (use Paracetamol/Opioid alternatives if needed). Rare AB- blood group.',
    securedHistory:
      'Confidential Clinical Record: Generalized tonic-clonic seizure cluster in 2021 triggered by sleep deprivation; seizure-free for 30 months on Levetiracetam monotherapy. EEG (2025) showed mild 4Hz polyspike-wave discharges. History of moderate major depressive episode (2023) treated with CBT; currently stable and off antidepressants. Avoid tramadol/bupropion (lowers seizure threshold).',
    createdAt: '2026-11-10T16:40:00.000Z',
  },
  {
    id: 'PEP-1005',
    phone: '9765441205',
    password: 'rohan2025',
    fullName: 'Rohan Deshmukh',
    age: 46,
    dob: '1980-11-29',
    bloodGroup: 'O-',
    allergies: 'No Known Drug Allergies (NKDA)',
    medicalEmergencies: 'Hypertensive Urgency History; Stage 3 Chronic Kidney Disease; G6PD Deficiency',
    currentMedications: 'Amlodipine 10mg OD, Telmisartan 40mg OD, Sodium Bicarbonate 500mg BID',
    emergencyContact: 'Sneha Deshmukh (Spouse) — 9765441888',
    generalNotes: 'G6PD Deficient — strictly avoid primaquine, dapsone, methylene blue, and high-dose aspirin.',
    securedHistory:
      'Confidential Clinical Record: Autosomal dominant polycystic kidney disease (ADPKD) monitored at Ruby Hall Clinic Pune; baseline Creatinine 1.9 mg/dL, eGFR 41 mL/min. Renal biopsy declined; conservative nephrology care. Past episode of acute hemolysis in 2018 after antimalarial prophylaxis led to G6PD diagnosis. Hepatitis B vaccinated; HIV/HCV negative (2026 screening).',
    createdAt: '2026-11-20T08:30:00.000Z',
  },
];

/**
 * Ensures localStorage is pre-seeded with the 5 fictional patient profiles
 * and returns the current list of patients.
 */
export function getPatients() {
  try {
    const raw = localStorage.getItem(PATIENTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(SEED_PATIENTS));
      return [...SEED_PATIENTS];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(SEED_PATIENTS));
      return [...SEED_PATIENTS];
    }
    return parsed;
  } catch {
    return [...SEED_PATIENTS];
  }
}

export function getPatientById(patientId) {
  const patients = getPatients();
  return (
    patients.find(
      (p) => p.id.toLowerCase() === String(patientId || '').trim().toLowerCase()
    ) || null
  );
}

export function hasCriticalAllergy(allergiesText) {
  const text = String(allergiesText || '').trim().toLowerCase();
  if (!text) return false;
  return !(
    text === 'none' ||
    text === 'none known' ||
    text === 'nkda' ||
    text.includes('no known drug allergies') ||
    text.includes('no known allergies')
  );
}

/**
 * Registers a new patient profile after inspecting every field through the WAF.
 */
export function registerPatient(formData) {
  const fieldsToInspect = {
    phone: String(formData.phone || '').trim(),
    password: String(formData.password || ''),
    fullName: String(formData.fullName || '').trim(),
    age: String(formData.age || '').trim(),
    dob: String(formData.dob || '').trim(),
    bloodGroup: String(formData.bloodGroup || '').trim(),
    allergies: String(formData.allergies || '').trim(),
    medicalEmergencies: String(formData.medicalEmergencies || '').trim(),
    currentMedications: String(formData.currentMedications || '').trim(),
    emergencyContact: String(formData.emergencyContact || '').trim(),
    generalNotes: String(formData.generalNotes || '').trim(),
    securedHistory: String(formData.securedHistory || '').trim(),
  };

  const wafCheck = inspectFormFields(fieldsToInspect, {
    source: 'Patient Registration',
    identifier: fieldsToInspect.phone || 'new-registration',
  });

  if (wafCheck.blocked) {
    return {
      ok: false,
      blocked: true,
      error: `Security Alert: Firewall blocked ${wafCheck.attackType} in "${wafCheck.field}".`,
    };
  }

  if (!/^\d{10}$/.test(fieldsToInspect.phone)) {
    return {
      ok: false,
      error: 'Please enter a valid 10-digit registered phone number.',
    };
  }

  if (fieldsToInspect.password.length < 4) {
    return {
      ok: false,
      error: 'Password must be at least 4 characters long.',
    };
  }

  if (!fieldsToInspect.fullName) {
    return {
      ok: false,
      error: 'Full Name is required.',
    };
  }

  const numericAge = Number(fieldsToInspect.age);
  if (!Number.isFinite(numericAge) || numericAge < 0 || numericAge > 125) {
    return {
      ok: false,
      error: 'Please enter a valid patient age (0–125).',
    };
  }

  const patients = getPatients();
  if (patients.some((p) => p.phone === fieldsToInspect.phone)) {
    return {
      ok: false,
      error: 'A patient profile with this phone number already exists. Please use Login.',
    };
  }

  const nextNum =
    patients.reduce((max, p) => {
      const match = String(p.id).match(/PEP-(\d+)/i);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 1000) + 1;

  const newPatient = {
    id: `PEP-${nextNum}`,
    phone: fieldsToInspect.phone,
    password: fieldsToInspect.password,
    fullName: fieldsToInspect.fullName,
    age: numericAge,
    dob: fieldsToInspect.dob || 'Not Specified',
    bloodGroup: BLOOD_GROUPS.includes(fieldsToInspect.bloodGroup)
      ? fieldsToInspect.bloodGroup
      : 'O+',
    allergies: fieldsToInspect.allergies || 'No Known Drug Allergies (NKDA)',
    medicalEmergencies: fieldsToInspect.medicalEmergencies || 'None Reported',
    currentMedications: fieldsToInspect.currentMedications || 'None Reported',
    emergencyContact: fieldsToInspect.emergencyContact || 'Not Provided',
    generalNotes: fieldsToInspect.generalNotes || 'Standard emergency triage profile.',
    securedHistory:
      fieldsToInspect.securedHistory || 'No confidential clinical notes recorded at registration.',
    createdAt: new Date().toISOString(),
  };

  const updated = [...patients, newPatient];
  localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updated));

  logSecurityEvent({
    status: 'ALLOWED',
    attackType: 'New Patient Profile Created',
    severity: 'INFO',
    source: 'Patient Registration',
    identifier: newPatient.phone,
    details: `Registered ${newPatient.fullName} (${newPatient.id}) with QR profile.`,
  });

  return {
    ok: true,
    patient: newPatient,
  };
}

/**
 * Authenticates a patient via Phone + Password with WAF inspection and 5-attempt rate limit.
 */
export function authenticatePatient(phone, password) {
  const cleanPhone = String(phone || '').trim();
  const cleanPassword = String(password || '').trim();
  const rateKey = `patient-login:${cleanPhone || 'anonymous'}`;

  const wafCheck = inspectFormFields(
    { phone: cleanPhone, password: cleanPassword },
    { source: 'Patient Login', identifier: cleanPhone || 'login' }
  );

  if (wafCheck.blocked) {
    return {
      ok: false,
      status: 'BLOCKED',
      error: `Security Alert: Firewall blocked ${wafCheck.attackType} in "${wafCheck.field}".`,
    };
  }

  const rateState = checkRateLimit(rateKey);
  if (!rateState.allowed) {
    return {
      ok: false,
      status: 'LOCKOUT',
      rateLimit: rateState,
      error: `Too many failed login attempts. Locked for ${rateState.remainingSeconds}s.`,
    };
  }

  const patients = getPatients();
  const matched = patients.find(
    (p) => p.phone === cleanPhone && p.password === cleanPassword
  );

  if (!matched) {
    const nextRate = recordFailedAttempt(rateKey, 'Patient Login');
    return {
      ok: false,
      status: nextRate.locked ? 'LOCKOUT' : 'BLOCKED',
      rateLimit: nextRate,
      error: nextRate.locked
        ? `Security Lockout: Account locked for ${nextRate.remainingSeconds}s after 5 failed attempts.`
        : `Invalid phone number or password. ${nextRate.remainingAttempts} attempt(s) remaining.`,
    };
  }

  resetRateLimit(rateKey);
  logSecurityEvent({
    status: 'ALLOWED',
    attackType: 'Patient Portal Login',
    severity: 'INFO',
    source: 'Patient Login',
    identifier: matched.phone,
    details: `${matched.fullName} (${matched.id}) signed in.`,
  });

  return {
    ok: true,
    status: 'ALLOWED',
    patient: matched,
  };
}

/**
 * Unlocks a patient's Secured Medical History using either:
 *   (a) that patient's Phone Number + Password, OR
 *   (b) any of the 3 authorized Admin/Doctor credentials.
 * Protected by WAF inspection + 5-attempt rate limit.
 */
export function unlockPatientSecuredHistory(patient, phone, password) {
  const cleanPhone = String(phone || '').trim();
  const cleanPassword = String(password || '').trim();
  const rateKey = `secured-unlock:${patient?.id || 'unknown'}`;

  const wafCheck = inspectFormFields(
    { phone: cleanPhone, password: cleanPassword },
    { source: `Secured History Unlock (${patient?.id || 'PEP'})`, identifier: cleanPhone || 'unlock' }
  );

  if (wafCheck.blocked) {
    return {
      ok: false,
      status: 'BLOCKED',
      error: `Security Alert: Firewall blocked ${wafCheck.attackType} in "${wafCheck.field}".`,
    };
  }

  const rateState = checkRateLimit(rateKey);
  if (!rateState.allowed) {
    return {
      ok: false,
      status: 'LOCKOUT',
      rateLimit: rateState,
      error: `Secured History temporarily locked. Try again in ${rateState.remainingSeconds}s.`,
    };
  }

  // Check if authorized Admin/Doctor
  const adminMatch = isAuthorizedAdminPair(cleanPhone, cleanPassword);
  if (adminMatch) {
    resetRateLimit(rateKey);
    logSecurityEvent({
      status: 'ALLOWED',
      attackType: 'Admin Secured History Access',
      severity: 'INFO',
      source: `QR Profile ${patient.id}`,
      identifier: adminMatch.phone,
      details: `${adminMatch.name} unlocked Secured History for ${patient.fullName} (${patient.id}).`,
    });

    return {
      ok: true,
      unlockedBy: 'admin',
      actorName: `${adminMatch.name} (${adminMatch.role})`,
    };
  }

  // Check if the patient themselves
  if (patient && patient.phone === cleanPhone && patient.password === cleanPassword) {
    resetRateLimit(rateKey);
    logSecurityEvent({
      status: 'ALLOWED',
      attackType: 'Patient Secured History Access',
      severity: 'INFO',
      source: `QR Profile ${patient.id}`,
      identifier: patient.phone,
      details: `${patient.fullName} unlocked own Secured History.`,
    });

    return {
      ok: true,
      unlockedBy: 'patient',
      actorName: `${patient.fullName} (Verified Patient)`,
    };
  }

  const nextRate = recordFailedAttempt(rateKey, `Secured History (${patient?.id || 'PEP'})`);
  return {
    ok: false,
    status: nextRate.locked ? 'LOCKOUT' : 'BLOCKED',
    rateLimit: nextRate,
    error: nextRate.locked
      ? `Security Lockout: Too many failed unlock attempts. Locked for ${nextRate.remainingSeconds}s.`
      : `Invalid patient or physician credentials. ${nextRate.remainingAttempts} attempt(s) remaining.`,
  };
}

/**
 * Generates the exact scannable Hash URL pointing to #/patient/<id>
 * Works seamlessly on GitHub Pages subpaths and localhost.
 */
export function buildPatientQrUrl(patientId) {
  if (typeof window === 'undefined') {
    return `#/patient/${patientId}`;
  }
  const baseUrl = window.location.href.split('#')[0];
  return `${baseUrl}#/patient/${patientId}`;
}
