import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getSchoolScopedDocuments, queryDocuments } from '../../services/hybridService';
import { formatDateTime } from '../../utils/helpers';
import './AuditLogs.css';
import { ShieldAlert, Search, Download } from 'lucide-react';

export default function AuditLogs() {
  const { userProfile, isHOS, isHOD, departmentId } = useAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');

  useEffect(() => {
    async function load() {
      try {
        let data = [];
        if (isHOS) {
          data = await getSchoolScopedDocuments('auditLogs', userProfile.school, 'createdAt', 'desc', 200);
        } else if (isHOD) {
          data = await queryDocuments('auditLogs', [{ field: 'departmentId', op: '==', value: departmentId }], 'createdAt', 'desc', 200);
        }
        setLogs(data);
      } catch (err) {
        console.error(err);
      }
      setLoading(false);
    }
    load();
  }, [departmentId, isHOD, isHOS, userProfile]);

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;
  const visibleLogs = logs.filter(log => {
    const text = `${log.userName || ''} ${log.targetLabel || ''} ${log.targetCollection || ''} ${log.action || ''}`.toLowerCase();
    return (!search || text.includes(search.toLowerCase())) && (!action || log.action === action);
  });
  const today = new Date().toDateString();
  const todayEvents = logs.filter(log => {
    const date = log.createdAt?.toDate ? log.createdAt.toDate() : new Date(log.createdAt);
    return date.toDateString() === today;
  }).length;
  const uniqueActors = new Set(logs.map(log => log.userId).filter(Boolean)).size;
  function exportAudit() {
    const rows = [['Timestamp', 'Actor', 'Action', 'Collection', 'Record'], ...visibleLogs.map(log => [formatDateTime(log.createdAt), log.userName || log.userEmail || '', log.action || '', log.targetCollection || '', log.targetLabel || ''])];
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); link.download = `sprs-audit-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(link.href);
  }

  return (
    <div className="audit-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{isHOS ? 'School Audit Trail' : 'Department Audit Trail'}</h1>
          <p className="page-subtitle">Log of system updates, modifications, and user actions</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={exportAudit}><Download size={15}/> Export audit</button>
      </div>

      <section className="audit-summary" aria-label="Audit summary">
        <div><small>Events retained</small><strong>{logs.length}</strong></div>
        <div><small>Events today</small><strong>{todayEvents}</strong></div>
        <div><small>Unique actors</small><strong>{uniqueActors}</strong></div>
        <div><small>Visible after filters</small><strong>{visibleLogs.length}</strong></div>
      </section>

      <div className="audit-filter">
        <div className="audit-search"><Search size={16}/><input className="form-input" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search actor, action, or record" /></div>
        <select className="form-select" value={action} onChange={e => setAction(e.target.value)}><option value="">All actions</option>{[...new Set(logs.map(log => log.action).filter(Boolean))].map(value => <option key={value} value={value}>{value}</option>)}</select>
        <span className="text-xs text-muted">{visibleLogs.length} of {logs.length} audit events</span>
      </div>

      {visibleLogs.length === 0 ? (
        <div className="empty-state card">
          <div className="empty-state-icon flex justify-center text-gray-300"><ShieldAlert size={48} /></div>
          <div className="empty-state-title">No audit logs found</div>
        </div>
      ) : (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User / Actor</th>
                <th>Action</th>
                <th>Entity / Record</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {visibleLogs.map(log => (
                <tr key={log.id}>
                  <td className="text-xs text-muted font-mono">{formatDateTime(log.createdAt)}</td>
                  <td>
                    <div className="font-bold text-sm">{log.userName || log.userEmail || '—'}</div>
                    <div className="text-xs text-muted">{log.userRole || ''}</div>
                  </td>
                  <td><span className="badge badge-primary">{log.action}</span></td>
                  <td className="text-sm">
                    <div className="font-bold">{log.targetCollection || '—'}</div>
                    <div className="text-xs text-muted">{log.targetLabel || log.field || log.entity || '—'}</div>
                  </td>
                  <td className="text-xs text-muted">
                    {log.oldValue !== undefined && log.newValue !== undefined
                      ? <span><span className="text-danger">{String(log.oldValue)}</span> → <span className="text-success">{String(log.newValue)}</span></span>
                      : log.targetId ? <span className="font-mono">{String(log.targetId).slice(0, 12)}...</span>
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
