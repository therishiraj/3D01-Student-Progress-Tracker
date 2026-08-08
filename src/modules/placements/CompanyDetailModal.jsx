import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Briefcase, CheckCircle2, AlertCircle, Building2, UserCheck, ChevronRight, Eye, User, ChevronDown, ChevronUp, GraduationCap, XCircle, Clock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getCompanyAnalyticsFull, getDepartments } from '../../services/hybridService';
import { formatRelative, getInitials, getStatusLabel } from '../../utils/helpers';
import PlacementJourneyDrawer from './PlacementJourneyDrawer';
import './CompanyDetailModal.css';

export default function CompanyDetailModal({ company, onClose }) {
  const { userProfile, isHOS, isHOD } = useAuth();
  const navigate = useNavigate();
  const [drives, setDrives] = useState([]);
  const [studentsMap, setStudentsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [expandedDepts, setExpandedDepts] = useState({});
  const [candidateJourney, setCandidateJourney] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [deptNameById, setDeptNameById] = useState({});

  // departmentName is never actually written on placement or student records — only the
  // real departmentId FK is. Resolve the display name from the departments collection
  // instead of trusting an always-blank string (that was the "General Department"/
  // "Department" catch-all bug).
  function resolveDeptName(drive, studentDoc) {
    const deptId = drive.departmentId || studentDoc?.departmentId;
    return deptNameById[deptId] || drive.departmentName || studentDoc?.departmentName || 'Unmapped Department';
  }

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const companyName = company?.name || company || '';
        const [{ drives: matchedDrives, studentMap }, deptList] = await Promise.all([
          getCompanyAnalyticsFull(companyName, userProfile),
          getDepartments(),
        ]);
        const deptMap = {};
        deptList.forEach(d => { deptMap[d.id] = d.name; });

        const initialExpanded = {};
        matchedDrives.forEach(d => {
          const studentDoc = studentMap[d.studentId];
          const deptId = d.departmentId || studentDoc?.departmentId;
          const deptName = deptMap[deptId] || d.departmentName || studentDoc?.departmentName || 'Unmapped Department';
          initialExpanded[deptName] = true;
        });

        if (active) {
          setDrives(matchedDrives);
          setStudentsMap(studentMap);
          setDeptNameById(deptMap);
          setExpandedDepts(initialExpanded);
        }
      } catch (err) {
        console.error('Failed to load company placement analytics from Firestore:', err);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();
    return () => { active = false; };
  }, [company, userProfile, refreshKey]);

  const companyDisplayName = company?.name || company || 'Company Analytics';

  const STAGES = [
    { key: 'eligible', label: 'Eligible' },
    { key: 'applied', label: 'Applied' },
    { key: 'oa', label: 'OA' },
    { key: 'gd', label: 'GD' },
    { key: 'technical', label: 'Technical' },
    { key: 'hr', label: 'HR' },
    { key: 'offer', label: 'Offer' },
  ];

  const stageCounts = {
    eligible: drives.length,
    applied: drives.filter(d => d.stage === 'applied' || d.stage === 'oa' || d.stage === 'gd' || d.stage === 'technical' || d.stage === 'hr' || d.stage === 'offer' || d.applied).length,
    oa: drives.filter(d => d.stage === 'oa' || d.stage === 'gd' || d.stage === 'technical' || d.stage === 'hr' || d.stage === 'offer' || (d.rejectionStage && d.rejectionStage !== 'Online Assessment')).length,
    gd: drives.filter(d => d.stage === 'gd' || d.stage === 'technical' || d.stage === 'hr' || d.stage === 'offer').length,
    technical: drives.filter(d => d.stage === 'technical' || d.stage === 'hr' || d.stage === 'offer').length,
    hr: drives.filter(d => d.stage === 'hr' || d.stage === 'offer').length,
    offer: drives.filter(d => d.stage === 'offer' || d.finalResult === 'offered').length,
  };

  const offeredCount = stageCounts.offer;
  const activeCount = drives.filter(d => d.finalResult === 'in_progress' || !d.finalResult).length;
  const rejectedCount = drives.filter(d => d.finalResult === 'rejected').length;

  const deptGrouped = drives.reduce((acc, d) => {
    const studentDoc = studentsMap[d.studentId] || {};
    const deptName = resolveDeptName(d, studentDoc);
    if (!acc[deptName]) {
      acc[deptName] = {
        name: deptName,
        total: 0,
        active: 0,
        offers: 0,
        rejected: 0,
        candidates: []
      };
    }
    const item = acc[deptName];
    item.total += 1;
    if (d.finalResult === 'offered') item.offers += 1;
    else if (d.finalResult === 'rejected') item.rejected += 1;
    else item.active += 1;
    item.candidates.push({ ...d, studentDoc });
    return acc;
  }, {});

  const departmentList = Object.values(deptGrouped);

  function toggleDepartment(deptName) {
    setExpandedDepts(prev => ({ ...prev, [deptName]: !prev[deptName] }));
  }

  return (
    <div className="photo-lightbox">
      <div className="card company-modal-container">
        {/* Modal Header */}
        <div className="company-modal-header">
          <div className="flex items-center gap-3">
            <div className="company-modal-icon"><Building2 size={24} /></div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="badge badge-primary">Company Master Registry</span>
                {isHOS && <span className="badge badge-info">School Executive Scope</span>}
                {isHOD && <span className="badge badge-warning">{userProfile.departmentName || 'Department'} Scope</span>}
                {!isHOS && !isHOD && <span className="badge badge-gray">Assigned Mentees</span>}
              </div>
              <h2 className="text-xl font-bold">{companyDisplayName}</h2>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}><X size={18} /></button>
        </div>

        <div className="company-modal-body">
          {loading ? (
            <div className="loading-spinner">
              <div className="spinner" />
              <span className="mt-2 text-xs text-muted">Loading placement metrics from Firestore...</span>
            </div>
          ) : (
            <>
              {/* Executive Summary Cards */}
              <div className="kpi-grid mb-4">
                <div className="kpi-card">
                  <span className="kpi-label">Total Registered</span>
                  <div className="kpi-value">{drives.length}</div>
                  <div className="kpi-subtext">{departmentList.length} Participating Departments</div>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Active / In Progress</span>
                  <div className="kpi-value text-info">{activeCount}</div>
                  <div className="kpi-subtext">Ongoing Rounds</div>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Offers Extended</span>
                  <div className="kpi-value text-success">{offeredCount}</div>
                  <div className="kpi-subtext">{drives.length ? Math.round((offeredCount / drives.length) * 100) : 0}% Offer Rate</div>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Rejected</span>
                  <div className="kpi-value text-danger">{rejectedCount}</div>
                  <div className="kpi-subtext">Out of Process</div>
                </div>
              </div>

              {/* 7-Stage Visual Pipeline Bar */}
              <div className="funnel-container mb-4">
                <div className="funnel-title">Candidate Pipeline Stage Progress</div>
                <div className="funnel-bar-grid">
                  {STAGES.map((s, idx) => (
                    <div key={s.key} className="funnel-stage-item">
                      <div className="funnel-stage-header">
                        <span className="funnel-stage-label">{s.label}</span>
                        {idx < STAGES.length - 1 && <ChevronRight size={14} className="funnel-arrow" />}
                      </div>
                      <div className="funnel-stage-count">{stageCounts[s.key] || 0}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* FAILURE CAUSE ANALYSIS BREAKDOWN */}
              {rejectedCount > 0 && (() => {
                const failCauseCounts = {};
                drives.filter(d => d.finalResult === 'rejected').forEach(d => {
                  const cat = d.failureCategory || d.rejectionReasonCategory || 'Unspecified';
                  failCauseCounts[cat] = (failCauseCounts[cat] || 0) + 1;
                });

                return (
                  <div className="p-3 mb-4 rounded-xl bg-red-50/70 dark:bg-red-950/40 border border-red-200">
                    <div className="flex-between items-center mb-2">
                      <span className="text-xs font-extrabold uppercase text-red-700 dark:text-red-300 tracking-wider">
                        ⚠️ Failure Cause Analysis ({rejectedCount} Rejections)
                      </span>
                      <span className="text-3xs text-muted font-bold">Standardized Failure Metrics</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {Object.entries(failCauseCounts).map(([cat, count]) => (
                        <div key={cat} className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-red-200 flex items-center gap-2">
                          <span className="text-xs font-bold text-main">{cat}</span>
                          <span className="text-3xs font-extrabold px-2 py-0.5 rounded-full bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                            {count} ({Math.round((count / rejectedCount) * 100)}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* DEPARTMENT HIERARCHY ACCORDION & CANDIDATE MATRIX */}
              <div className="mb-0">
                <div className="flex-between mb-3">
                  <div>
                    <h3 className="font-bold text-base">Departmental Participation & Candidate Matrix</h3>
                    <p className="text-xs text-muted">Click round stage button on any student row to view full interview round progress & mentor remarks</p>
                  </div>
                </div>

                {departmentList.length === 0 ? (
                  <p className="text-muted text-sm py-6 text-center card card-body">No candidate placement records found for {companyDisplayName}.</p>
                ) : (
                  departmentList.map(dept => {
                    const isOpen = expandedDepts[dept.name] !== false;
                    const successRate = dept.total ? Math.round((dept.offers / dept.total) * 100) : 0;

                    return (
                      <div key={dept.name} className="dashboard-section-card mb-4">
                        <div
                          className="flex-between cursor-pointer p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800"
                          onClick={() => toggleDepartment(dept.name)}
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-md bg-orange-50 dark:bg-gray-800 text-orange-600">
                              <Building2 size={18} />
                            </div>
                            <div>
                              <h4 className="font-bold text-base">{dept.name}</h4>
                              <div className="flex gap-2 mt-1">
                                <span className="badge badge-gray">{dept.total} Candidates</span>
                                <span className="badge badge-info">{dept.active} Active</span>
                                <span className="badge badge-success">{dept.offers} Offers ({successRate}%)</span>
                                {dept.rejected > 0 && <span className="badge badge-danger">{dept.rejected} Rejected</span>}
                              </div>
                            </div>
                          </div>

                          <button type="button" className="btn btn-ghost btn-sm flex items-center gap-1 font-semibold">
                            {isOpen ? 'Collapse' : 'Expand Candidates'}
                            {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </button>
                        </div>

                        {isOpen && (
                          <div className="table-container mt-3">
                            <table className="table">
                              <thead>
                                <tr>
                                  <th>Candidate Student</th>
                                  <th>Program & Sem</th>
                                  <th>CGPA</th>
                                  <th>Attendance</th>
                                  <th>Stage / Rejection Stage</th>
                                  <th>Outcome</th>
                                  <th>Assigned Mentor</th>
                                  <th>Mentor Remarks</th>
                                  <th>Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {dept.candidates.map(d => {
                                  const studentDoc = d.studentDoc || {};
                                  const studentAvatar = d.photoURL || d.avatarUrl || studentDoc.photoURL || studentDoc.avatarUrl;
                                  const isRejected = d.finalResult === 'rejected';
                                  const currentStageLabel = d.stage ? d.stage.toUpperCase() : 'APPLIED';
                                  const rejectionStageText = d.rejectionStage || (d.stage ? d.stage.toUpperCase() : 'Interview Round');
                                  const studentCgpa = studentDoc.cgpa || d.cgpa || '—';
                                  const studentAttendance = studentDoc.attendance || d.attendance ? `${studentDoc.attendance || d.attendance}%` : '—';
                                  const studentProgram = studentDoc.program || d.program || 'Degree';
                                  const studentSem = studentDoc.semester || d.semester ? `Sem ${studentDoc.semester || d.semester}` : '';

                                  return (
                                    <tr key={d.id}>
                                      <td>
                                        <div className="flex items-center gap-2">
                                          {studentAvatar ? (
                                            <img src={studentAvatar} className="avatar avatar-sm" alt={d.studentName} />
                                          ) : (
                                            <div className="avatar avatar-sm">{getInitials(d.studentName)}</div>
                                          )}
                                          <div>
                                            <strong>{d.studentName}</strong>
                                            <div className="font-mono text-xs text-muted">{d.studentRegistrationNo || '—'}</div>
                                          </div>
                                        </div>
                                      </td>
                                      <td className="text-xs">{studentProgram} {studentSem && `• ${studentSem}`}</td>
                                      <td className="text-sm font-bold">{studentCgpa}</td>
                                      <td className="text-sm">{studentAttendance}</td>
                                      <td>
                                        {/* Clickable Round Button opening Candidate Journey Popup */}
                                        <button
                                          type="button"
                                          className={`btn btn-sm ${isRejected ? 'btn-outline border-red-300 text-danger' : 'btn-outline'}`}
                                          title="Click to view full interview round journey & remarks"
                                          onClick={(e) => { e.stopPropagation(); setCandidateJourney(d); }}
                                        >
                                          {isRejected ? (
                                            <span className="flex items-center gap-1 text-danger font-bold">
                                              <XCircle size={13} /> Failed at {rejectionStageText}
                                            </span>
                                          ) : (
                                            <span className="flex items-center gap-1 font-bold">
                                              <CheckCircle2 size={13} /> {currentStageLabel}
                                            </span>
                                          )}
                                        </button>
                                      </td>
                                      <td>
                                        <span className={d.finalResult === 'offered' ? 'badge badge-success' : isRejected ? 'badge badge-danger' : 'badge badge-info'}>
                                          {getStatusLabel(d.finalResult || 'in_progress')}
                                        </span>
                                      </td>
                                      <td className="text-sm">{d.mentorName || studentDoc.mentorName || 'Faculty Mentor'}</td>
                                      <td className="text-xs text-muted max-w-xs">{d.mentorAdvice || d.mentorObservation || d.mentorRemark || 'No remarks recorded.'}</td>
                                      <td>
                                        <button
                                          type="button"
                                          className="btn btn-ghost btn-sm"
                                          onClick={(e) => { e.stopPropagation(); onClose(); navigate(`/students/${d.studentId}`); }}
                                        >
                                          <Eye size={14} /> View Profile
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Unified Placement Journey Drawer — same component used from Student Profile,
          Mentor/HOD/HOS dashboards, and here. One popup, one history, no duplicate UI. */}
      {candidateJourney && (
        <PlacementJourneyDrawer
          placement={candidateJourney}
          studentDoc={candidateJourney.studentDoc || studentsMap[candidateJourney.studentId] || null}
          onClose={() => setCandidateJourney(null)}
          onUpdate={() => setRefreshKey(k => k + 1)}
        />
      )}
    </div>
  );
}
