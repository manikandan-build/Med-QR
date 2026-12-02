import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  PhoneCall,
  Pill,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { hasCriticalAllergy } from '../data/patientsStore';

export default function GeneralHistoryCard({ patient, showPhone = true }) {
  const allergyCritical = hasCriticalAllergy(patient.allergies);
  const hasEmergencyCondition =
    patient.medicalEmergencies &&
    patient.medicalEmergencies.trim().toLowerCase() !== 'none' &&
    patient.medicalEmergencies.trim().toLowerCase() !== 'none reported';

  return (
    <section className="card" aria-label="General Emergency History">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          marginBottom: '16px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>
            General Emergency History
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Immediately visible triage profile for first responders
          </p>
        </div>
        <span className="badge badge-emerald">
          <CheckCircle2 size={14} />
          OPEN — Verified General Triage
        </span>
      </div>

      {/* Vitals / Identity Strip */}
      <div className="vitals-strip" style={{ marginBottom: '16px' }}>
        <div className="vital-box">
          <div className="vital-label">Patient ID</div>
          <div className="vital-value tabular">{patient.id}</div>
        </div>
        <div className="vital-box">
          <div className="vital-label">Blood Group</div>
          <div className="vital-value" style={{ color: 'var(--red)' }}>
            {patient.bloodGroup}
          </div>
        </div>
        <div className="vital-box">
          <div className="vital-label">Age</div>
          <div className="vital-value tabular">{patient.age} yrs</div>
        </div>
        <div className="vital-box">
          <div className="vital-label">Date of Birth</div>
          <div className="vital-value tabular">{patient.dob}</div>
        </div>
        <div className="vital-box">
          <div className="vital-label">Registered Phone</div>
          <div className="vital-value tabular">
            {showPhone ? patient.phone : '••••••••••'}
          </div>
        </div>
      </div>

      {/* Critical Allergies & Medical Emergencies */}
      <div className="triage-grid" style={{ marginBottom: '16px' }}>
        <div className={allergyCritical ? 'critical-panel' : 'card-subtle'}>
          <div
            className={allergyCritical ? 'critical-panel-title' : 'vital-label'}
            style={{ marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ShieldAlert size={15} />
            <span>Critical Allergies</span>
          </div>
          <div className="critical-panel-body">{patient.allergies}</div>
        </div>

        <div className={hasEmergencyCondition ? 'critical-panel' : 'card-subtle'}>
          <div
            className={hasEmergencyCondition ? 'critical-panel-title' : 'vital-label'}
            style={{ marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <AlertTriangle size={15} />
            <span>Medical Emergencies / Risks</span>
          </div>
          <div className="critical-panel-body">{patient.medicalEmergencies}</div>
        </div>
      </div>

      {/* Medications & Emergency Contact */}
      <div className="triage-grid">
        <div className="card-subtle">
          <div
            className="vital-label"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}
          >
            <Pill size={14} />
            <span>Current Medications</span>
          </div>
          <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
            {patient.currentMedications}
          </div>
        </div>

        <div className="card-subtle">
          <div
            className="vital-label"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}
          >
            <PhoneCall size={14} />
            <span>Emergency Contact</span>
          </div>
          <div
            className="tabular"
            style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            {patient.emergencyContact}
          </div>
        </div>
      </div>

      {patient.generalNotes && (
        <div className="card-subtle" style={{ marginTop: '14px' }}>
          <div
            className="vital-label"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '5px' }}
          >
            <HeartPulse size={14} />
            <span>Responder Triage Notes</span>
          </div>
          <div style={{ fontSize: '13.5px', color: 'var(--text-secondary)' }}>
            {patient.generalNotes}
          </div>
        </div>
      )}

      <div
        style={{
          marginTop: '14px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '12px',
          color: 'var(--emerald)',
          fontWeight: 600,
        }}
      >
        <UserCheck size={14} />
        <span>Profile verified in EmergencyMed QR local clinical registry</span>
      </div>
    </section>
  );
}
