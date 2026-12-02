import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  LockOpen,
  LogOut,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  buildPatientQrUrl,
  hasCriticalAllergy,
} from '../data/patientsStore';
import { inspectPayload } from '../security/firewall';
import FirewallMonitor from './FirewallMonitor';
import GeneralHistoryCard from './GeneralHistoryCard';

const CONDITION_FILTERS = [
  { id: 'ALL', label: 'All Patients' },
  { id: 'ALLERGY', label: 'Critical Allergies' },
  { id: 'DIABETES', label: 'Diabetes' },
  { id: 'CARDIAC', label: 'Cardiac / Vascular' },
  { id: 'ASTHMA', label: 'Respiratory / Asthma' },
  { id: 'NEURO', label: 'Neurological / Epilepsy' },
  { id: 'RENAL', label: 'Renal / G6PD' },
];

function matchesConditionFilter(patient, filterId) {
  if (filterId === 'ALL') return true;
  if (filterId === 'ALLERGY') return hasCriticalAllergy(patient.allergies);

  const blob = `${patient.medicalEmergencies} ${patient.generalNotes} ${patient.securedHistory}`.toLowerCase();
  if (filterId === 'DIABETES') return blob.includes('diabetes') || blob.includes('insulin');
  if (filterId === 'CARDIAC') {
    return (
      blob.includes('coronary') ||
      blob.includes('pacemaker') ||
      blob.includes('fibrillation') ||
      blob.includes('hypertensive')
    );
  }
  if (filterId === 'ASTHMA') return blob.includes('asthma') || blob.includes('bronchial');
  if (filterId === 'NEURO') return blob.includes('epilepsy') || blob.includes('seizure');
  if (filterId === 'RENAL') return blob.includes('kidney') || blob.includes('g6pd');
  return true;
}

export default function AdminDashboard({
  admin,
  patients,
  onLogout,
  onOpenPatientProfile,
}) {
  const [activeSubTab, setActiveSubTab] = useState('registry');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchWafAlert, setSearchWafAlert] = useState(null);
  const [conditionFilter, setConditionFilter] = useState('ALL');
  const [expandedIds, setExpandedIds] = useState(() => ({}));
  const [qrModalPatient, setQrModalPatient] = useState(null);

  const handleSearchChange = (e) => {
    const value = e.target.value;
    const waf = inspectPayload(value, {
      source: 'Admin Live Search',
      field: 'searchQuery',
      identifier: admin.phone,
    });

    if (waf.blocked) {
      setSearchWafAlert(
        `WAF Blocked ${waf.attackType} (${waf.ruleId}) in live search bar. Input rejected and logged.`
      );
      return;
    }

    setSearchWafAlert(null);
    setSearchTerm(value);
  };

  const filteredPatients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return patients.filter((p) => {
      const matchesCondition = matchesConditionFilter(p, conditionFilter);
      if (!matchesCondition) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    });
  }, [patients, searchTerm, conditionFilter]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Admin Session Header Card */}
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
                <ShieldCheck size={13} />
                AUTHORIZED ADMIN / PHYSICIAN
              </span>
              <span className="tabular" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                ID Phone: {admin.phone}
              </span>
            </div>
            <h2 style={{ margin: '6px 0 2px', fontSize: '20px', fontWeight: 700 }}>
              {admin.name}
            </h2>
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-muted)' }}>
              {admin.role} — Full Clinical Registry, Secured History &amp; Live Firewall Access
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              className={`btn ${activeSubTab === 'registry' ? 'btn-primary' : ''}`}
              onClick={() => setActiveSubTab('registry')}
            >
              <Users size={15} />
              Patient Registry ({patients.length})
            </button>
            <button
              type="button"
              className={`btn ${activeSubTab === 'firewall' ? 'btn-primary' : ''}`}
              onClick={() => setActiveSubTab('firewall')}
            >
              <ShieldAlert size={15} />
              Firewall Monitor
            </button>
            <button type="button" className="btn" onClick={onLogout}>
              <LogOut size={15} />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      {activeSubTab === 'firewall' ? (
        <FirewallMonitor />
      ) : (
        <>
          {/* Search & Condition Filter Bar */}
          <div className="card">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '12px',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '14px',
              }}
            >
              <div style={{ position: 'relative', flex: '1 1 320px' }}>
                <Search
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  type="text"
                  aria-label="Search patients by name, phone, or ID"
                  value={searchTerm}
                  onChange={handleSearchChange}
                  placeholder="Live search by Patient Name, Phone Number, or PEP ID..."
                  style={{
                    width: '100%',
                    padding: '10px 12px 10px 36px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    fontSize: '14px',
                  }}
                />
              </div>

              <div className="tabular" style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 600 }}>
                Showing {filteredPatients.length} of {patients.length} profiles
              </div>
            </div>

            {searchWafAlert && (
              <div className="alert alert-red" style={{ marginBottom: '14px' }}>
                <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>{searchWafAlert}</span>
              </div>
            )}

            <div className="filter-pills" role="group" aria-label="Filter by medical condition">
              {CONDITION_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  className={`pill-btn ${conditionFilter === filter.id ? 'active' : ''}`}
                  onClick={() => setConditionFilter(filter.id)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {/* Patient Cards */}
          {filteredPatients.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '36px 20px' }}>
              <p style={{ margin: 0, fontWeight: 600, color: 'var(--text-secondary)' }}>
                No patient records matched your search or condition filter.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {filteredPatients.map((patient) => {
                const isExpanded = Boolean(expandedIds[patient.id]);
                const allergyAlert = hasCriticalAllergy(patient.allergies);
                const qrUrl = buildPatientQrUrl(patient.id);

                return (
                  <article key={patient.id} className="card">
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '16px',
                      }}
                    >
                      {/* Patient Primary Info */}
                      <div style={{ flex: '1 1 340px' }}>
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: '8px',
                            marginBottom: '6px',
                          }}
                        >
                          <span className="badge tabular" style={{ fontWeight: 700 }}>
                            {patient.id}
                          </span>
                          <span className="badge badge-red" style={{ fontWeight: 700 }}>
                            Blood: {patient.bloodGroup}
                          </span>
                          {allergyAlert && (
                            <span className="badge badge-red">
                              <AlertTriangle size={12} />
                              Critical Allergy
                            </span>
                          )}
                        </div>

                        <h3 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 700 }}>
                          {patient.fullName}
                        </h3>

                        <div
                          className="tabular"
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '14px',
                            fontSize: '13px',
                            color: 'var(--text-muted)',
                            marginBottom: '8px',
                          }}
                        >
                          <span>Phone: <strong>{patient.phone}</strong></span>
                          <span>Age: <strong>{patient.age} yrs</strong></span>
                          <span>DOB: <strong>{patient.dob}</strong></span>
                        </div>

                        <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                          <strong>Emergencies:</strong> {patient.medicalEmergencies}
                        </div>
                        <div
                          style={{
                            fontSize: '13px',
                            color: allergyAlert ? 'var(--red)' : 'var(--text-secondary)',
                            fontWeight: allergyAlert ? 600 : 400,
                            marginTop: '2px',
                          }}
                        >
                          <strong>Allergies:</strong> {patient.allergies}
                        </div>
                      </div>

                      {/* QR Code + Actions */}
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: '14px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setQrModalPatient(patient)}
                          title={`Enlarge QR code for ${patient.fullName}`}
                          style={{
                            background: '#FFFFFF',
                            border: '1px solid var(--border-color)',
                            borderRadius: '8px',
                            padding: '8px',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <QRCodeSVG value={qrUrl} size={68} level="M" />
                          <span style={{ fontSize: '10.5px', fontWeight: 600, color: 'var(--text-muted)' }}>
                            Click QR
                          </span>
                        </button>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => toggleExpand(patient.id)}
                          >
                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            {isExpanded ? 'Hide Full Clinical Record' : 'View General + Secured'}
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onOpenPatientProfile(patient.id)}
                          >
                            <ExternalLink size={14} />
                            Open #/patient/{patient.id}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expanded General + Secured History */}
                    {isExpanded && (
                      <div style={{ marginTop: '18px' }}>
                        <hr className="section-divider" />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                          <GeneralHistoryCard patient={patient} showPhone />

                          <div className="card-subtle" style={{ borderColor: 'var(--emerald-border)', background: 'var(--emerald-bg)' }}>
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px',
                                marginBottom: '8px',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '7px',
                                  fontWeight: 700,
                                  fontSize: '14px',
                                  color: 'var(--emerald)',
                                }}
                              >
                                <LockOpen size={15} />
                                <span>Confidential / Secured Medical History (Admin Unlocked)</span>
                              </div>
                              <span className="badge badge-emerald">
                                Verified by {admin.name}
                              </span>
                            </div>
                            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-primary)', lineHeight: 1.6 }}>
                              {patient.securedHistory}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* QR Preview Modal */}
      {qrModalPatient && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`QR Code for ${qrModalPatient.fullName}`}
          onClick={() => setQrModalPatient(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '14px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                <QrCode size={18} />
                <span>Patient Emergency QR</span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setQrModalPatient(null)}
                aria-label="Close QR modal"
              >
                <X size={15} />
              </button>
            </div>

            <div className="qr-box">
              <div className="tabular" style={{ fontWeight: 700, fontSize: '16px' }}>
                {qrModalPatient.fullName} ({qrModalPatient.id})
              </div>
              <span className="badge badge-red">Blood Group: {qrModalPatient.bloodGroup}</span>
              <QRCodeSVG
                value={buildPatientQrUrl(qrModalPatient.id)}
                size={210}
                level="M"
                includeMargin
              />
              <div className="qr-url-box mono">
                {buildPatientQrUrl(qrModalPatient.id)}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => {
                  const targetId = qrModalPatient.id;
                  setQrModalPatient(null);
                  onOpenPatientProfile(targetId);
                }}
              >
                <ExternalLink size={15} />
                Open QR Profile Route
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
