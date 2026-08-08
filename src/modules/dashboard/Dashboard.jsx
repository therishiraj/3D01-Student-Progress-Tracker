import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, BriefcaseBusiness, Building2, CalendarClock,
  CheckCircle2, ClipboardList, GraduationCap, MessageSquareText, Plus,
  UserCheck, UserRoundCheck, Users, ShieldAlert, FileText, Download, ShieldCheck, UserX, Eye,
  TrendingUp, Award, BarChart3, Clock, AlertCircle
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getDepartmentsBySchool, getMentorsByDepartment,
  getMeetingsByDepartment, getMeetingsByMentor, getSchoolScopedDocuments,
  getStudentsByDepartment, getStudentsByMentor, getStudentsBySchool, queryDocuments
} from '../../services/hybridService';
import { daysSince, formatRelative, getInitials, getStatusLabel } from '../../utils/helpers';
import CompanyDetailModal from '../placements/CompanyDetailModal';
import './Dashboard.css';

export default function Dashboard() {
  const { userProfile, isHOS, isHOD, canActAsMentor, departmentId } = useAuth();
  const [data, setData] = useState({
    students: [],
    interactions: [],
    placements: [],
    mentors: [],
    departments: []
  });
  const [loading, setLoading] = useState(true);
  const [selectedCompanyModal, setSelectedCompanyModal] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    async function loadDashboardData() {
      try {
        let result;
        if (isHOS) {
          const school = userProfile.school || 'School of Computing and AI';
          const [students, interactions, placements, departments] = await Promise.all([
            getStudentsBySchool(school),
            getSchoolScopedDocuments('meetings', school, 'meetingDate', 'desc', 500),
            getSchoolScopedDocuments('placements', school, 'createdAt', 'desc', 500),
            getDepartmentsBySchool(school),
          ]);
          result = { students, interactions, placements, departments, mentors: [] };
        } else if (isHOD) {
          const [students, interactions, placements, mentors] = await Promise.all([
            getStudentsByDepartment(departmentId),
            getMeetingsByDepartment(departmentId),
            queryDocuments('placements', [{ field: 'departmentId', op: '==', value: departmentId }], 'createdAt', 'desc', 300),
            getMentorsByDepartment(departmentId),
          ]);
          result = {
            students,
            interactions,
            placements,
            mentors: mentors.filter(u => u.role === 'mentor' || u.isAlsoMentor),
            departments: []
          };
        } else if (canActAsMentor) {
          const [students, interactions, placements] = await Promise.all([
            getStudentsByMentor(userProfile.id),
            getMeetingsByMentor(userProfile.id),
            queryDocuments('placements', [{ field: 'mentorId', op: '==', value: userProfile.id }], 'createdAt', 'desc', 300),
          ]);
          result = { students, interactions, placements, mentors: [], departments: [] };
        } else {
          result = { students: [], interactions: [], placements: [], mentors: [], departments: [] };
        }

        if (active) setData(result);
      } catch (error) {
        console.error('Failed to load RBAC dashboard:', error);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboardData();
    return () => { active = false; };
  }, [canActAsMentor, departmentId, isHOD, isHOS, userProfile.id, userProfile.school]);

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner" />
        <span className="mt-2 text-sm text-muted">Loading {isHOS ? 'School Analytics' : isHOD ? 'Department Master Control' : 'Faculty Workspace'}...</span>
      </div>
    );
  }

  return (
    <>
      {selectedCompanyModal && (
        <CompanyDetailModal company={selectedCompanyModal} onClose={() => setSelectedCompanyModal(null)} />
      )}

      {isHOS ? (
        <HOSDashboardView data={data} userProfile={userProfile} navigate={navigate} onSelectCompany={setSelectedCompanyModal} />
      ) : isHOD ? (
        <HODDashboardView data={data} userProfile={userProfile} navigate={navigate} onSelectCompany={setSelectedCompanyModal} />
      ) : (
        <MentorDashboardView data={data} userProfile={userProfile} navigate={navigate} onSelectCompany={setSelectedCompanyModal} />
      )}
    </>
  );
}

/* ═════════════════════════════════════════════════════════════════════════════
   1. HOS DASHBOARD (HEAD OF SCHOOL) — COMPREHENSIVE SCHOOL ANALYTICS
   ═════════════════════════════════════════════════════════════════════════════ */
function HOSDashboardView({ data, userProfile, navigate, onSelectCompany }) {
  const { students, interactions, placements, departments } = data;

  // departmentName is never actually written on placement records — only the real
  // departmentId FK is (on the record itself or the linked student). Resolve the
  // display name from the departments collection instead of the always-blank string.
  const deptNameById = {};
  departments.forEach(d => { deptNameById[d.id] = d.name; });
  const studentDeptId = {};
  students.forEach(s => { studentDeptId[s.id] = s.departmentId; });
  function resolvePlacementDeptName(p) {
    const deptId = p.departmentId || studentDeptId[p.studentId];
    return deptNameById[deptId] || p.departmentName || 'Unmapped Department';
  }

  const schoolName = userProfile.school || 'School of Computing and AI';
  const userPhoto = userProfile?.photoURL || userProfile?.avatarUrl;
  
  // Placement Analytics
  const placedCount = students.filter(s => s.placementStatus === 'placed').length;
  const higherStudiesCount = students.filter(s => s.placementStatus === 'higher_studies').length;
  const unplacedCount = students.filter(s => s.placementStatus === 'unplaced' || !s.placementStatus || s.placementStatus === 'not_started').length;
  const placementRate = students.length ? Math.round((placedCount / students.length) * 100) : 0;
  
  // Interaction Analytics
  const now = new Date();
  const meetingsThisMonth = interactions.filter(m => {
    if (!m.meetingDate) return false;
    const d = m.meetingDate?.toDate ? m.meetingDate.toDate() : new Date(m.meetingDate);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  const avgMeetingsPerStudent = students.length ? (interactions.length / students.length).toFixed(1) : '0';

  // Academic Risk Analytics
  const inactiveStudents = students.filter(s => {
    const lastDate = s.lastInteractionDate || s.lastMeetingDate;
    return !lastDate || daysSince(lastDate) > 30;
  });
  const lowAttendanceStudents = students.filter(s => Number(s.attendance || 100) < 75);
  const lowCgpaStudents = students.filter(s => Number(s.cgpa || 10) < 6.0);

  // Resume Analytics
  const resumeApproved = students.filter(s => s.resumeStatus === 'approved' || s.resumeStatus === 'final').length;
  const resumePending = students.filter(s => s.resumeStatus === 'not_reviewed' || !s.resumeStatus).length;
  const resumeNeedsUpdate = students.filter(s => s.resumeStatus === 'needs_update').length;

  return (
    <div className="dashboard-container">
      {/* Header Banner */}
      <header className="page-header">
        <div className="flex items-center gap-3">
          {userPhoto ? (
            <img src={userPhoto} className="avatar" style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover' }} alt={userProfile?.name} />
          ) : (
            <div className="avatar" style={{ width: 52, height: 52, borderRadius: '50%', fontSize: '1.2rem' }}>{getInitials(userProfile?.name)}</div>
          )}
          <div>
            <h1 className="page-title">{schoolName} Analytics</h1>
            <p className="page-subtitle">Overall School Performance & Operational Analytics — Welcome, {userProfile.name}</p>
          </div>
        </div>
      </header>

      {/* Primary School Analytics Metrics */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Enrolled Students</span>
            <div className="kpi-icon-wrapper"><GraduationCap size={20} /></div>
          </div>
          <div className="kpi-value">{students.length}</div>
          <div className="kpi-subtext">{departments.length} Departments</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Placement Rate</span>
            <div className="kpi-icon-wrapper"><CheckCircle2 size={20} /></div>
          </div>
          <div className="kpi-value text-success">{placementRate}%</div>
          <div className="kpi-subtext">{placedCount} Placed • {higherStudiesCount} Higher Studies</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Interactions Logged</span>
            <div className="kpi-icon-wrapper"><MessageSquareText size={20} /></div>
          </div>
          <div className="kpi-value">{interactions.length}</div>
          <div className="kpi-subtext">{meetingsThisMonth} This Month • Avg {avgMeetingsPerStudent}/student</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Inactive (&gt; 30 Days)</span>
            <div className="kpi-icon-wrapper"><Clock size={20} /></div>
          </div>
          <div className="kpi-value text-danger">{inactiveStudents.length}</div>
          <div className="kpi-subtext">{lowAttendanceStudents.length} Low Attendance (&lt; 75%)</div>
        </div>
      </section>

      {/* Secondary Analytics Cards */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Resume Pipeline</span>
            <div className="kpi-icon-wrapper"><FileText size={20} /></div>
          </div>
          <div className="kpi-value text-success">{resumeApproved}</div>
          <div className="kpi-subtext">{resumePending} Unreviewed • {resumeNeedsUpdate} Needs Update</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Placement Events</span>
            <div className="kpi-icon-wrapper"><BriefcaseBusiness size={20} /></div>
          </div>
          <div className="kpi-value">{placements.length}</div>
          <div className="kpi-subtext">{placements.filter(p => p.finalResult === 'offered').length} Job Offers</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Academic Risk (&lt; 6.0 CGPA)</span>
            <div className="kpi-icon-wrapper"><AlertCircle size={20} /></div>
          </div>
          <div className="kpi-value text-warning">{lowCgpaStudents.length}</div>
          <div className="kpi-subtext">Students Needing Academic Guidance</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Unplaced Students</span>
            <div className="kpi-icon-wrapper"><UserX size={20} /></div>
          </div>
          <div className="kpi-value text-warning">{unplacedCount}</div>
          <div className="kpi-subtext">Active Placement Seeking</div>
        </div>
      </section>

      {/* Analytics Links Bar */}
      <section className="quick-action-card">
        <div className="flex-between flex-wrap gap-3">
          <div>
            <h3 className="font-bold text-base">School Reports & Data Access</h3>
            <p className="text-xs text-muted">Export analytical datasets and departmental structures</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Link to="/reports" className="btn btn-secondary">
              <FileText size={16} /> School Reports
            </Link>
            <Link to="/settings" className="btn btn-outline">
              <Building2 size={16} /> Department Structure
            </Link>
          </div>
        </div>
      </section>

      {/* Comprehensive Department Performance Table */}
      <section className="dashboard-section-card">
        <header className="mb-3">
          <h2 className="text-lg font-bold">Department Analytics Summary</h2>
          <p className="text-xs text-muted">Complete metrics for all departments under {schoolName}</p>
        </header>

        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Department Name</th>
                <th>Enrolled Students</th>
                <th>Interactions</th>
                <th>Avg Meetings / Student</th>
                <th>Placed</th>
                <th>Placement Rate</th>
                <th>Inactive (&gt; 30 Days)</th>
                <th>Low Attendance (&lt; 75%)</th>
              </tr>
            </thead>
            <tbody>
              {departments.map(dept => {
                const deptStudents = students.filter(s => s.departmentId === dept.id);
                const deptMeetings = interactions.filter(m => m.departmentId === dept.id);
                const deptPlaced = deptStudents.filter(s => s.placementStatus === 'placed').length;
                const deptInactive = deptStudents.filter(s => {
                  const d = s.lastInteractionDate || s.lastMeetingDate;
                  return !d || daysSince(d) > 30;
                }).length;
                const deptLowAtt = deptStudents.filter(s => Number(s.attendance || 100) < 75).length;
                const deptPlacementRate = deptStudents.length ? Math.round((deptPlaced / deptStudents.length) * 100) : 0;
                const deptAvgMeetings = deptStudents.length ? (deptMeetings.length / deptStudents.length).toFixed(1) : '0';

                return (
                  <tr key={dept.id}>
                    <td>
                      <strong>{dept.name}</strong>
                      <div className="text-xs text-muted">{dept.shortName}</div>
                    </td>
                    <td>{deptStudents.length}</td>
                    <td>{deptMeetings.length}</td>
                    <td>{deptAvgMeetings}</td>
                    <td>{deptPlaced}</td>
                    <td><strong>{deptPlacementRate}%</strong></td>
                    <td>
                      <span className={deptInactive > 0 ? 'badge badge-danger' : 'badge badge-gray'}>{deptInactive}</span>
                    </td>
                    <td>
                      <span className={deptLowAtt > 0 ? 'badge badge-warning' : 'badge badge-gray'}>{deptLowAtt}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* School Inactive Student Registry (> 30 Days Inactive) */}
      {inactiveStudents.length > 0 && (
        <section className="dashboard-section-card at-risk-card">
          <header className="mb-3">
            <h2 className="at-risk-title">
              <Clock size={22} /> Inactive Student Registry (&gt; 30 Days Without Interaction)
            </h2>
            <p className="text-xs text-muted">Students across all departments requiring faculty interaction</p>
          </header>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Reg No</th>
                  <th>Department</th>
                  <th>Assigned Mentor</th>
                  <th>CGPA</th>
                  <th>Attendance</th>
                  <th>Last Interaction</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {inactiveStudents.slice(0, 15).map(s => {
                  const studentAvatar = s.photoURL || s.avatarUrl;
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          {studentAvatar ? (
                            <img src={studentAvatar} className="avatar avatar-sm" alt={s.name} />
                          ) : (
                            <div className="avatar avatar-sm">{getInitials(s.name)}</div>
                          )}
                          <strong>{s.name}</strong>
                        </div>
                      </td>
                      <td className="font-mono text-sm">{s.registrationNo}</td>
                      <td className="text-sm">{s.departmentName || 'Department'}</td>
                      <td className="text-sm">{s.mentorName || 'Unassigned'}</td>
                      <td className="text-sm">{s.cgpa || 'N/A'}</td>
                      <td className="text-sm">{s.attendance ? `${s.attendance}%` : 'N/A'}</td>
                      <td className="text-sm text-danger font-bold">{s.lastInteractionDate || s.lastMeetingDate ? formatRelative(s.lastInteractionDate || s.lastMeetingDate) : 'Never'}</td>
                      <td>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(`/students/${s.id}`)}>
                          <Eye size={14} /> View Record
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* School Company Master Registry & Drive Outcomes */}
      {placements.length > 0 && (() => {
        const companyAggregates = placements.reduce((acc, p) => {
          const cName = (p.company || '').trim();
          if (!cName) return acc;
          if (!acc[cName]) {
            acc[cName] = {
              name: cName,
              totalRegistered: 0,
              departments: new Set(),
              offers: 0,
              inProgress: 0,
              rejected: 0,
            };
          }
          const item = acc[cName];
          item.totalRegistered += 1;
          if (p.departmentId || p.departmentName || studentDeptId[p.studentId]) item.departments.add(resolvePlacementDeptName(p));
          if (p.finalResult === 'offered') item.offers += 1;
          else if (p.finalResult === 'rejected') item.rejected += 1;
          else item.inProgress += 1;
          return acc;
        }, {});

        const companyList = Object.values(companyAggregates);

        return (
          <section className="dashboard-section-card">
            <header className="mb-3">
              <h2 className="text-lg font-bold">School Company Master Registry & Drive Outcomes</h2>
              <p className="text-xs text-muted">Click any company row to view candidates organized department-wise</p>
            </header>

            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Total Registered</th>
                    <th>Active</th>
                    <th>Offered</th>
                    <th>Rejected</th>
                    <th>Departments</th>
                    <th>Success Rate</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {companyList.map(c => {
                    const deptsCount = c.departments.size;
                    const successRate = c.totalRegistered ? Math.round((c.offers / c.totalRegistered) * 100) : 0;
                    return (
                      <tr
                        key={c.name}
                        className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
                        onClick={() => onSelectCompany(c)}
                      >
                        <td>
                          <div className="flex items-center gap-2">
                            <Building2 size={16} className="text-orange-500" />
                            <strong>{c.name}</strong>
                          </div>
                        </td>
                        <td><strong>{c.totalRegistered}</strong></td>
                        <td><span className="badge badge-info">{c.inProgress}</span></td>
                        <td className="font-bold text-success">{c.offers}</td>
                        <td><span className="badge badge-danger">{c.rejected}</span></td>
                        <td><span className="badge badge-gray">{deptsCount} Depts</span></td>
                        <td><strong>{successRate}%</strong></td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => { e.stopPropagation(); onSelectCompany(c); }}
                          >
                            <Eye size={14} /> Drill Down
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })()}
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════════════════
   2. HOD DASHBOARD (HEAD OF DEPARTMENT) — FULL CONTROL & OVERRIDE
   ═════════════════════════════════════════════════════════════════════════════ */
function HODDashboardView({ data, userProfile, navigate, onSelectCompany }) {
  const { students, interactions, placements, mentors } = data;

  const deptName = userProfile.departmentName || 'Department';
  const userPhoto = userProfile?.photoURL || userProfile?.avatarUrl;
  const unassignedStudents = students.filter(s => !s.mentorId);
  const atRiskStudents = students.filter(s => {
    const lastDate = s.lastInteractionDate || s.lastMeetingDate;
    return !lastDate || daysSince(lastDate) > 30;
  });

  return (
    <div className="dashboard-container">
      {/* Header Banner */}
      <header className="page-header">
        <div className="flex items-center gap-3">
          {userPhoto ? (
            <img src={userPhoto} className="avatar" style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover' }} alt={userProfile?.name} />
          ) : (
            <div className="avatar" style={{ width: 52, height: 52, borderRadius: '50%', fontSize: '1.2rem' }}>{getInitials(userProfile?.name)}</div>
          )}
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="badge badge-primary"><ShieldCheck size={13} /> Department Admin & Supervisor Control</span>
              <span className="badge badge-warning">HOD FULL CONTROL</span>
            </div>
            <h1 className="page-title">{deptName} Control Center</h1>
            <p className="page-subtitle">Welcome, {userProfile.name}. Complete operational authority over department students, mentors, interactions, and overrides.</p>
          </div>
        </div>
      </header>

      {/* Department KPIs */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Department Students</span>
            <div className="kpi-icon-wrapper"><GraduationCap size={20} /></div>
          </div>
          <div className="kpi-value">{students.length}</div>
          <div className="kpi-subtext">Active Department Cohort</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Faculty Mentors</span>
            <div className="kpi-icon-wrapper"><Users size={20} /></div>
          </div>
          <div className="kpi-value">{mentors.length}</div>
          <div className="kpi-subtext">Assigned Department Mentors</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Unassigned Students</span>
            <div className="kpi-icon-wrapper"><UserX size={20} /></div>
          </div>
          <div className="kpi-value text-warning">{unassignedStudents.length}</div>
          <div className="kpi-subtext">Requires Mentor Allocation</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">At-Risk Students (30+ Days)</span>
            <div className="kpi-icon-wrapper"><AlertTriangle size={20} /></div>
          </div>
          <div className="kpi-value text-danger">{atRiskStudents.length}</div>
          <div className="kpi-subtext">Pending Mentor Meetings</div>
        </div>
      </section>

      {/* Quick Action Commands */}
      <section className="quick-action-card">
        <div className="flex-between flex-wrap gap-3">
          <div>
            <h3 className="font-bold text-base">HOD Department Command</h3>
            <p className="text-xs text-muted">Manage, Oversee & Override Department Records</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Link to="/students/add" className="btn btn-primary font-bold">
              <Plus size={16} /> Add Student to Dept
            </Link>
            <Link to="/students" className="btn btn-secondary">
              <UserCheck size={16} /> Assign Mentees
            </Link>
            <Link to="/reports" className="btn btn-secondary">
              <FileText size={16} /> Department Reports
            </Link>
            <Link to="/settings" className="btn btn-outline">
              <ShieldCheck size={16} /> Audit Logs & Settings
            </Link>
          </div>
        </div>
      </section>

      {/* Mentor Capacity & Workload Matrix */}
      <section className="dashboard-section-card">
        <header className="mb-3">
          <h2 className="text-lg font-bold">Department Faculty Mentors Workload</h2>
          <p className="text-xs text-muted">Mentee allocations and interaction activity per faculty member</p>
        </header>

        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Mentor Name</th>
                <th>Email</th>
                <th>Designation</th>
                <th>Assigned Mentees</th>
                <th>Meetings Logged</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {mentors.map(m => {
                const mentorAvatar = m.photoURL || m.avatarUrl;
                const assignedMentees = students.filter(s => s.mentorId === m.id);
                const mMeetings = interactions.filter(i => i.mentorId === m.id);

                return (
                  <tr key={m.id}>
                    <td>
                      <div className="flex items-center gap-2">
                        {mentorAvatar ? (
                          <img src={mentorAvatar} className="avatar avatar-sm" alt={m.name} />
                        ) : (
                          <div className="avatar avatar-sm">{getInitials(m.name)}</div>
                        )}
                        <strong>{m.name}</strong>
                      </div>
                    </td>
                    <td className="text-sm text-muted">{m.email}</td>
                    <td className="text-sm">{m.designation || 'Faculty Mentor'}</td>
                    <td><span className="badge badge-primary">{assignedMentees.length} Mentees</span></td>
                    <td className="text-sm">{mMeetings.length} Meetings</td>
                    <td>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/students')}>
                        View Mentees
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Unassigned Students Queue */}
      {unassignedStudents.length > 0 && (
        <section className="dashboard-section-card">
          <header className="mb-3">
            <h2 className="text-lg font-bold text-warning">Unassigned Mentees Queue ({unassignedStudents.length})</h2>
            <p className="text-xs text-muted">Students requiring HOD mentor assignment</p>
          </header>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Reg No</th>
                  <th>Program & Semester</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {unassignedStudents.map(s => {
                  const studentAvatar = s.photoURL || s.avatarUrl;
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          {studentAvatar ? (
                            <img src={studentAvatar} className="avatar avatar-sm" alt={s.name} />
                          ) : (
                            <div className="avatar avatar-sm">{getInitials(s.name)}</div>
                          )}
                          <strong>{s.name}</strong>
                        </div>
                      </td>
                      <td className="font-mono text-sm">{s.registrationNo}</td>
                      <td className="text-sm">{s.program} • Sem {s.semester}</td>
                      <td>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/students/${s.id}/edit`)}>
                          Assign Mentor Now
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Department At-Risk Students */}
      {atRiskStudents.length > 0 && (
        <section className="dashboard-section-card at-risk-card">
          <header className="mb-3">
            <h2 className="at-risk-title">
              <AlertTriangle size={22} /> Department At-Risk Students (30+ Days Inactive)
            </h2>
            <p className="text-xs text-muted">HOD override and direct action access</p>
          </header>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Reg No</th>
                  <th>Assigned Mentor</th>
                  <th>Last Meeting</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {atRiskStudents.map(s => {
                  const studentAvatar = s.photoURL || s.avatarUrl;
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          {studentAvatar ? (
                            <img src={studentAvatar} className="avatar avatar-sm" alt={s.name} />
                          ) : (
                            <div className="avatar avatar-sm">{getInitials(s.name)}</div>
                          )}
                          <strong>{s.name}</strong>
                        </div>
                      </td>
                      <td className="font-mono text-sm">{s.registrationNo}</td>
                      <td className="text-sm">{s.mentorName || 'Unassigned'}</td>
                      <td className="text-sm text-danger font-bold">{s.lastInteractionDate || s.lastMeetingDate ? formatRelative(s.lastInteractionDate || s.lastMeetingDate) : 'Never'}</td>
                      <td>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(`/students/${s.id}`)}>
                          Override & Manage
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════════════════
   3. MENTOR DASHBOARD (FACULTY MENTOR) — ASSIGNED MENTEES OPERATIONAL WORKSPACE
   ═════════════════════════════════════════════════════════════════════════════ */
function MentorDashboardView({ data, userProfile, navigate, onSelectCompany }) {
  const { students, interactions, placements } = data;

  const userPhoto = userProfile?.photoURL || userProfile?.avatarUrl;
  const dueFollowUps = students.filter(s => {
    const raw = s.nextFollowUpDate || s.nextMeetingDate;
    if (!raw) return false;
    const d = raw?.toDate ? raw.toDate() : new Date(raw);
    return d <= new Date();
  });

  const needsAttention = students.filter(s => {
    const lastDate = s.lastInteractionDate || s.lastMeetingDate;
    return !lastDate || daysSince(lastDate) > 14;
  });

  const pendingResumes = students.filter(s => !s.resumeStatus || ['not_reviewed', 'needs_update'].includes(s.resumeStatus)).length;
  const placedCount = students.filter(s => s.placementStatus === 'placed').length;

  return (
    <div className="dashboard-container">
      {/* Header Banner */}
      <header className="page-header">
        <div className="flex items-center gap-3">
          {userPhoto ? (
            <img src={userPhoto} className="avatar" style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover' }} alt={userProfile?.name} />
          ) : (
            <div className="avatar" style={{ width: 52, height: 52, borderRadius: '50%', fontSize: '1.2rem' }}>{getInitials(userProfile?.name)}</div>
          )}
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="badge badge-primary"><ShieldCheck size={13} /> Faculty Mentoring Space</span>
              <span className="badge badge-gray">PERSONAL WORKSPACE</span>
            </div>
            <h1 className="page-title">Welcome, {userProfile.name}</h1>
            <p className="page-subtitle">Manage assigned student mentees, record 30-second interactions, and track placement outcomes.</p>
          </div>
        </div>
      </header>

      {/* Mentor KPIs */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">My Assigned Students</span>
            <div className="kpi-icon-wrapper"><Users size={20} /></div>
          </div>
          <div className="kpi-value">{students.length}</div>
          <div className="kpi-subtext">Personal Mentee List</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Follow-Ups Due</span>
            <div className="kpi-icon-wrapper"><CalendarClock size={20} /></div>
          </div>
          <div className="kpi-value text-warning">{dueFollowUps.length}</div>
          <div className="kpi-subtext">Scheduled Action Items</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Resume Review Pending</span>
            <div className="kpi-icon-wrapper"><FileText size={20} /></div>
          </div>
          <div className="kpi-value text-danger">{pendingResumes}</div>
          <div className="kpi-subtext">Needs Faculty Feedback</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Mentees Placed</span>
            <div className="kpi-icon-wrapper"><CheckCircle2 size={20} /></div>
          </div>
          <div className="kpi-value text-success">{placedCount}</div>
          <div className="kpi-subtext">Career Success Rate</div>
        </div>
      </section>

      {/* Quick Action Commands */}
      <section className="quick-action-card">
        <div className="flex-between flex-wrap gap-3">
          <div>
            <h3 className="font-bold text-base">Mentoring Commands</h3>
            <p className="text-xs text-muted">Record & Manage Assigned Mentees</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Link to="/students/add" className="btn btn-primary font-bold">
              <Plus size={16} /> Add Student
            </Link>
            <Link to="/students" className="btn btn-secondary">
              <GraduationCap size={16} /> My Students Directory
            </Link>
            <Link to="/interactions" className="btn btn-outline">
              <MessageSquareText size={16} /> Interaction Log
            </Link>
          </div>
        </div>
      </section>

      {/* Today's Follow-up Agenda */}
      {dueFollowUps.length > 0 && (
        <section className="dashboard-section-card">
          <header className="mb-3">
            <h2 className="text-lg font-bold text-warning">Follow-Up Agenda ({dueFollowUps.length} Students)</h2>
            <p className="text-xs text-muted">Mentees requiring follow-up meetings or reviews today</p>
          </header>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Reg No</th>
                  <th>Scheduled Review Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {dueFollowUps.map(s => {
                  const studentAvatar = s.photoURL || s.avatarUrl;
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          {studentAvatar ? (
                            <img src={studentAvatar} className="avatar avatar-sm" alt={s.name} />
                          ) : (
                            <div className="avatar avatar-sm">{getInitials(s.name)}</div>
                          )}
                          <strong>{s.name}</strong>
                        </div>
                      </td>
                      <td className="font-mono text-sm">{s.registrationNo}</td>
                      <td className="text-sm font-bold text-warning">{s.nextFollowUpDate ? formatRelative(s.nextFollowUpDate) : 'Overdue'}</td>
                      <td>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/students/${s.id}`)}>
                          Record Interaction
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Students Needing Attention (14+ Days) */}
      {needsAttention.length > 0 && (
        <section className="dashboard-section-card at-risk-card">
          <header className="mb-3">
            <h2 className="at-risk-title">
              <AlertTriangle size={22} /> Mentees Needing Attention (14+ Days Inactive)
            </h2>
            <p className="text-xs text-muted">Assigned students without recent mentoring interactions</p>
          </header>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Reg No</th>
                  <th>Last Meeting</th>
                  <th>Placement Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {needsAttention.map(s => {
                  const studentAvatar = s.photoURL || s.avatarUrl;
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          {studentAvatar ? (
                            <img src={studentAvatar} className="avatar avatar-sm" alt={s.name} />
                          ) : (
                            <div className="avatar avatar-sm">{getInitials(s.name)}</div>
                          )}
                          <strong>{s.name}</strong>
                        </div>
                      </td>
                      <td className="font-mono text-sm">{s.registrationNo}</td>
                      <td className="text-sm text-danger font-bold">{s.lastInteractionDate || s.lastMeetingDate ? formatRelative(s.lastInteractionDate || s.lastMeetingDate) : 'Never'}</td>
                      <td><span className="badge badge-warning">{getStatusLabel(s.placementStatus)}</span></td>
                      <td>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(`/students/${s.id}`)}>
                          Open Profile
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Recent Interactions Logged by Mentor */}
      <section className="dashboard-section-card">
        <header className="mb-3">
          <h2 className="text-lg font-bold">My Recent Interactions</h2>
          <p className="text-xs text-muted">Log of recent meetings conducted with assigned mentees</p>
        </header>

        {interactions.length === 0 ? (
          <p className="text-muted text-sm">No interactions recorded yet. Click "Record Interaction" on a student profile to get started.</p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Type</th>
                  <th>Summary</th>
                  <th>Meeting Date</th>
                </tr>
              </thead>
              <tbody>
                {interactions.slice(0, 5).map(m => (
                  <tr key={m.id}>
                    <td><strong>{m.studentName}</strong></td>
                    <td><span className="badge badge-primary">{m.interactionType || m.meetingType}</span></td>
                    <td className="text-sm">{m.summary}</td>
                    <td className="text-xs text-muted">{formatRelative(m.meetingDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}