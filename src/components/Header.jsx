import React from 'react';
import { Activity, Home, QrCode, ShieldCheck } from 'lucide-react';

export default function Header({
  patients,
  currentRouteId,
  onNavigateHome,
  onNavigatePatient,
  sessionBadge,
}) {
  return (
    <header className="clinical-header no-print">
      <div className="header-inner">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Activity size={20} />
          </div>
          <div>
            <h1 className="brand-title">
              EmergencyMed QR — Patient Emergency Profile (PEP)
            </h1>
            <div className="demo-banner-pill">
              <ShieldCheck size={12} />
              <span>DEMO / FICTIONAL DATA — Academic Prototype</span>
            </div>
          </div>
        </div>

        <div className="header-controls">
          {sessionBadge && (
            <span className="badge badge-emerald">
              <ShieldCheck size={13} />
              {sessionBadge}
            </span>
          )}

          <div className="qr-switcher">
            <label htmlFor="quick-qr-switcher">
              <QrCode size={14} />
              Quick QR Test Switcher:
            </label>
            <select
              id="quick-qr-switcher"
              className="tabular"
              value={currentRouteId || ''}
              onChange={(e) => {
                if (e.target.value) {
                  onNavigatePatient(e.target.value);
                }
              }}
            >
              <option value="">Select patient QR profile...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.fullName} ({p.bloodGroup})
                </option>
              ))}
            </select>
          </div>

          {currentRouteId && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onNavigateHome}
            >
              <Home size={14} />
              Entry Portal
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
