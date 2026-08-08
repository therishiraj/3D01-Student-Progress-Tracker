import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Download } from 'lucide-react';
import {
  getStudentsByDepartment, getStudentsByMentor,
  getMeetingsByDepartment, getMeetingsByMentor,
  queryDocuments, getMentorsByDepartment, getSchoolScopedDocuments, getStudentsBySchool
} from '../../services/hybridService';
import { formatRelative, getInitials, getStatusColor, getStatusLabel } from '../../utils/helpers';
import './Reports.css';

export default function Reports() {
  const { userProfile, isHOS, isHOD, departmentId } = useAuth();
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [placements, setPlacements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        let result;
      if (isHOS) {
        const [sts, mts, pts] = await Promise.all([
          getStudentsBySchool(userProfile.school),
          getSchoolScopedDocuments('meetings', userProfile.school, 'meetingDate', 'desc', 500),
          getSchoolScopedDocuments('placements', userProfile.school, 'createdAt', 'desc', 500),
        ]);
        result = { students: sts, meetings: mts, placements: pts, mentors: [] };
      } else if (isHOD) {
        const [sts, mts, pts, deptMentors] = await Promise.all([
          getStudentsByDepartment(departmentId),
          getMeetingsByDepartment(departmentId),
          queryDocuments('placements', [{ field: 'departmentId', op: '==', value: departmentId }]),
          getMentorsByDepartment(departmentId),
        ]);
        result = { students: sts, meetings: mts, placements: pts, mentors: deptMentors };
      } else {
        const [sts, mts, pts] = await Promise.all([
          getStudentsByMentor(userProfile.id),
          getMeetingsByMentor(userProfile.id),
          queryDocuments('placements', [{ field: 'mentorId', op: '==', value: userProfile.id }]),
        ]);
        result = { students: sts, meetings: mts, placements: pts, mentors: [] };
      }
        if (active) {
          setStudents(result.students);
          setMeetings(result.meetings);
          setPlacements(result.placements);
          setMentors(result.mentors);
        }
      } catch (error) {
        console.error('Failed to load reports:', error);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [departmentId, isHOD, isHOS, userProfile.id, userProfile.school]);

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;

  // ─── Computed stats ──────────────────────────────────────────────────────────
  const now = new Date();
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const total = students.length;
  const placed = students.filter(s => s.placementStatus === 'placed').length;
  const ready = students.filter(s => s.placementStatus === 'ready' || s.placementStatus === 'placed').length;
  const placementRatio = total > 0 ? Math.round((placed / total) * 100) : 0;
  const readinessRatio = total > 0 ? Math.round((ready / total) * 100) : 0;

  const atRiskStudents = students.filter(s => {
    if (!s.lastInteractionDate && !s.lastMeetingDate) return true;
    const d = (s.lastInteractionDate || s.lastMeetingDate);
    const dt = d?.toDate ? d.toDate() : new Date(d);
    return dt < thirtyDaysAgo;
  });

  const thisMonthMeetings = meetings.filter(m => {
    const d = m.meetingDate?.toDate ? m.meetingDate.toDate() : m.meetingDate ? new Date(m.meetingDate) : null;
    return d && d >= monthStart;
  });

  const compliantStudents = total - atRiskStudents.length;
  const complianceRate = total > 0 ? Math.round((compliantStudents / total) * 100) : 100;

  const pendingFollowUps = students.filter(s => {
    if (!s.nextFollowUpDate && !s.nextMeetingDate) return false;
    const fd = (s.nextFollowUpDate || s.nextMeetingDate);
    const dt = fd?.toDate ? fd.toDate() : new Date(fd);
    return dt <= now;
  });

  const offersTotal = placements.filter(p => p.finalResult === 'offered').length;
  const rejected = placements.filter(p => p.finalResult === 'rejected').length;

  // Rejection reason breakdown
  const rejectionReasons = {};
  placements.filter(p => p.finalResult === 'rejected' && p.rejectionReason).forEach(p => {
    rejectionReasons[p.rejectionReason] = (rejectionReasons[p.rejectionReason] || 0) + 1;
  });
  const rejectionEntries = Object.entries(rejectionReasons).sort((a, b) => b[1] - a[1]);

  // Rejection stage breakdown
  const rejectionStages = {};
  placements.filter(p => p.finalResult === 'rejected' && p.rejectionStage).forEach(p => {
    rejectionStages[p.rejectionStage] = (rejectionStages[p.rejectionStage] || 0) + 1;
  });
  const rejectionStageEntries = Object.entries(rejectionStages).sort((a, b) => b[1] - a[1]);

  // Interaction type frequency
  const interactionTypes = {};
  meetings.forEach(m => {
    const t = m.interactionType || m.meetingType || 'Unknown';
    interactionTypes[t] = (interactionTypes[t] || 0) + 1;
  });
  const interactionTypeEntries = Object.entries(interactionTypes).sort((a, b) => b[1] - a[1]);

  // Root cause frequency
  const rootCauses = {};
  meetings.filter(m => m.rootCause && m.rootCause !== 'None').forEach(m => {
    rootCauses[m.rootCause] = (rootCauses[m.rootCause] || 0) + 1;
  });
  const rootCauseEntries = Object.entries(rootCauses).sort((a, b) => b[1] - a[1]);

  // Pending tasks total
  const totalPendingTasks = students.reduce((s, st) => s + (st.pendingTasks || 0), 0);
  const completedInteractions = meetings.length;

  function exportReport() {
    const rows = [['Metric', 'Value'], ['Students', total], ['Placed', placed], ['Placement ratio', `${placementRatio}%`], ['Interactions', completedInteractions], ['Pending follow-ups', pendingFollowUps.length], ['At risk', atRiskStudents.length], ['Offers', offersTotal]];
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); link.download = `sprs-report-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(link.href);
  }

  // ─── MENTOR REPORT ────────────────────────────────────────────────────────
  if (!isHOS && !isHOD) {
    return (
      <div className="reports-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">My Mentor Performance Report</h1>
            <p className="page-subtitle">{userProfile?.name} — {userProfile?.departmentName || 'AI/ML Department'}</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={exportReport}><Download size={15}/> Export report</button>
        </div>

        {/* Mentor KPI Summary */}
        <div className="grid grid-3 mb-3">
          <StatCard label="My Students" value={total} color="#4F46E5" />
          <StatCard label="Interactions Logged" value={completedInteractions} color="#059669" />
          <StatCard label="This Month" value={thisMonthMeetings.length} color="#2563EB" />
          <StatCard label="Pending Follow-ups" value={pendingFollowUps.length} color="#D97706" />
          <StatCard label="Pending Actions" value={totalPendingTasks} color="#EF4444" />
          <StatCard label="Students Placed" value={placed} color="#059669" />
        </div>

        {/* Students At Risk */}
        {atRiskStudents.length > 0 && (
          <div className="card card-body mb-4" style={{ borderLeft: '4px solid #DC2626' }}>
            <h2 className="text-base font-bold mb-3 text-danger flex items-center gap-1">
              <AlertTriangle size={18}/> Students Without Interaction in 30+ Days ({atRiskStudents.length})
            </h2>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr><th>Student</th><th>Reg No</th><th>Last Interaction</th><th>Placement</th></tr>
                </thead>
                <tbody>
                  {atRiskStudents.map(s => (
                    <tr key={s.id} className="table-row-clickable" onClick={() => navigate(`/students/${s.id}`)} style={{ cursor: 'pointer' }}>
                      <td><div className="flex items-center gap-2"><div className="avatar avatar-sm" style={{ background: '#EF4444' }}>{(s.photoURL || s.avatarUrl) ? <img src={s.photoURL || s.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} /> : getInitials(s.name)}</div><strong>{s.name}</strong></div></td>
                      <td className="font-mono text-sm">{s.registrationNo}</td>
                      <td className="text-sm text-danger">{s.lastInteractionDate || s.lastMeetingDate ? formatRelative(s.lastInteractionDate || s.lastMeetingDate) : 'Never'}</td>
                      <td><span className="badge" style={{ backgroundColor: getStatusColor(s.placementStatus) + '20', color: getStatusColor(s.placementStatus) }}>{getStatusLabel(s.placementStatus)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Interaction Type Breakdown */}
        {interactionTypeEntries.length > 0 && (
          <div className="card card-body mb-3">
            <h2 className="text-base font-bold mb-2">Interaction Types Logged</h2>
            <FrequencyBars entries={interactionTypeEntries} total={completedInteractions} color="#6366F1" />
          </div>
        )}

        {/* My Students Placement Summary */}
        <div className="card card-body mb-3">
          <h2 className="text-base font-bold mb-3">My Students — Placement Status</h2>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr><th>Student</th><th>Reg No</th><th>CGPA</th><th>Placement Status</th><th>Last Interaction</th></tr>
              </thead>
              <tbody>
                {students.map(s => (
                  <tr key={s.id} className="table-row-clickable" onClick={() => navigate(`/students/${s.id}`)} style={{ cursor: 'pointer' }}>
                    <td><strong>{s.name}</strong></td>
                    <td className="font-mono text-sm">{s.registrationNo}</td>
                    <td><strong>{s.cgpa || '—'}</strong></td>
                    <td><span className="badge" style={{ backgroundColor: getStatusColor(s.placementStatus) + '20', color: getStatusColor(s.placementStatus) }}>{getStatusLabel(s.placementStatus)}</span></td>
                    <td className="text-xs text-muted">{s.lastInteractionDate || s.lastMeetingDate ? formatRelative(s.lastInteractionDate || s.lastMeetingDate) : 'Never'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ─── HOD REPORT ───────────────────────────────────────────────────────────
  if (isHOD) {
    return (
      <div className="reports-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Department Health Report</h1>
            <p className="page-subtitle">{userProfile?.departmentName || 'Department'} — Comprehensive Analytics</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={exportReport}><Download size={15}/> Export report</button>
        </div>

        {/* HOD KPI Summary */}
        <div className="grid grid-3 mb-3">
          <StatCard label="Total Students" value={total} color="#4F46E5" />
          <StatCard label="Interaction Compliance" value={`${complianceRate}%`} color="#059669" />
          <StatCard label="At Risk (30+ days)" value={atRiskStudents.length} color="#DC2626" />
          <StatCard label="Placed" value={placed} color="#059669" />
          <StatCard label="Placement Ratio" value={`${placementRatio}%`} color="#2563EB" />
          <StatCard label="Pending Follow-ups" value={pendingFollowUps.length} color="#D97706" />
        </div>

        {/* Mentor Activity Compliance Table */}
        {mentors.filter(m => m.role === 'mentor' || m.isAlsoMentor).length > 0 && (
          <div className="card card-body mb-3">
            <h2 className="text-base font-bold mb-2">Faculty Mentor Activity Compliance</h2>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr><th>Mentor</th><th>Assigned Students</th><th>Role</th><th>Verification</th></tr>
                </thead>
                <tbody>
                  {mentors.filter(m => m.role === 'mentor' || m.isAlsoMentor).map(m => (
                    <tr key={m.id}>
                      <td><div className="flex items-center gap-2"><div className="avatar avatar-sm" style={{ background: '#6366F1' }}>{(m.photoURL || m.avatarUrl) ? <img src={m.photoURL || m.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} /> : getInitials(m.name)}</div><strong>{m.name}</strong></div></td>
                      <td><strong>{m.assignedStudents || 0}</strong></td>
                      <td><span className={`badge ${m.role === 'hod' ? 'badge-primary' : 'badge-info'}`}>{m.role === 'hod' ? 'HOD + Mentor' : 'Faculty Mentor'}</span></td>
                      <td><span className={`badge ${m.isVerified !== false ? 'badge-success' : 'badge-warning'}`}>{m.isVerified !== false ? 'Verified' : 'Pending'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Placement Breakdown */}
        <div className="grid grid-2 mb-3">
          {rejectionStageEntries.length > 0 && (
            <div className="card card-body">
              <h2 className="text-base font-bold mb-2">Rejection Stage Breakdown</h2>
              <FrequencyBars entries={rejectionStageEntries} total={rejected || 1} color="#EF4444" />
            </div>
          )}
          {rejectionEntries.length > 0 && (
            <div className="card card-body">
              <h2 className="text-base font-bold mb-2">Top Rejection Reasons</h2>
              <FrequencyBars entries={rejectionEntries} total={rejected || 1} color="#F59E0B" />
            </div>
          )}
        </div>

        {/* Root Cause Analysis */}
        {rootCauseEntries.length > 0 && (
          <div className="card card-body mb-3">
            <h2 className="text-base font-bold mb-2">Department-Wide Obstacle Analysis</h2>
            <FrequencyBars entries={rootCauseEntries} total={meetings.length || 1} color="#6366F1" />
          </div>
        )}

        {/* At-Risk Students */}
        {atRiskStudents.length > 0 && (
          <div className="card card-body mb-4" style={{ borderLeft: '4px solid #DC2626' }}>
            <h2 className="text-base font-bold mb-3 text-danger flex items-center gap-1">
              <AlertTriangle size={18}/> Students Without Interaction — 30+ Days ({atRiskStudents.length})
            </h2>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr><th>Student</th><th>Reg No</th><th>Mentor</th><th>Last Interaction</th><th>Placement</th></tr>
                </thead>
                <tbody>
                  {atRiskStudents.map(s => (
                    <tr key={s.id} className="table-row-clickable" onClick={() => navigate(`/students/${s.id}`)} style={{ cursor: 'pointer' }}>
                      <td><strong>{s.name}</strong></td>
                      <td className="font-mono text-sm">{s.registrationNo}</td>
                      <td className="text-sm">{s.mentorName || '—'}</td>
                      <td className="text-sm text-danger">{s.lastInteractionDate || s.lastMeetingDate ? formatRelative(s.lastInteractionDate || s.lastMeetingDate) : 'Never'}</td>
                      <td><span className="badge" style={{ backgroundColor: getStatusColor(s.placementStatus) + '20', color: getStatusColor(s.placementStatus) }}>{getStatusLabel(s.placementStatus)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Interaction Type Coverage */}
        {interactionTypeEntries.length > 0 && (
          <div className="card card-body mb-3">
            <h2 className="text-base font-bold mb-2">Interaction Coverage by Type</h2>
            <FrequencyBars entries={interactionTypeEntries} total={meetings.length || 1} color="#6366F1" />
          </div>
        )}
      </div>
    );
  }

  // ─── HOS SCHOOL REPORT ────────────────────────────────────────────────────
  return (
    <div className="reports-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">School Performance Report</h1>
          <p className="page-subtitle">{userProfile?.school || 'Assigned school'} — Monitoring and analytics</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={exportReport}><Download size={15}/> Export report</button>
      </div>

      {/* University KPI Summary */}
      <div className="grid grid-3 mb-3">
        <StatCard label="Total Students" value={total} color="#4F46E5" />
        <StatCard label="Total Interactions" value={completedInteractions} color="#059669" />
        <StatCard label="Students Placed" value={placed} color="#059669" />
        <StatCard label="Placement Ratio" value={`${placementRatio}%`} color="#2563EB" />
        <StatCard label="Readiness Rate" value={`${readinessRatio}%`} color="#7C3AED" />
        <StatCard label="Students At Risk" value={atRiskStudents.length} color="#DC2626" />
      </div>

      {/* Placement Breakdown */}
      <div className="grid grid-3 mb-3">
        <div className="card card-body">
          <div className="text-sm font-bold text-muted">Placement Ratio</div>
          <div className="text-2xl font-bold text-success mt-1">{placementRatio}%</div>
          <div className="text-xs text-muted mt-0.5">{placed} Placed of {total} Students</div>
        </div>
        <div className="card card-body">
          <div className="text-sm font-bold text-muted">Total Offers Received</div>
          <div className="text-2xl font-bold text-primary mt-1">{offersTotal}</div>
          <div className="text-xs text-muted mt-0.5">Across all placement drives</div>
        </div>
        <div className="card card-body">
          <div className="text-sm font-bold text-muted">Interactions This Month</div>
          <div className="text-2xl font-bold mt-1">{thisMonthMeetings.length}</div>
          <div className="text-xs text-muted mt-0.5">Avg: {total > 0 ? (completedInteractions / total).toFixed(1) : 0} per student overall</div>
        </div>
      </div>

      {/* Rejection Stage & Reason Analysis */}
      <div className="grid grid-2 mb-3">
        {rejectionStageEntries.length > 0 && (
          <div className="card card-body">
            <h2 className="text-base font-bold mb-2">Rejection Stage Breakdown</h2>
            <FrequencyBars entries={rejectionStageEntries} total={rejected || 1} color="#EF4444" />
          </div>
        )}
        {rejectionEntries.length > 0 && (
          <div className="card card-body">
            <h2 className="text-base font-bold mb-2">Top Rejection Reasons</h2>
            <FrequencyBars entries={rejectionEntries} total={rejected || 1} color="#F59E0B" />
          </div>
        )}
      </div>

      {/* Root Cause Analysis */}
      {rootCauseEntries.length > 0 && (
        <div className="card card-body mb-3">
          <h2 className="text-base font-bold mb-2">University-Wide Obstacle Analysis</h2>
          <FrequencyBars entries={rootCauseEntries} total={meetings.length || 1} color="#6366F1" />
        </div>
      )}

      {/* Interaction Coverage */}
      {interactionTypeEntries.length > 0 && (
        <div className="card card-body mb-3">
          <h2 className="text-base font-bold mb-2">Interaction Type Coverage</h2>
          <FrequencyBars entries={interactionTypeEntries} total={meetings.length || 1} color="#2563EB" />
        </div>
      )}
    </div>
  );
}

// ─── Shared Helper Components ─────────────────────────────────────────────────

function StatCard({ label, value, color }) {
  return (
    <div className="card card-body">
      <div className="text-sm font-bold text-muted">{label}</div>
      <div className="text-2xl font-bold mt-1" style={{ color }}>{value}</div>
    </div>
  );
}

function FrequencyBars({ entries, total, color }) {
  return (
    <div className="flex-col gap-2">
      {entries.map(([label, count]) => (
        <div key={label} className="rootcause-bar">
          <span className="rootcause-label">{label}</span>
          <div className="rootcause-track">
            <div
              className="rootcause-fill"
              style={{ width: `${Math.min(100, (count / total) * 100)}%`, background: color }}
            >
              {count}x
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
