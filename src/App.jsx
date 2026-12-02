import React, { useEffect, useState } from 'react';
import { getPatients } from './data/patientsStore';
import EntryPortal from './components/EntryPortal';
import Header from './components/Header';
import PatientProfileView from './components/PatientProfileView';

/**
 * Parses hash routes such as #/patient/PEP-1001 safely for GitHub Pages.
 */
function parsePatientIdFromHash() {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  const match = hash.match(/^#\/patient\/([^/?#]+)/i);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function App() {
  const [patients, setPatients] = useState(() => getPatients());
  const [routePatientId, setRoutePatientId] = useState(() => parsePatientIdFromHash());
  const [activePatient, setActivePatient] = useState(null);
  const [activeAdmin, setActiveAdmin] = useState(null);

  useEffect(() => {
    const handleHashChange = () => {
      setPatients(getPatients());
      setRoutePatientId(parsePatientIdFromHash());
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateToPatient = (id) => {
    window.location.hash = `#/patient/${encodeURIComponent(id)}`;
  };

  const navigateHome = () => {
    window.location.hash = '#/';
  };

  const handlePatientRegistered = (newPatient) => {
    setPatients(getPatients());
    setActivePatient(newPatient);
  };

  const sessionBadge = activeAdmin
    ? `Admin: ${activeAdmin.name}`
    : activePatient
      ? `Patient: ${activePatient.fullName}`
      : null;

  return (
    <div className="app-shell">
      <Header
        patients={patients}
        currentRouteId={routePatientId}
        onNavigateHome={navigateHome}
        onNavigatePatient={navigateToPatient}
        sessionBadge={sessionBadge}
      />

      <main className="container">
        {routePatientId ? (
          <PatientProfileView
            patientId={routePatientId}
            patients={patients}
            activeAdmin={activeAdmin}
            activePatient={activePatient}
            onNavigateHome={navigateHome}
            onNavigatePatient={navigateToPatient}
          />
        ) : (
          <EntryPortal
            patients={patients}
            activePatient={activePatient}
            activeAdmin={activeAdmin}
            onPatientAuthenticated={(patient) => {
              setActiveAdmin(null);
              setActivePatient(patient);
            }}
            onPatientRegistered={handlePatientRegistered}
            onPatientLogout={() => setActivePatient(null)}
            onAdminAuthenticated={(admin) => {
              setActivePatient(null);
              setActiveAdmin(admin);
            }}
            onAdminLogout={() => setActiveAdmin(null)}
            onOpenPatientProfile={navigateToPatient}
          />
        )}
      </main>
    </div>
  );
}
