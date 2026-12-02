import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  clearFirewallLogs,
  getFirewallLogs,
  inspectPayload,
} from '../security/firewall';

const ATTACK_SIMULATIONS = [
  {
    label: 'XSS <script> Payload',
    field: 'searchQuery',
    payload: "<script>alert('steal_session')</script>",
  },
  {
    label: 'SQL Injection OR 1=1',
    field: 'phone',
    payload: "' OR 1=1 --",
  },
  {
    label: 'XSS onerror= Handler',
    field: 'allergies',
    payload: '<img src=x onerror=alert(document.cookie)>',
  },
  {
    label: 'SQL Injection DROP TABLE',
    field: 'fullName',
    payload: 'test; DROP TABLE patients;--',
  },
  {
    label: 'SQL Injection UNION SELECT',
    field: 'searchQuery',
    payload: "' UNION SELECT phone, password FROM admins--",
  },
  {
    label: 'XSS javascript: URI',
    field: 'emergencyContact',
    payload: 'javascript:alert(1)',
  },
];

export default function FirewallMonitor() {
  const [logs, setLogs] = useState(() => getFirewallLogs());
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [simIndex, setSimIndex] = useState(0);
  const [lastSimResult, setLastSimResult] = useState(null);
  const [customTestInput, setCustomTestInput] = useState('');
  const [customTestResult, setCustomTestResult] = useState(null);

  useEffect(() => {
    const syncLogs = () => setLogs(getFirewallLogs());
    window.addEventListener('pep-firewall-updated', syncLogs);
    return () => window.removeEventListener('pep-firewall-updated', syncLogs);
  }, []);

  const handleSimulateAttack = () => {
    const sample = ATTACK_SIMULATIONS[simIndex % ATTACK_SIMULATIONS.length];
    const result = inspectPayload(sample.payload, {
      source: 'Admin Firewall Simulation',
      field: sample.field,
      identifier: 'waf-demo-probe',
    });

    setLastSimResult({
      ...result,
      payload: sample.payload,
      label: sample.label,
      timestamp: new Date().toLocaleTimeString(),
    });
    setSimIndex((prev) => prev + 1);
    setLogs(getFirewallLogs());
  };

  const handleCustomInspect = (e) => {
    e.preventDefault();
    if (!customTestInput.trim()) return;
    const result = inspectPayload(customTestInput, {
      source: 'Admin Manual Payload Probe',
      field: 'manualProbe',
      identifier: 'admin-probe',
    });
    setCustomTestResult({
      ...result,
      payload: customTestInput,
    });
    setLogs(getFirewallLogs());
  };

  const handleClearLogs = () => {
    const updated = clearFirewallLogs();
    setLogs(updated);
    setLastSimResult(null);
    setCustomTestResult(null);
  };

  const allowedCount = logs.filter((l) => l.status === 'ALLOWED').length;
  const blockedCount = logs.filter((l) => l.status === 'BLOCKED').length;
  const lockoutCount = logs.filter((l) => l.status === 'LOCKOUT').length;

  const filteredLogs =
    statusFilter === 'ALL'
      ? logs
      : logs.filter((entry) => entry.status === statusFilter);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* KPI Summary & Test Action */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>
              Live Web Application Firewall (WAF) Monitor
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
              Powered by <code className="mono">src/security/firewall.js</code> — XSS/SQLi inspection, 5-attempt lockout, and localStorage audit logging
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-red"
              onClick={handleSimulateAttack}
            >
              <Zap size={15} />
              Test Firewall Block
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleClearLogs}
            >
              <Trash2 size={14} />
              Reset Logs
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '12px',
          }}
        >
          <div className="vital-box">
            <div className="vital-label">Total Audit Events</div>
            <div className="vital-value tabular">{logs.length}</div>
          </div>
          <div className="vital-box">
            <div className="vital-label" style={{ color: 'var(--emerald)' }}>
              Allowed
            </div>
            <div className="vital-value tabular" style={{ color: 'var(--emerald)' }}>
              {allowedCount}
            </div>
          </div>
          <div className="vital-box">
            <div className="vital-label" style={{ color: 'var(--red)' }}>
              Blocked Attacks
            </div>
            <div className="vital-value tabular" style={{ color: 'var(--red)' }}>
              {blockedCount}
            </div>
          </div>
          <div className="vital-box">
            <div className="vital-label" style={{ color: 'var(--red)' }}>
              Lockouts (5/5)
            </div>
            <div className="vital-value tabular" style={{ color: 'var(--red)' }}>
              {lockoutCount}
            </div>
          </div>
        </div>

        {lastSimResult && (
          <div className="alert alert-red" style={{ marginTop: '14px' }}>
            <AlertOctagon size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Firewall Simulation Triggered ({lastSimResult.timestamp}):</strong>{' '}
              Blocked <strong>{lastSimResult.attackType}</strong> via rule{' '}
              <code className="mono">{lastSimResult.ruleId}</code>. Payload:{' '}
              <code className="mono">{lastSimResult.payload}</code>
            </div>
          </div>
        )}

        {/* Interactive Payload Probe */}
        <form
          onSubmit={handleCustomInspect}
          style={{
            marginTop: '14px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            alignItems: 'center',
          }}
        >
          <input
            type="text"
            value={customTestInput}
            onChange={(e) => setCustomTestInput(e.target.value)}
            placeholder="Test any custom payload (e.g. <script>alert(1)</script> or OR 1=1)..."
            style={{
              flex: '1 1 280px',
              padding: '9px 12px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              fontSize: '13.5px',
            }}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            <Activity size={14} />
            Inspect Payload
          </button>
        </form>

        {customTestResult && (
          <div
            className={`alert ${customTestResult.blocked ? 'alert-red' : 'alert-emerald'}`}
            style={{ marginTop: '10px' }}
          >
            {customTestResult.blocked ? (
              <>
                <ShieldAlert size={16} style={{ flexShrink: 0 }} />
                <span>
                  <strong>BLOCKED:</strong> {customTestResult.attackType} (Rule{' '}
                  <code className="mono">{customTestResult.ruleId}</code>, Severity:{' '}
                  {customTestResult.severity})
                </span>
              </>
            ) : (
              <>
                <ShieldCheck size={16} style={{ flexShrink: 0 }} />
                <span>
                  <strong>ALLOWED:</strong> Input passed WAF signature inspection with no XSS/SQLi threats.
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Audit Log Table */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginBottom: '14px',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>
            Security Audit Log Trail
          </h3>

          <div className="filter-pills">
            {['ALL', 'BLOCKED', 'LOCKOUT', 'ALLOWED'].map((status) => (
              <button
                key={status}
                type="button"
                className={`pill-btn ${statusFilter === status ? 'active' : ''}`}
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap">
          <table className="clinical-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Status</th>
                <th>Event / Attack Type</th>
                <th>Severity</th>
                <th>Source / Target</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No audit events match this filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const isRed = log.status === 'BLOCKED' || log.status === 'LOCKOUT';
                  return (
                    <tr key={log.id}>
                      <td className="mono" style={{ whiteSpace: 'nowrap', fontSize: '12px' }}>
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td>
                        <span className={`badge ${isRed ? 'badge-red' : 'badge-emerald'}`}>
                          {isRed ? <ShieldAlert size={12} /> : <CheckCircle2 size={12} />}
                          {log.status}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{log.attackType}</td>
                      <td>
                        <span
                          className={`badge ${
                            log.severity === 'CRITICAL' || log.severity === 'HIGH'
                              ? 'badge-red'
                              : ''
                          }`}
                        >
                          {log.severity}
                        </span>
                      </td>
                      <td className="tabular" style={{ fontSize: '12.5px' }}>
                        <div style={{ fontWeight: 600 }}>{log.source}</div>
                        <div style={{ color: 'var(--text-muted)' }}>{log.identifier}</div>
                      </td>
                      <td style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                        {log.details}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
