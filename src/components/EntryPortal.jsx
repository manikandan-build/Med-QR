import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  ExternalLink,
  Lock,
  LockOpen,
  LogIn,
  LogOut,
  Printer,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  authenticatePatient,
  BLOOD_GROUPS,
  buildPatientQrUrl,
  registerPatient,
} from '../data/patientsStore';
import {
  checkRateLimit,
  verifyAdminAccess,
} from '../security/firewall';
import AdminDashboard from './AdminDashboard';
import GeneralHistoryCard from './GeneralHistoryCard';

const INITIAL_REG_FORM = {
  phone: '',
  password: '',
  fullName: '',
  age: '',
  dob: '',
  bloodGroup: 'O+',
  allergies: '',
  medicalEmergencies: '',
  currentMedications: '',
  emergencyContact: '',
  generalNotes: '',
  securedHistory: '',
};

function PatientWelcomeView({ patient, onLogout, onOpenProfile }) {
  const [copied, setCopied] = useState(false);
  const [showSecured, setShowSecured] = useState(false);
  const qrUrl = buildPatientQrUrl(patient.id);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span className="badge badge-emerald">
                <ShieldCheck size={14} />
                AUTHENTICATED PATIENT PROFILE
              </span>
              <span className="badge tabular" style={{ fontWeight: 700 }}>
                {patient.id}
              </span>
            </div>
            <h2 style={{ margin: '8px 0 4px', fontSize: '24px', fontWeight: 700 }}>
              Welcome, {patient.fullName}
            </h2>
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-muted)' }}>
              Your EmergencyMed QR profile is active and saved locally. Scan or share your QR code for instant triage access.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onOpenProfile(patient.id)}
            >
              <ExternalLink size={15} />
              Open QR Route (#/patient/{patient.id})
            </button>
            <button type="button" className="btn" onClick={onLogout}>
              <LogOut size={15} />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="split-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <GeneralHistoryCard patient={patient} showPhone />

          <section className="card">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                marginBottom: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {showSecured ? (
                  <LockOpen size={18} color="var(--emerald)" />
                ) : (
                  <Lock size={18} color="var(--red)" />
                )}
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                  Confidential / Secured Medical History
                </h3>
              </div>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowSecured((prev) => !prev)}
              >
                {showSecured ? 'Hide Secured History' : 'Reveal Secured History'}
              </button>
            </div>

            {showSecured ? (
              <div className="card-subtle" style={{ borderColor: 'var(--emerald-border)', background: 'var(--emerald-bg)' }}>
                <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, color: 'var(--text-primary)' }}>
                  {patient.securedHistory}
                </p>
              </div>
            ) : (
              <div className="alert alert-red">
                <Lock size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  Hidden from public view on QR scan. Only accessible with your Phone + Password or an authorized Admin/Doctor.
                </span>
              </div>
            )}
          </section>
        </div>

        <div className="qr-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '14px' }}>
            <QrCode size={16} />
            <span>Your Emergency QR Code</span>
          </div>

          <span className="badge badge-red">Blood Group: {patient.bloodGroup}</span>

          <QRCodeSVG value={qrUrl} size={196} level="M" includeMargin />

          <div className="qr-url-box mono">{qrUrl}</div>

          <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
            <button
              type="button"
              className="btn btn-sm"
              style={{ flex: 1 }}
              onClick={handleCopy}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              style={{ flex: 1 }}
              onClick={() => window.print()}
            >
              <Printer size={14} />
              Print Card
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EntryPortal({
  patients,
  activePatient,
  activeAdmin,
  onPatientAuthenticated,
  onPatientRegistered,
  onPatientLogout,
  onAdminAuthenticated,
  onAdminLogout,
  onOpenPatientProfile,
}) {
  const [activeTab, setActiveTab] = useState('login');

  // Patient Login state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginRate, setLoginRate] = useState(() => checkRateLimit('patient-login:portal'));

  // Registration state
  const [regForm, setRegForm] = useState(INITIAL_REG_FORM);
  const [regError, setRegError] = useState('');

  // Admin Login state
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminRate, setAdminRate] = useState(() => checkRateLimit('admin:portal'));

  // Countdown tick for Patient Login lockout
  useEffect(() => {
    const key = `patient-login:${loginPhone.trim() || 'anonymous'}`;
    if (!loginRate.locked) return undefined;
    const timer = setInterval(() => {
      const next = checkRateLimit(key);
      setLoginRate(next);
      if (!next.locked) setLoginError('');
    }, 1000);
    return () => clearInterval(timer);
  }, [loginRate.locked, loginPhone]);

  // Countdown tick for Admin Login lockout
  useEffect(() => {
    const key = `admin:${adminPhone.trim() || 'portal'}`;
    if (!adminRate.locked) return undefined;
    const timer = setInterval(() => {
      const next = checkRateLimit(key);
      setAdminRate(next);
      if (!next.locked) setAdminError('');
    }, 1000);
    return () => clearInterval(timer);
  }, [adminRate.locked, adminPhone]);

  // If authenticated Admin is active, render Admin Console directly
  if (activeAdmin && activeTab === 'admin') {
    return (
      <AdminDashboard
        admin={activeAdmin}
        patients={patients}
        onLogout={onAdminLogout}
        onOpenPatientProfile={onOpenPatientProfile}
      />
    );
  }

  // If authenticated Patient is active (from Login or Sign In), render Welcome View
  if (activePatient && (activeTab === 'login' || activeTab === 'register')) {
    return (
      <PatientWelcomeView
        patient={activePatient}
        onLogout={onPatientLogout}
        onOpenProfile={onOpenPatientProfile}
      />
    );
  }

  const handlePatientLoginSubmit = (e) => {
    e.preventDefault();
    setLoginError('');

    const result = authenticatePatient(loginPhone, loginPassword);
    if (!result.ok) {
      setLoginError(result.error);
      if (result.rateLimit) {
        setLoginRate(result.rateLimit);
      }
      return;
    }

    setLoginPhone('');
    setLoginPassword('');
    setLoginRate(checkRateLimit(`patient-login:${result.patient.phone}`));
    onPatientAuthenticated(result.patient);
  };

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    setRegError('');

    const result = registerPatient(regForm);
    if (!result.ok) {
      setRegError(result.error);
      return;
    }

    setRegForm(INITIAL_REG_FORM);
    onPatientRegistered(result.patient);
  };

  const handleAdminSubmit = (e) => {
    e.preventDefault();
    setAdminError('');

    const result = verifyAdminAccess(adminPhone, adminPassword, {
      source: 'Admin Access Tab',
      rateLimitKey: `admin:${adminPhone.trim() || 'portal'}`,
    });

    if (!result.authorized) {
      setAdminError(result.error);
      if (result.rateLimit) {
        setAdminRate(result.rateLimit);
      }
      return;
    }

    setAdminPhone('');
    setAdminPassword('');
    setAdminRate(checkRateLimit(`admin:${result.admin.phone}`));
    onAdminAuthenticated(result.admin);
  };

  const updateRegField = (field) => (e) => {
    setRegForm((prev) => ({
      ...prev,
      [field]: e.target.value,
    }));
  };

  return (
    <div>
      {/* Three-Mode Entry Tabs */}
      <div className="tabs-bar" role="tablist" aria-label="Entry Mode Selection">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'login'}
          className={`tab-btn ${activeTab === 'login' ? 'active' : ''}`}
          onClick={() => setActiveTab('login')}
        >
          <LogIn size={16} />
          Login
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'register'}
          className={`tab-btn ${activeTab === 'register' ? 'active' : ''}`}
          onClick={() => setActiveTab('register')}
        >
          <UserPlus size={16} />
          Sign In (New Patient Registration)
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'admin'}
          className={`tab-btn ${activeTab === 'admin' ? 'active' : ''}`}
          onClick={() => setActiveTab('admin')}
        >
          <ShieldCheck size={16} />
          Admin Access
        </button>
      </div>

      {/* TAB 1: PATIENT LOGIN */}
      {activeTab === 'login' && (
        <div className="split-grid">
          <div className="card">
            <h2 style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: 700 }}>
              Patient Portal Login
            </h2>
            <p style={{ margin: '0 0 18px', fontSize: '13.5px', color: 'var(--text-muted)' }}>
              Access your Emergency QR Code, General History, and Confidential Secured History.
            </p>

            <form
              onSubmit={handlePatientLoginSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div className="field">
                <label htmlFor="login-phone">Registered Phone Number</label>
                <input
                  id="login-phone"
                  type="text"
                  className="tabular"
                  value={loginPhone}
                  onChange={(e) => {
                    setLoginPhone(e.target.value);
                    setLoginRate(
                      checkRateLimit(`patient-login:${e.target.value.trim() || 'anonymous'}`)
                    );
                  }}
                  placeholder="e.g. 9840123451"
                  disabled={loginRate.locked}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter patient password"
                  disabled={loginRate.locked}
                  required
                />
              </div>

              {loginRate.locked && (
                <div className="alert alert-red tabular">
                  <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>
                    <strong>Rate-Limit Lockout:</strong> 5 failed attempts detected. Retry in{' '}
                    <strong>{loginRate.remainingSeconds}s</strong>.
                  </span>
                </div>
              )}

              {loginError && !loginRate.locked && (
                <div className="alert alert-red tabular">
                  <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={loginRate.locked}
              >
                <LogIn size={16} />
                {loginRate.locked
                  ? `Locked (${loginRate.remainingSeconds}s)`
                  : 'Login to Patient Profile'}
              </button>
            </form>
          </div>

          {/* Pre-seeded Demo Directory Helper */}
          <aside className="card">
            <h3 style={{ margin: '0 0 6px', fontSize: '15px', fontWeight: 700 }}>
              Pre-Seeded Fictional Patient Profiles
            </h3>
            <p style={{ margin: '0 0 12px', fontSize: '13px', color: 'var(--text-muted)' }}>
              Click any seeded patient below to inspect their QR profile immediately or autofill Login for academic testing.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {patients.slice(0, 5).map((p) => (
                <div
                  key={p.id}
                  className="card-subtle"
                  style={{
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700 }}>
                      {p.fullName}{' '}
                      <span className="badge badge-red" style={{ marginLeft: '4px' }}>
                        {p.bloodGroup}
                      </span>
                    </div>
                    <div className="tabular" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {p.id} · Phone: {p.phone} · Pass: <code className="mono">{p.password}</code>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setLoginPhone(p.phone);
                        setLoginPassword(p.password);
                        setLoginError('');
                      }}
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onOpenPatientProfile(p.id)}
                      title="Open QR Profile"
                    >
                      <QrCode size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: SIGN IN (NEW PATIENT REGISTRATION) */}
      {activeTab === 'register' && (
        <div className="card">
          <div style={{ marginBottom: '18px' }}>
            <h2 style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: 700 }}>
              New Patient Registration — Create Emergency QR Profile
            </h2>
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-muted)' }}>
              All inputs are inspected by the Web Application Firewall (<code className="mono">inspectPayload</code>) and persisted to localStorage.
            </p>
          </div>

          <form onSubmit={handleRegisterSubmit} className="form-grid">
            <div className="field">
              <label htmlFor="reg-phone">Phone Number (10 digits) *</label>
              <input
                id="reg-phone"
                type="text"
                className="tabular"
                value={regForm.phone}
                onChange={updateRegField('phone')}
                placeholder="e.g. 9876543210"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reg-password">Account Password *</label>
              <input
                id="reg-password"
                type="password"
                value={regForm.password}
                onChange={updateRegField('password')}
                placeholder="Minimum 4 characters"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reg-name">Full Name *</label>
              <input
                id="reg-name"
                type="text"
                value={regForm.fullName}
                onChange={updateRegField('fullName')}
                placeholder="e.g. Kavya Menon"
                required
              />
            </div>

            <div className="form-grid-3" style={{ gap: '12px' }}>
              <div className="field">
                <label htmlFor="reg-age">Age *</label>
                <input
                  id="reg-age"
                  type="number"
                  min="0"
                  max="125"
                  className="tabular"
                  value={regForm.age}
                  onChange={updateRegField('age')}
                  placeholder="32"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="reg-dob">Date of Birth *</label>
                <input
                  id="reg-dob"
                  type="date"
                  className="tabular"
                  value={regForm.dob}
                  onChange={updateRegField('dob')}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="reg-blood">Blood Group *</label>
                <select
                  id="reg-blood"
                  value={regForm.bloodGroup}
                  onChange={updateRegField('bloodGroup')}
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="reg-allergies">
                <span>Allergies *</span>
                <span style={{ color: 'var(--red)', fontSize: '11.5px' }}>
                  Flagged in Red on Triage
                </span>
              </label>
              <input
                id="reg-allergies"
                type="text"
                value={regForm.allergies}
                onChange={updateRegField('allergies')}
                placeholder="e.g. Penicillin (Anaphylaxis), Sulfa Drugs, or NKDA"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reg-emergencies">Medical Emergencies / Critical Risks *</label>
              <input
                id="reg-emergencies"
                type="text"
                value={regForm.medicalEmergencies}
                onChange={updateRegField('medicalEmergencies')}
                placeholder="e.g. Type 1 Diabetes, Severe Asthma, Pacemaker"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reg-meds">Current Medications</label>
              <input
                id="reg-meds"
                type="text"
                value={regForm.currentMedications}
                onChange={updateRegField('currentMedications')}
                placeholder="e.g. Metformin 500mg BID, Salbutamol PRN"
              />
            </div>

            <div className="field">
              <label htmlFor="reg-contact">Emergency Contact *</label>
              <input
                id="reg-contact"
                type="text"
                className="tabular"
                value={regForm.emergencyContact}
                onChange={updateRegField('emergencyContact')}
                placeholder="e.g. Suresh Menon (Brother) — 9845011223"
                required
              />
            </div>

            <div className="field col-span-full">
              <label htmlFor="reg-general-notes">General Triage Notes (Optional)</label>
              <input
                id="reg-general-notes"
                type="text"
                value={regForm.generalNotes}
                onChange={updateRegField('generalNotes')}
                placeholder="Visible immediately on QR scan (e.g. Organ donor, preferred hospital)"
              />
            </div>

            {/* Separate Confidential / Secured Medical History Section */}
            <div
              className="col-span-full card-subtle"
              style={{ borderColor: 'var(--red-border)', background: 'var(--red-bg)' }}
            >
              <div className="field">
                <label htmlFor="reg-secured" style={{ color: 'var(--red)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Lock size={14} />
                    Confidential / Secured Medical History
                  </span>
                  <span style={{ fontSize: '11.5px', fontWeight: 600 }}>
                    Locked behind Patient or Admin Credentials
                  </span>
                </label>
                <textarea
                  id="reg-secured"
                  value={regForm.securedHistory}
                  onChange={updateRegField('securedHistory')}
                  placeholder="Enter sensitive surgical history, psychiatric notes, confidential lab markers, or advance directives..."
                  required
                />
              </div>
            </div>

            {regError && (
              <div className="alert alert-red col-span-full">
                <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{regError}</span>
              </div>
            )}

            <div className="col-span-full" style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary">
                <UserPlus size={16} />
                Register Patient &amp; Generate QR Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: ADMIN ACCESS */}
      {activeTab === 'admin' && (
        <div className="card" style={{ maxWidth: '540px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <ShieldCheck size={20} />
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>
              Authorized Admin / Physician Access
            </h2>
          </div>
          <p style={{ margin: '0 0 18px', fontSize: '13.5px', color: 'var(--text-muted)' }}>
            Restricted strictly to the 3 authorized physician credentials. Enforces WAF inspection and 5-attempt lockout.
          </p>

          <form
            onSubmit={handleAdminSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
          >
            <div className="field">
              <label htmlFor="admin-phone">Authorized Phone Number</label>
              <input
                id="admin-phone"
                type="text"
                className="tabular"
                value={adminPhone}
                onChange={(e) => {
                  setAdminPhone(e.target.value);
                  setAdminRate(checkRateLimit(`admin:${e.target.value.trim() || 'portal'}`));
                }}
                placeholder="10-digit authorized phone"
                disabled={adminRate.locked}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="admin-password">Admin Password</label>
              <input
                id="admin-password"
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Authorized password"
                disabled={adminRate.locked}
                required
              />
            </div>

            {adminRate.locked && (
              <div className="alert alert-red tabular">
                <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  <strong>Security Lockout:</strong> 5 failed Admin attempts. Retry in{' '}
                  <strong>{adminRate.remainingSeconds}s</strong>.
                </span>
              </div>
            )}

            {adminError && !adminRate.locked && (
              <div className="alert alert-red tabular">
                <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  {adminError}
                  {adminRate.failedAttempts > 0 && !adminError.includes('Firewall') && (
                    <span> ({adminRate.remainingAttempts} attempt(s) remaining)</span>
                  )}
                </span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={adminRate.locked}
            >
              <ShieldCheck size={16} />
              {adminRate.locked
                ? `Locked (${adminRate.remainingSeconds}s)`
                : 'Verify Admin Credentials'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
