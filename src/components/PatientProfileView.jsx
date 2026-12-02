import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Lock,
  LockOpen,
  Printer,
  QrCode,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  buildPatientQrUrl,
  getPatientById,
  unlockPatientSecuredHistory,
} from '../data/patientsStore';
import { checkRateLimit } from '../security/firewall';
import GeneralHistoryCard from './GeneralHistoryCard';

function maskPhone(phone) {
  const s = String(phone || '');
  if (s.length < 4) return '••••••';
  return `${s.slice(0, 2)}••••${s.slice(-4)}`;
}

export default function PatientProfileView({
  patientId,
  patients,
  activeAdmin,
  activePatient,
  onNavigateHome,
  onNavigatePatient,
}) {
  const patient = getPatientById(patientId);

  const [unlockPhone, setUnlockPhone] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlockedMeta, setUnlockedMeta] = useState(null);
  const [rateLimit, setRateLimit] = useState(() =>
    checkRateLimit(`secured-unlock:${patientId}`)
  );
  const [copied, setCopied] = useState(false);

  // Reset local unlock state when switching patient QR profiles
  useEffect(() => {
    setUnlockPhone('');
    setUnlockPassword('');
    setUnlockError('');
    setUnlockedMeta(null);
    setRateLimit(checkRateLimit(`secured-unlock:${patientId}`));
  }, [patientId]);

  // Live countdown timer while locked out
  useEffect(() => {
    if (!rateLimit.locked) return undefined;
    const timer = setInterval(() => {
      const next = checkRateLimit(`secured-unlock:${patientId}`);
      setRateLimit(next);
      if (!next.locked) {
        setUnlockError('');
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [rateLimit.locked, patientId]);

  if (!patient) {
    return (
      <div className="card" style={{ maxWidth: '640px', margin: '0 auto', textAlign: 'center' }}>
        <div
          className="badge badge-red"
          style={{ marginBottom: '12px' }}
        >
          <ShieldAlert size={14} />
          PROFILE NOT FOUND
        </div>
        <h2 style={{ margin: '0 0 8px', fontSize: '20px' }}>
          No Patient Emergency Profile for <span className="tabular">{patientId}</span>
        </h2>
        <p style={{ margin: '0 0 18px', color: 'var(--text-muted)', fontSize: '14px' }}>
          Verify the QR code URL or select a valid profile from the Quick QR Test Switcher above.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={onNavigateHome}>
            <ArrowLeft size={15} />
            Back to Entry Portal
          </button>
          {patients[0] && (
            <button
              type="button"
              className="btn"
              onClick={() => onNavigatePatient(patients[0].id)}
            >
              <QrCode size={15} />
              Test {patients[0].id} ({patients[0].fullName})
            </button>
          )}
        </div>
      </div>
    );
  }

  const qrUrl = buildPatientQrUrl(patient.id);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  const handleUnlockSubmit = (e) => {
    e.preventDefault();
    setUnlockError('');

    const result = unlockPatientSecuredHistory(patient, unlockPhone, unlockPassword);
    if (!result.ok) {
      setUnlockError(result.error);
      if (result.rateLimit) {
        setRateLimit(result.rateLimit);
      } else {
        setRateLimit(checkRateLimit(`secured-unlock:${patient.id}`));
      }
      return;
    }

    setUnlockedMeta({
      unlockedBy: result.unlockedBy,
      actorName: result.actorName,
      unlockedAt: new Date().toLocaleTimeString(),
    });
    setUnlockPhone('');
    setUnlockPassword('');
    setRateLimit(checkRateLimit(`secured-unlock:${patient.id}`));
  };

  const handleSessionUnlock = () => {
    if (activeAdmin) {
      setUnlockedMeta({
        unlockedBy: 'admin',
        actorName: `${activeAdmin.name} (Active Admin Session)`,
        unlockedAt: new Date().toLocaleTimeString(),
      });
    } else if (activePatient && activePatient.id === patient.id) {
      setUnlockedMeta({
        unlockedBy: 'patient',
        actorName: `${activePatient.fullName} (Active Patient Session)`,
        unlockedAt: new Date().toLocaleTimeString(),
      });
    }
  };

  const canQuickSessionUnlock =
    Boolean(activeAdmin) || (activePatient && activePatient.id === patient.id);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Responder Top Bar + Quick QR Test Switcher Strip */}
      <div className="card no-print" style={{ padding: '14px 18px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={onNavigateHome}>
              <ArrowLeft size={14} />
              Entry Portal
            </button>
            <span className="badge badge-emerald">
              <QrCode size={13} />
              QR Profile Active: <span className="tabular">{patient.id}</span>
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>
              Test QR Scan:
            </span>
            {patients.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`pill-btn tabular ${p.id === patient.id ? 'active' : ''}`}
                onClick={() => onNavigatePatient(p.id)}
              >
                {p.id} · {p.fullName.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Patient Banner + QR Card */}
      <div className="split-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="card">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span className="badge tabular" style={{ fontWeight: 700 }}>
                    {patient.id}
                  </span>
                  <span className="badge badge-red" style={{ fontWeight: 700 }}>
                    Blood Group: {patient.bloodGroup}
                  </span>
                  <span className="badge badge-emerald">
                    <ShieldCheck size={13} />
                    Verified PEP Record
                  </span>
                </div>
                <h2 style={{ margin: '8px 0 4px', fontSize: '24px', fontWeight: 700 }}>
                  {patient.fullName}
                </h2>
                <div
                  className="tabular"
                  style={{ fontSize: '13.5px', color: 'var(--text-muted)', display: 'flex', gap: '14px', flexWrap: 'wrap' }}
                >
                  <span>Age: <strong>{patient.age} yrs</strong></span>
                  <span>DOB: <strong>{patient.dob}</strong></span>
                  <span>
                    Registered Phone:{' '}
                    <strong>{unlockedMeta ? patient.phone : maskPhone(patient.phone)}</strong>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* General History — Immediately Visible */}
          <GeneralHistoryCard patient={patient} showPhone={Boolean(unlockedMeta)} />
        </div>

        {/* Right Column: Scannable QR Card & Secured History Gate */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Scannable QR Code Card */}
          <div className="qr-box">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '13px',
                fontWeight: 700,
                color: 'var(--text-primary)',
              }}
            >
              <QrCode size={16} />
              <span>Scannable Emergency QR Code</span>
            </div>

            <QRCodeSVG value={qrUrl} size={172} level="M" includeMargin />

            <div className="qr-url-box mono">{qrUrl}</div>

            <div className="no-print" style={{ display: 'flex', gap: '8px', width: '100%' }}>
              <button
                type="button"
                className="btn btn-sm"
                style={{ flex: 1 }}
                onClick={handleCopyUrl}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied Link' : 'Copy QR Link'}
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

          {/* Secured History Panel (Locked vs Unlocked) */}
          <section
            className="card"
            aria-label="Secured Medical History"
            style={{
              borderColor: unlockedMeta ? 'var(--emerald-border)' : 'var(--red-border)',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                marginBottom: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {unlockedMeta ? (
                  <LockOpen size={18} color="var(--emerald)" />
                ) : (
                  <Lock size={18} color="var(--red)" />
                )}
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                  Secured Medical History
                </h3>
              </div>

              <span className={`badge ${unlockedMeta ? 'badge-emerald' : 'badge-red'}`}>
                {unlockedMeta ? 'UNLOCKED' : 'LOCKED'}
              </span>
            </div>

            {unlockedMeta ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="alert alert-emerald">
                  <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div style={{ fontSize: '13px' }}>
                    <strong>Access Granted</strong> ({unlockedMeta.unlockedAt})
                    <br />
                    Verified as: <strong>{unlockedMeta.actorName}</strong>
                  </div>
                </div>

                <div className="card-subtle">
                  <div className="vital-label" style={{ marginBottom: '6px' }}>
                    Confidential Clinical Records &amp; Advance Directives
                  </div>
                  <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.6, color: 'var(--text-primary)' }}>
                    {patient.securedHistory}
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn-sm no-print"
                  onClick={() => setUnlockedMeta(null)}
                >
                  <Lock size={14} />
                  Re-lock Secured History
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="alert alert-red">
                  <Lock size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div style={{ fontSize: '13px' }}>
                    Confidential clinical records are protected. Unlock with the{' '}
                    <strong>Patient&apos;s Phone + Password</strong> or any{' '}
                    <strong>Authorized Admin/Doctor Credential</strong>.
                  </div>
                </div>

                {canQuickSessionUnlock && (
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    onClick={handleSessionUnlock}
                  >
                    <ShieldCheck size={14} />
                    Unlock via Active Authenticated Session
                  </button>
                )}

                <form
                  onSubmit={handleUnlockSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
                >
                  <div className="field">
                    <label htmlFor="unlock-phone">Phone Number (Patient or Admin)</label>
                    <input
                      id="unlock-phone"
                      type="text"
                      className="tabular"
                      value={unlockPhone}
                      onChange={(e) => setUnlockPhone(e.target.value)}
                      placeholder="10-digit registered phone"
                      disabled={rateLimit.locked}
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="unlock-password">Password</label>
                    <input
                      id="unlock-password"
                      type="password"
                      value={unlockPassword}
                      onChange={(e) => setUnlockPassword(e.target.value)}
                      placeholder="Patient or physician password"
                      disabled={rateLimit.locked}
                      required
                    />
                  </div>

                  {rateLimit.locked && (
                    <div className="alert alert-red tabular">
                      <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>
                        <strong>Rate-Limit Lockout:</strong> 5 failed attempts reached. Unlock
                        available in <strong>{rateLimit.remainingSeconds}s</strong>.
                      </span>
                    </div>
                  )}

                  {unlockError && !rateLimit.locked && (
                    <div className="alert alert-red tabular">
                      <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>{unlockError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={rateLimit.locked}
                  >
                    <KeyRound size={15} />
                    {rateLimit.locked
                      ? `Locked (${rateLimit.remainingSeconds}s)`
                      : 'Unlock Secured History'}
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
