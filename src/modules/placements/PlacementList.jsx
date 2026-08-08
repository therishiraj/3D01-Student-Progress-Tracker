import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  queryDocuments, getSchoolScopedDocuments, getStudentsByDepartment,
  getStudentsByMentor, getStudentsBySchool, getCompaniesBySchool, addCompany,
  upsertStudentCompanyRecord, getDepartments
} from '../../services/hybridService';
import { formatDate, getStatusLabel } from '../../utils/helpers';
import { FAILURE_REASONS } from '../../config/constants';
import {
  Search, Briefcase, X, Building2, Plus, Eye, Users,
  ChevronRight, ChevronDown, Award, CheckCircle2, TrendingUp, ArrowRight,
  BarChart2, GraduationCap, BookOpen
} from 'lucide-react';
import CompanyDetailModal from './CompanyDetailModal';
import PlacementJourneyDrawer from './PlacementJourneyDrawer';
import './PlacementList.css';

export default function PlacementList() {
  const { userProfile, isHOS, isHOD, departmentId } = useAuth();
  const navigate = useNavigate();

  const [placements, setPlacements] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterResult, setFilterResult] = useState('');

  // Tabs: HOS → company_analytics | dept_analytics | school_roster
  //       HOD → dept_placements | my_students
  //       Mentor → my_students
  const defaultTab = isHOS ? 'company_analytics' : isHOD ? 'dept_placements' : 'my_students';
  const [activeTab, setActiveTab] = useState(defaultTab);

  // Drill-down state — all keyed strings to avoid collisions
  const [expandedStudentId, setExpandedStudentId]   = useState(null);
  const [expandedCompanyId, setExpandedCompanyId]   = useState(null); // company_analytics level 1
  const [expandedDeptId, setExpandedDeptId]         = useState(null); // company_analytics level 2 dept-student list
  const [expandedDeptRowId, setExpandedDeptRowId]   = useState(null); // dept_analytics click-expand student list

  const [selectedPlacementForRounds, setSelectedPlacementForRounds] = useState(null);
  const [selectedCompanyModal, setSelectedCompanyModal] = useState(null);

  // Forms
  const [showCreate, setShowCreate]               = useState(false);
  const [showAddCompanyModal, setShowAddCompanyModal] = useState(false);
  const [newCompanyName, setNewCompanyName]       = useState('');
  const [companyError, setCompanyError]           = useState('');
  const [creating, setCreating]                   = useState(false);

  const [entry, setEntry] = useState({
    studentId: '', company: '', stage: 'Applied',
    finalResult: 'in_progress', rejectionReason: '', package: '', mentorAdvice: ''
  });

  // ── Keep default tab in sync if role resolves asynchronously ─────────────
  useEffect(() => {
    setActiveTab(isHOS ? 'company_analytics' : isHOD ? 'dept_placements' : 'my_students');
  }, [isHOD, isHOS]);

  // ── Data Load ─────────────────────────────────────────────────────────────
  async function refreshData() {
    const school = userProfile.school || 'School of Computing and AI';
    const [pd, cd, sd, dd] = await Promise.all([
      isHOS
        ? getSchoolScopedDocuments('placements', school, 'createdAt', 'desc', 500)
        : queryDocuments('placements',
            [{ field: isHOD ? 'departmentId' : 'mentorId', op: '==', value: isHOD ? departmentId : userProfile.id }],
            'createdAt', 'desc', 500),
      getCompaniesBySchool(school),
      isHOS ? getStudentsBySchool(school)
        : isHOD ? getStudentsByDepartment(departmentId)
        : getStudentsByMentor(userProfile.id),
      getDepartments()
    ]);
    setPlacements(pd || []);
    setCompanies(cd || []);
    setStudents(sd || []);
    setDepartments(dd || []);
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const school = userProfile.school || 'School of Computing and AI';
        const [pd, sd, cd, dd] = await Promise.all([
          isHOS
            ? getSchoolScopedDocuments('placements', school, 'createdAt', 'desc', 500)
            : queryDocuments('placements',
                [{ field: isHOD ? 'departmentId' : 'mentorId', op: '==', value: isHOD ? departmentId : userProfile.id }],
                'createdAt', 'desc', 500),
          isHOS ? getStudentsBySchool(school)
            : isHOD ? getStudentsByDepartment(departmentId)
            : getStudentsByMentor(userProfile.id),
          getCompaniesBySchool(school),
          getDepartments()
        ]);
        if (active) {
          setPlacements(pd || []);
          setStudents(sd || []);
          setCompanies(cd || []);
          setDepartments(dd || []);
        }
      } catch (err) {
        console.error('Failed to load placement data:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [departmentId, isHOD, isHOS, userProfile.id, userProfile.school]);

  // ── Create Placement Event ────────────────────────────────────────────────
  async function handleCreatePlacement(e) {
    e.preventDefault();
    const stu = students.find(s => s.id === entry.studentId);
    if (!stu || !entry.company.trim()) return;

    setCreating(true);
    try {
      // Get the company's configured rounds from registry
      const compReg = companies.find(c => c.name?.toLowerCase() === entry.company.toLowerCase());
      const rounds  = compReg?.rounds?.length > 0 ? compReg.rounds : null; // null = drawer uses defaults

      await upsertStudentCompanyRecord(
        {
          studentId: stu.id,
          studentName: stu.name,
          studentRegistrationNo: stu.registrationNo,
          departmentId: stu.departmentId || departmentId || '',
          departmentName: stu.departmentName || '',
          mentorId: userProfile.id,
          mentorName: userProfile.name,
          company: entry.company.trim(),
          driveDate: new Date().toISOString(),
          finalResult: entry.finalResult,
          stage: entry.stage,
          package: entry.finalResult === 'offered' ? entry.package : null,
          rounds,  // ← store rounds at entry time for the Journey Drawer
        },
        {
          roundName: entry.stage || 'Applied',
          result: entry.finalResult === 'offered' ? 'Cleared'
                : entry.finalResult === 'rejected' ? 'Not Cleared'
                : 'In Progress',
          remark: entry.mentorAdvice || '',
          failureCategory: entry.rejectionReason || null,
          failureReason:   entry.rejectionReason || null,
          date: new Date().toISOString(),
        },
        userProfile
      );

      setShowCreate(false);
      setEntry({ studentId: '', company: '', stage: 'Applied', finalResult: 'in_progress', rejectionReason: '', package: '', mentorAdvice: '' });
      refreshData();
    } catch (err) {
      console.error('Failed to create placement:', err);
    } finally {
      setCreating(false);
    }
  }

  async function handleAddNewCompany(e) {
    e.preventDefault();
    setCompanyError('');
    if (!newCompanyName.trim()) return;
    try {
      const result = await addCompany({ name: newCompanyName.trim(), schoolName: userProfile.school }, userProfile);
      setNewCompanyName('');
      setShowAddCompanyModal(false);
      await refreshData();
      setEntry(prev => ({ ...prev, company: result.name }));
    } catch (err) {
      setCompanyError(err.message || 'Failed to add company.');
    }
  }

  // ── ID lookups ────────────────────────────────────────────────────────────
  const deptNameById = useMemo(() => {
    const m = {};
    departments.forEach(d => { m[d.id] = d.name; });
    return m;
  }, [departments]);

  const studentDeptId = useMemo(() => {
    const m = {};
    students.forEach(s => { m[s.id] = s.departmentId; });
    return m;
  }, [students]);

  function resolveDeptName(p) {
    const id = p.departmentId || studentDeptId[p.studentId];
    return deptNameById[id] || p.departmentName || 'Other';
  }

  // ── 1. Company Analytics (HOS): Company → Department → Student ───────────
  const companyAnalytics = useMemo(() => {
    const map = {};
    placements.forEach(p => {
      const cName = (p.company || 'Unknown').trim();
      if (!map[cName]) map[cName] = { name: cName, applicants: new Set(), offers: new Set(), depts: {} };

      const sKey  = p.studentId || p.studentName;
      const dName = resolveDeptName(p);

      map[cName].applicants.add(sKey);
      if (p.finalResult === 'offered') map[cName].offers.add(sKey);

      if (!map[cName].depts[dName]) {
        map[cName].depts[dName] = { name: dName, applicants: new Set(), offers: new Set(), placements: [] };
      }
      map[cName].depts[dName].applicants.add(sKey);
      if (p.finalResult === 'offered') map[cName].depts[dName].offers.add(sKey);
      map[cName].depts[dName].placements.push(p);
    });

    return Object.values(map).map(c => ({
      name: c.name,
      applicantCount: c.applicants.size,
      offerCount:     c.offers.size,
      offerRate:      c.applicants.size > 0 ? Math.round((c.offers.size / c.applicants.size) * 100) : 0,
      depts: Object.values(c.depts).map(d => ({
        name:           d.name,
        applicantCount: d.applicants.size,
        offerCount:     d.offers.size,
        offerRate:      d.applicants.size > 0 ? Math.round((d.offers.size / d.applicants.size) * 100) : 0,
        placements:     d.placements,
      })).sort((a, b) => b.offerCount - a.offerCount),
    })).sort((a, b) => b.offerCount - a.offerCount || b.applicantCount - a.applicantCount);
  }, [placements, deptNameById, studentDeptId]);

  // ── 2. Department Analytics (HOS dept_analytics tab) ─────────────────────
  // Keyed by resolved department name, not the unreliable departmentName field
  const departmentAnalytics = useMemo(() => {
    // Build dept map from students (source of truth for dept membership)
    const map = {};

    students.forEach(s => {
      const dName = deptNameById[s.departmentId] || s.departmentName || 'Other';
      if (!map[dName]) map[dName] = { name: dName, deptId: s.departmentId, students: [], placements: [] };
      map[dName].students.push(s);
    });

    placements.forEach(p => {
      // Resolve via studentDeptId FK first, then fallback
      const dId   = p.departmentId || studentDeptId[p.studentId];
      const dName = deptNameById[dId] || p.departmentName || 'Other';
      if (!map[dName]) map[dName] = { name: dName, deptId: dId, students: [], placements: [] };
      map[dName].placements.push(p);
    });

    return Object.values(map).map(d => {
      const placedCount  = d.placements.filter(p => p.finalResult === 'offered').length;
      const totalStudents = d.students.length;
      const placementRate = totalStudents > 0 ? Math.round((placedCount / totalStudents) * 100) : 0;

      // Companies per dept
      const compMap = {};
      d.placements.forEach(p => {
        const cName = p.company || 'Unknown';
        if (!compMap[cName]) compMap[cName] = { name: cName, applicants: new Set(), offers: new Set(), placements: [] };
        const sKey = p.studentId || p.studentName;
        compMap[cName].applicants.add(sKey);
        if (p.finalResult === 'offered') compMap[cName].offers.add(sKey);
        compMap[cName].placements.push(p);
      });

      return {
        name:          d.name,
        deptId:        d.deptId,
        totalStudents,
        placedCount,
        placementRate,
        students:      d.students,
        companies:     Object.values(compMap).map(c => ({
          name:           c.name,
          applicantCount: c.applicants.size,
          offerCount:     c.offers.size,
          placements:     c.placements,
        })).sort((a, b) => b.offerCount - a.offerCount),
      };
    }).sort((a, b) => b.placedCount - a.placedCount);
  }, [placements, students, deptNameById, studentDeptId]);

  // ── Filters ───────────────────────────────────────────────────────────────
  const filteredPlacements = placements.filter(p => {
    const s = search.toLowerCase();
    const matchSearch = !s || p.company?.toLowerCase().includes(s) || p.studentName?.toLowerCase().includes(s);
    const matchResult = !filterResult || p.finalResult === filterResult;
    return matchSearch && matchResult;
  });

  const filteredStudents = students.filter(s => {
    const q = search.toLowerCase();
    return !q || s.name?.toLowerCase().includes(q) || s.registrationNo?.toLowerCase().includes(q);
  });

  const myMenteeStudents = isHOD
    ? filteredStudents.filter(s => s.mentorId === userProfile.id)
    : filteredStudents;

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  // ── Badge helpers ─────────────────────────────────────────────────────────
  function ResultBadge({ result }) {
    const cls = result === 'offered' ? 'badge-success' : result === 'rejected' ? 'badge-danger' : 'badge-info';
    return <span className={`badge ${cls} font-bold`}>{getStatusLabel(result || 'in_progress')}</span>;
  }

  function offerRateCls(rate) {
    if (rate >= 60) return 'text-emerald-600 dark:text-emerald-400';
    if (rate >= 30) return 'text-amber-600 dark:text-amber-400';
    return 'text-slate-500';
  }

  return (
    <div className="placement-list-container">

      {/* ── PAGE HEADER ─────────────────────────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Placements &amp; Companies</h1>
          <p className="page-subtitle">
            {isHOS ? 'School-Wide Executive Analytics'
              : isHOD ? 'Department Placement Funnel'
              : 'My Mentees — Placement Progress'}
          </p>
        </div>
        {!isHOS && (
          <div className="flex items-center gap-3 flex-wrap">
            <button type="button" className="btn btn-secondary" onClick={() => setShowAddCompanyModal(true)}>
              <Plus size={15} /> Add Company
            </button>
            <button type="button" className="btn btn-lpu font-bold" onClick={() => setShowCreate(true)}>
              <Plus size={15} /> Record Placement
            </button>
          </div>
        )}
      </div>

      {/* ── TABS ────────────────────────────────────────────────────────── */}
      <div className="flex gap-2 mb-4 border-b border-gray-200 dark:border-gray-800 pb-2 flex-wrap">
        {isHOS && (
          <>
            <button type="button"
              className={`btn ${activeTab === 'company_analytics' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('company_analytics')}>
              <Building2 size={15} /> Company Analytics ({companyAnalytics.length})
            </button>
            <button type="button"
              className={`btn ${activeTab === 'dept_analytics' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('dept_analytics')}>
              <TrendingUp size={15} /> Department Analytics ({departmentAnalytics.length})
            </button>
            <button type="button"
              className={`btn ${activeTab === 'school_roster' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('school_roster')}>
              <Users size={15} /> School Roster ({filteredStudents.length})
            </button>
          </>
        )}
        {isHOD && (
          <>
            <button type="button"
              className={`btn ${activeTab === 'dept_placements' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('dept_placements')}>
              <BarChart2 size={15} /> Department Placements
            </button>
            <button type="button"
              className={`btn ${activeTab === 'my_students' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('my_students')}>
              <Users size={15} /> My Mentees ({myMenteeStudents.length})
            </button>
          </>
        )}
        {!isHOS && !isHOD && (
          <button type="button"
            className={`btn ${activeTab === 'my_students' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setActiveTab('my_students')}>
            <Users size={15} /> My Mentees ({filteredStudents.length})
          </button>
        )}
        <button type="button"
          className={`btn ${activeTab === 'drives' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setActiveTab('drives')}>
          <Briefcase size={15} /> All Events ({filteredPlacements.length})
        </button>
      </div>

      {/* ── SEARCH BAR ──────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div className="search-input-group" style={{ flex: '1 1 300px', maxWidth: '420px' }}>
          <Search size={15} className="search-input-icon" />
          <input type="text" className="form-input text-xs"
            placeholder="Search student, company..."
            value={search} onChange={e => setSearch(e.target.value)} />
          {search && <button type="button" className="clear-search-btn" onClick={() => setSearch('')}>✕</button>}
        </div>
        <select className="form-select text-xs" style={{ minWidth: '180px' }}
          value={filterResult} onChange={e => setFilterResult(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="offered">Offered / Placed</option>
          <option value="in_progress">In Progress</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 1 — MY STUDENTS / SCHOOL ROSTER
      ═══════════════════════════════════════════════════════════════════ */}
      {(activeTab === 'my_students' || activeTab === 'school_roster') && (
        <div className="flex flex-col gap-3">
          {(activeTab === 'my_students' ? myMenteeStudents : filteredStudents).length === 0 ? (
            <div className="empty-state card">
              <div className="empty-state-icon flex justify-center text-gray-300"><Users size={48} /></div>
              <div className="empty-state-title">No Students Found</div>
            </div>
          ) : (
            <div className="table-container">
              <table className="table text-xs">
                <thead>
                  <tr>
                    <th></th>
                    <th>Student Name</th>
                    <th>Reg No</th>
                    <th>Program / Sec</th>
                    <th>Companies Applied</th>
                    <th>Highest Stage</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeTab === 'my_students' ? myMenteeStudents : filteredStudents).map(s => {
                    const drives     = placements.filter(p => p.studentId === s.id);
                    const isExpanded = expandedStudentId === s.id;
                    const offered    = drives.find(p => p.finalResult === 'offered');
                    const highStage  = offered ? 'Offer Received' : drives.length > 0 ? (drives[0].stage || 'Applied') : 'Not Started';

                    return (
                      <>
                        <tr key={s.id} className={isExpanded ? 'bg-orange-50/40 dark:bg-slate-800/60' : ''}>
                          <td>
                            <button type="button" className="btn btn-ghost btn-icon p-1"
                              onClick={() => setExpandedStudentId(isExpanded ? null : s.id)}>
                              {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </button>
                          </td>
                          <td className="font-bold">
                            <button type="button" className="btn-link font-bold text-left"
                              onClick={() => navigate(`/students/${s.id}`)}>
                              {s.name}
                            </button>
                          </td>
                          <td className="font-mono text-2xs">{s.registrationNo}</td>
                          <td>
                            <div className="font-semibold">{s.program || '—'}</div>
                            <div className="text-muted text-2xs">Sec {s.section || '—'} | Sem {s.semester || '—'}</div>
                          </td>
                          <td>
                            <span className="badge badge-primary font-bold">{drives.length} Companies</span>
                          </td>
                          <td>
                            <span className={`badge ${offered ? 'badge-success' : 'badge-info'} font-bold`}>
                              {highStage}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${s.placementStatus === 'placed' ? 'badge-success' : s.placementStatus === 'higher_studies' ? 'badge-info' : 'badge-warning'}`}>
                              {s.placementStatus === 'placed' ? 'Placed' : s.placementStatus === 'higher_studies' ? 'Higher Studies' : 'Unplaced'}
                            </span>
                          </td>
                          <td>
                            <div className="flex items-center gap-1">
                              <button type="button" className="btn btn-secondary btn-xs text-xs font-bold"
                                onClick={() => { setEntry(p => ({ ...p, studentId: s.id })); setShowCreate(true); }}>
                                + Event
                              </button>
                              <button type="button" className="btn btn-ghost btn-xs"
                                onClick={() => setExpandedStudentId(isExpanded ? null : s.id)}>
                                {isExpanded ? 'Hide' : 'Journey ↗'}
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Drill-down: student → companies */}
                        {isExpanded && (
                          <tr key={`exp-${s.id}`} className="bg-slate-50/70 dark:bg-slate-900/60">
                            <td colSpan="8" className="p-4 border-b border-orange-200 dark:border-slate-800">
                              <div className="pl-6 flex flex-col gap-3">
                                <div className="flex justify-between items-center">
                                  <strong className="text-xs flex items-center gap-1.5">
                                    <Briefcase size={13} /> {s.name} — Full Placement Journey
                                  </strong>
                                </div>
                                {drives.length === 0 ? (
                                  <div className="text-xs text-muted italic p-3 bg-white dark:bg-slate-800 rounded-lg border">
                                    No drives recorded yet. Click &quot;+ Event&quot; to record.
                                  </div>
                                ) : (
                                  <div className="table-container rounded-xl border">
                                    <table className="table text-xs w-full">
                                      <thead>
                                        <tr>
                                          <th>Company</th>
                                          <th>Current Stage</th>
                                          <th>Result</th>
                                          <th>CTC</th>
                                          <th>Action</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {drives.map(drive => (
                                          <tr key={drive.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40 cursor-pointer"
                                            onClick={() => setSelectedPlacementForRounds(drive)}>
                                            <td className="font-bold text-primary">{drive.company}</td>
                                            <td><span className="badge badge-primary">{drive.stage || 'Applied'}</span></td>
                                            <td><ResultBadge result={drive.finalResult} /></td>
                                            <td className="font-bold text-emerald-600">{drive.package ? `₹${drive.package} LPA` : '—'}</td>
                                            <td>
                                              <button type="button"
                                                className="btn btn-ghost btn-xs font-bold text-orange-600 flex items-center gap-1"
                                                onClick={e => { e.stopPropagation(); setSelectedPlacementForRounds(drive); }}>
                                                <Eye size={11} /> Journey
                                              </button>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 2 — HOD DEPT PLACEMENTS (Company → Student, per dept)
      ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'dept_placements' && (
        <div className="flex flex-col gap-4">
          {departmentAnalytics.length === 0 ? (
            <div className="empty-state card">
              <div className="empty-state-icon"><BarChart2 size={48} /></div>
              <div className="empty-state-title">No placement data yet</div>
            </div>
          ) : departmentAnalytics.map(dept => (
            <div key={dept.name} className="card p-4 flex flex-col gap-3">
              <div className="flex justify-between items-center border-b pb-3 flex-wrap gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Building2 size={16} className="text-orange-500" /> {dept.name}
                  </h3>
                  <div className="text-2xs text-muted mt-0.5">Placement Funnel — Company Breakdown</div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <span className="badge badge-primary font-bold">{dept.totalStudents} Students</span>
                  <span className="badge badge-success font-bold">{dept.placedCount} Placed ({dept.placementRate}%)</span>
                </div>
              </div>

              {dept.companies.length === 0 ? (
                <div className="text-xs text-muted italic p-3 bg-slate-50 dark:bg-slate-900 rounded-lg border">
                  No placement drives recorded for this department yet.
                </div>
              ) : (
                <div className="table-container">
                  <table className="table text-xs w-full">
                    <thead>
                      <tr>
                        <th></th>
                        <th>Company</th>
                        <th>Candidates</th>
                        <th>Offers</th>
                        <th>Success Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dept.companies.map(comp => {
                        const key        = `${dept.name}--${comp.name}`;
                        const isExpComp  = expandedCompanyId === key;
                        const rate       = comp.applicantCount > 0 ? Math.round((comp.offerCount / comp.applicantCount) * 100) : 0;
                        return (
                          <>
                            <tr key={comp.name} className={isExpComp ? 'bg-orange-50/50 dark:bg-slate-800/70' : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40'}
                              onClick={() => setExpandedCompanyId(isExpComp ? null : key)}>
                              <td>
                                <button type="button" className="btn btn-ghost btn-icon p-1">
                                  {isExpComp ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                </button>
                              </td>
                              <td className="font-bold">{comp.name}</td>
                              <td><span className="badge badge-primary">{comp.applicantCount}</span></td>
                              <td><span className="badge badge-success">{comp.offerCount}</span></td>
                              <td className={`font-bold ${offerRateCls(rate)}`}>{rate}%</td>
                            </tr>

                            {/* Candidates under this company */}
                            {isExpComp && (
                              <tr key={`exp-${key}`} className="bg-slate-50/80 dark:bg-slate-900/80">
                                <td colSpan="5" className="p-3 border-b">
                                  <div className="pl-4">
                                    <strong className="text-2xs text-slate-500 uppercase tracking-wider block mb-2">
                                      Candidates — {comp.name}
                                    </strong>
                                    <table className="table text-xs bg-white dark:bg-slate-800 rounded-lg border w-full">
                                      <thead>
                                        <tr>
                                          <th>Student</th>
                                          <th>Reg No</th>
                                          <th>Stage</th>
                                          <th>Result</th>
                                          <th>CTC</th>
                                          <th>Journey</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {comp.placements.map(p => (
                                          <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40 cursor-pointer"
                                            onClick={() => setSelectedPlacementForRounds(p)}>
                                            <td className="font-bold">
                                              <button type="button" className="btn-link font-bold text-left"
                                                onClick={e => { e.stopPropagation(); navigate(`/students/${p.studentId}`); }}>
                                                {p.studentName}
                                              </button>
                                            </td>
                                            <td className="font-mono text-2xs">{p.studentRegistrationNo || '—'}</td>
                                            <td><span className="badge badge-primary">{p.stage || 'Applied'}</span></td>
                                            <td><ResultBadge result={p.finalResult} /></td>
                                            <td className="font-bold text-emerald-600">{p.package ? `₹${p.package} LPA` : '—'}</td>
                                            <td>
                                              <button type="button"
                                                className="btn btn-ghost btn-xs font-bold text-orange-600 flex items-center gap-1"
                                                onClick={e => { e.stopPropagation(); setSelectedPlacementForRounds(p); }}>
                                                <Eye size={11} /> Open
                                              </button>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 3 — HOS: COMPANY ANALYTICS (Company → Dept → Student)
      ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'company_analytics' && (
        <div className="flex flex-col gap-3">
          {companyAnalytics.length === 0 ? (
            <div className="empty-state card">
              <div className="empty-state-icon"><Building2 size={48} /></div>
              <div className="empty-state-title">No company data available yet</div>
            </div>
          ) : (
            <div className="table-container">
              <table className="table text-xs w-full">
                <thead>
                  <tr>
                    <th></th>
                    <th>Company</th>
                    <th>Applicants</th>
                    <th>Offers</th>
                    <th>School Offer Rate</th>
                    <th>Departments</th>
                  </tr>
                </thead>
                <tbody>
                  {companyAnalytics.map(comp => {
                    const isExpComp = expandedCompanyId === comp.name;
                    return (
                      <>
                        <tr key={comp.name}
                          className={`cursor-pointer ${isExpComp ? 'bg-orange-50/50 dark:bg-slate-800/70 font-semibold' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}
                          onClick={() => { setExpandedCompanyId(isExpComp ? null : comp.name); setExpandedDeptId(null); }}>
                          <td>
                            <button type="button" className="btn btn-ghost btn-icon p-1">
                              {isExpComp ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </button>
                          </td>
                          <td className="font-bold text-sm">
                            <button type="button" className="btn-link font-bold"
                              onClick={e => { e.stopPropagation(); setSelectedCompanyModal({ name: comp.name }); }}>
                              {comp.name}
                            </button>
                          </td>
                          <td><span className="badge badge-primary font-bold">{comp.applicantCount}</span></td>
                          <td><span className="badge badge-success font-bold">{comp.offerCount}</span></td>
                          <td className={`font-bold text-sm ${offerRateCls(comp.offerRate)}`}>{comp.offerRate}%</td>
                          <td className="text-muted text-2xs">{comp.depts.length} dept(s)</td>
                        </tr>

                        {/* Level 2: Department breakdown cards */}
                        {isExpComp && (
                          <tr key={`exp-comp-${comp.name}`} className="bg-slate-50/80 dark:bg-slate-900/80">
                            <td colSpan="6" className="p-4 border-b">
                              <div className="pl-6">
                                <p className="text-2xs text-muted uppercase font-bold tracking-wider mb-3">
                                  Department Breakdown — {comp.name}
                                </p>
                                <div className="grid grid-3 gap-3">
                                  {comp.depts.map(d => {
                                    const dKey     = `${comp.name}||${d.name}`;
                                    const isExpDept = expandedDeptId === dKey;
                                    return (
                                      <div key={d.name} className="bg-white dark:bg-slate-800 rounded-xl border p-3 flex flex-col gap-2">
                                        {/* Dept header — clickable */}
                                        <button type="button"
                                          className="flex justify-between items-center w-full text-left group"
                                          onClick={() => setExpandedDeptId(isExpDept ? null : dKey)}>
                                          <div>
                                            <div className="font-bold text-xs text-slate-900 dark:text-white">{d.name}</div>
                                            <div className="text-2xs text-muted mt-0.5">
                                              {d.applicantCount} candidates · {d.offerCount} offers · {d.offerRate}%
                                            </div>
                                          </div>
                                          <span className={`text-2xs font-bold px-2 py-1 rounded-full transition-colors ${isExpDept ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 group-hover:bg-orange-50 group-hover:text-orange-600'}`}>
                                            {d.placements.length} students {isExpDept ? '▲' : '▼'}
                                          </span>
                                        </button>

                                        {/* Level 3: Students in this dept for this company */}
                                        {isExpDept && (
                                          <div className="mt-1 border-t pt-2 flex flex-col gap-1.5">
                                            {d.placements.map(p => (
                                              <div key={p.id}
                                                className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 cursor-pointer hover:border-orange-300"
                                                onClick={() => setSelectedPlacementForRounds(p)}>
                                                <div>
                                                  <div className="font-bold text-xs text-slate-900 dark:text-white">{p.studentName}</div>
                                                  <div className="text-3xs font-mono text-muted">{p.studentRegistrationNo}</div>
                                                </div>
                                                <div className="flex flex-col items-end gap-1">
                                                  <ResultBadge result={p.finalResult} />
                                                  <span className="text-3xs text-muted">{p.stage || 'Applied'}</span>
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 4 — HOS: DEPARTMENT ANALYTICS (Dept → Students collapsible)
      ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'dept_analytics' && (
        <div className="flex flex-col gap-4">
          {departmentAnalytics.length === 0 ? (
            <div className="empty-state card">
              <div className="empty-state-icon"><TrendingUp size={48} /></div>
              <div className="empty-state-title">No department data yet</div>
            </div>
          ) : departmentAnalytics.map(dept => {
            const isExpDept = expandedDeptRowId === dept.name;
            return (
              <div key={dept.name} className="card p-0 overflow-hidden">
                {/* Dept header row — click to expand */}
                <button type="button"
                  className="w-full text-left p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                  onClick={() => setExpandedDeptRowId(isExpDept ? null : dept.name)}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/30 text-orange-500 flex items-center justify-center flex-shrink-0">
                      <GraduationCap size={18} />
                    </div>
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">{dept.name}</div>
                      <div className="text-2xs text-muted mt-0.5">
                        {dept.totalStudents} students · {dept.placedCount} placed · {dept.companies.length} companies
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    {/* Placement rate pill */}
                    <div className="text-right">
                      <div className={`text-lg font-black ${offerRateCls(dept.placementRate)}`}>{dept.placementRate}%</div>
                      <div className="text-3xs text-muted">Placed</div>
                    </div>

                    {/* Top companies pills */}
                    <div className="hidden md:flex gap-1 flex-wrap max-w-[220px]">
                      {dept.companies.slice(0, 3).map(c => (
                        <span key={c.name} className="badge badge-primary text-3xs">{c.name}</span>
                      ))}
                      {dept.companies.length > 3 && (
                        <span className="badge badge-info text-3xs">+{dept.companies.length - 3}</span>
                      )}
                    </div>

                    <ChevronDown size={16} className={`text-muted transition-transform ${isExpDept ? 'rotate-180' : ''}`} />
                  </div>
                </button>

                {/* Stats bar */}
                <div className="grid grid-cols-4 border-t border-b border-slate-100 dark:border-slate-800 text-center">
                  {[
                    { label: 'Total Students', value: dept.totalStudents },
                    { label: 'Placed',          value: dept.placedCount, cls: 'text-emerald-600' },
                    { label: 'Companies',        value: dept.companies.length },
                    { label: 'Offer Rate',        value: `${dept.placementRate}%`, cls: offerRateCls(dept.placementRate) },
                  ].map(({ label, value, cls }) => (
                    <div key={label} className="p-3 border-r border-slate-100 dark:border-slate-800 last:border-0">
                      <div className={`font-black text-base ${cls || 'text-slate-900 dark:text-white'}`}>{value}</div>
                      <div className="text-3xs text-muted">{label}</div>
                    </div>
                  ))}
                </div>

                {/* Collapsible: Student list with journey rows */}
                {isExpDept && (
                  <div className="p-4 border-t border-slate-100 dark:border-slate-800">
                    {/* Company pills */}
                    {dept.companies.length > 0 && (
                      <div className="mb-4">
                        <p className="text-2xs text-muted uppercase font-bold tracking-wider mb-2">Recruiting Companies</p>
                        <div className="flex gap-2 flex-wrap">
                          {dept.companies.map(c => (
                            <div key={c.name} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-full text-xs font-semibold">
                              <Building2 size={11} className="text-orange-500" />
                              {c.name}
                              <span className="text-2xs text-emerald-600 font-bold">{c.offerCount} offers</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Student list */}
                    <p className="text-2xs text-muted uppercase font-bold tracking-wider mb-2">Student Roster</p>
                    {dept.students.length === 0 ? (
                      <div className="text-xs text-muted italic p-3 bg-slate-50 dark:bg-slate-900 rounded-lg border">
                        No students in this department.
                      </div>
                    ) : (
                      <div className="table-container rounded-xl border">
                        <table className="table text-xs w-full">
                          <thead>
                            <tr>
                              <th>Student</th>
                              <th>Reg No</th>
                              <th>Mentor</th>
                              <th>Companies Applied</th>
                              <th>Best Stage</th>
                              <th>Status</th>
                              <th>Journey</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dept.students.map(s => {
                              const sdrives   = placements.filter(p => p.studentId === s.id);
                              const bestOffer = sdrives.find(p => p.finalResult === 'offered');
                              return (
                                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40 cursor-pointer"
                                  onClick={() => navigate(`/students/${s.id}`)}>
                                  <td className="font-bold">
                                    <button type="button" className="btn-link font-bold text-left"
                                      onClick={e => { e.stopPropagation(); navigate(`/students/${s.id}`); }}>
                                      {s.name}
                                    </button>
                                  </td>
                                  <td className="font-mono text-2xs">{s.registrationNo}</td>
                                  <td className="text-2xs text-muted">{s.mentorName || '—'}</td>
                                  <td>
                                    <span className="badge badge-primary">{sdrives.length}</span>
                                  </td>
                                  <td>
                                    <span className={`badge ${bestOffer ? 'badge-success' : sdrives.length > 0 ? 'badge-info' : 'badge-warning'} font-bold`}>
                                      {bestOffer ? 'Offer Received' : sdrives.length > 0 ? (sdrives[0].stage || 'Applied') : 'Not Started'}
                                    </span>
                                  </td>
                                  <td>
                                    <span className={`badge ${s.placementStatus === 'placed' ? 'badge-success' : s.placementStatus === 'higher_studies' ? 'badge-info' : 'badge-warning'}`}>
                                      {s.placementStatus === 'placed' ? 'Placed' : s.placementStatus === 'higher_studies' ? 'Higher Studies' : 'Unplaced'}
                                    </span>
                                  </td>
                                  <td>
                                    {sdrives.length > 0 && (
                                      <button type="button"
                                        className="btn btn-ghost btn-xs font-bold text-orange-600 flex items-center gap-1"
                                        onClick={e => { e.stopPropagation(); setSelectedPlacementForRounds(sdrives[0]); }}>
                                        <Eye size={11} /> Journey
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          TAB 5 — ALL PLACEMENT EVENTS (flat log)
      ═══════════════════════════════════════════════════════════════════ */}
      {activeTab === 'drives' && (
        <div className="table-container">
          <table className="table text-xs">
            <thead>
              <tr>
                <th>Company</th>
                <th>Student</th>
                <th>Stage</th>
                <th>Result</th>
                <th>Mentor</th>
                <th>CTC</th>
                <th>Journey</th>
              </tr>
            </thead>
            <tbody>
              {filteredPlacements.length === 0 ? (
                <tr><td colSpan="7" className="text-center text-muted py-6">No placement events found.</td></tr>
              ) : filteredPlacements.map(p => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                  onClick={() => setSelectedPlacementForRounds(p)}>
                  <td className="font-bold">
                    <button type="button" className="btn-link font-bold"
                      onClick={e => { e.stopPropagation(); setSelectedCompanyModal({ name: p.company }); }}>
                      {p.company}
                    </button>
                  </td>
                  <td>
                    <button type="button" className="btn-link font-bold"
                      onClick={e => { e.stopPropagation(); navigate(`/students/${p.studentId}`); }}>
                      {p.studentName}
                    </button>
                  </td>
                  <td><span className="badge badge-primary">{(p.stage || 'applied').toUpperCase()}</span></td>
                  <td><ResultBadge result={p.finalResult} /></td>
                  <td className="text-2xs text-muted">{p.mentorName || '—'}</td>
                  <td className="font-bold text-emerald-600">{p.package ? `₹${p.package} LPA` : '—'}</td>
                  <td>
                    <button type="button"
                      className="btn btn-ghost btn-xs font-bold text-orange-600 flex items-center gap-1"
                      onClick={e => { e.stopPropagation(); setSelectedPlacementForRounds(p); }}>
                      <Eye size={11} /> Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── UNIFIED JOURNEY DRAWER ──────────────────────────────────────── */}
      {selectedPlacementForRounds && (
        <PlacementJourneyDrawer
          placement={selectedPlacementForRounds}
          studentDoc={students.find(s =>
            s.id === selectedPlacementForRounds.studentId ||
            s.registrationNo === selectedPlacementForRounds.studentRegistrationNo
          )}
          onClose={() => setSelectedPlacementForRounds(null)}
          onUpdate={refreshData}
        />
      )}

      {/* ── ADD COMPANY MODAL ───────────────────────────────────────────── */}
      {showAddCompanyModal && (
        <div className="modal-backdrop flex-center p-4">
          <form className="modal-dialog max-w-md w-full bg-white dark:bg-slate-900 border rounded-2xl p-5"
            onSubmit={handleAddNewCompany}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-base font-bold">Add Company to Registry</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setShowAddCompanyModal(false)}><X size={18} /></button>
            </div>
            {companyError && <div className="text-danger text-xs mb-2 font-bold">{companyError}</div>}
            <div className="form-group mb-3">
              <label className="form-label text-xs">Company Name *</label>
              <input className="form-input text-xs" placeholder="e.g. NVIDIA, Microsoft"
                value={newCompanyName} onChange={e => setNewCompanyName(e.target.value)} required />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-cancel text-xs" onClick={() => setShowAddCompanyModal(false)}>Cancel</button>
              <button type="submit" className="btn btn-lpu text-xs font-bold">Save Company</button>
            </div>
          </form>
        </div>
      )}

      {/* ── CREATE PLACEMENT EVENT MODAL ────────────────────────────────── */}
      {showCreate && (
        <div className="modal-backdrop flex-center p-4">
          <form className="modal-dialog max-w-lg w-full bg-white dark:bg-slate-900 border rounded-2xl p-5 flex flex-col gap-3"
            onSubmit={handleCreatePlacement}>
            <div className="flex justify-between items-center mb-1">
              <h3 className="text-base font-bold">Record Placement Event</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setShowCreate(false)}><X size={18} /></button>
            </div>

            <div className="form-group">
              <label className="form-label text-xs">Select Student *</label>
              <select className="form-select text-xs font-bold"
                value={entry.studentId}
                onChange={e => setEntry(p => ({ ...p, studentId: e.target.value }))} required>
                <option value="">— Choose Student —</option>
                {students.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.registrationNo})</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <div className="flex justify-between items-center">
                <label className="form-label text-xs">Company *</label>
                <button type="button" className="btn-link text-2xs font-bold"
                  onClick={() => setShowAddCompanyModal(true)}>
                  + Add New Company
                </button>
              </div>
              <select className="form-select text-xs font-bold"
                value={entry.company}
                onChange={e => setEntry(p => ({ ...p, company: e.target.value }))} required>
                <option value="">— Select Company —</option>
                {companies.map(c => (
                  <option key={c.id || c.name} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-2 gap-2">
              <div className="form-group">
                <label className="form-label text-xs">Initial Stage</label>
                <select className="form-select text-xs font-bold"
                  value={entry.stage}
                  onChange={e => setEntry(p => ({ ...p, stage: e.target.value }))}>
                  {(companies.find(c => c.name === entry.company)?.rounds || [
                    'Applied', 'Online Assessment', 'Technical Round 1', 'Technical Round 2', 'HR Round', 'Final Offer'
                  ]).map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label text-xs">Current Result</label>
                <select className="form-select text-xs font-bold"
                  value={entry.finalResult}
                  onChange={e => setEntry(p => ({ ...p, finalResult: e.target.value }))}>
                  <option value="in_progress">In Progress</option>
                  <option value="offered">Offered / Selected</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>

            {entry.finalResult === 'offered' && (
              <div className="form-group">
                <label className="form-label text-xs">CTC Package (LPA)</label>
                <input className="form-input text-xs font-bold" placeholder="e.g. 12.5"
                  value={entry.package} onChange={e => setEntry(p => ({ ...p, package: e.target.value }))} />
              </div>
            )}

            {entry.finalResult === 'rejected' && (
              <div className="form-group">
                <label className="form-label text-xs">Rejection Reason *</label>
                <select className="form-select text-xs font-bold"
                  value={entry.rejectionReason}
                  onChange={e => setEntry(p => ({ ...p, rejectionReason: e.target.value }))} required>
                  <option value="">Select reason...</option>
                  {(FAILURE_REASONS || []).map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
            )}

            <div className="form-group">
              <label className="form-label text-xs">Mentor Remarks</label>
              <textarea className="form-input text-xs" rows="2"
                placeholder="e.g. Strong DSA, cleared technical — needs HR prep"
                value={entry.mentorAdvice} onChange={e => setEntry(p => ({ ...p, mentorAdvice: e.target.value }))} />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button type="button" className="btn btn-cancel text-xs" onClick={() => setShowCreate(false)}>Cancel</button>
              <button type="submit" disabled={creating} className="btn btn-lpu text-xs font-bold">
                {creating ? 'Saving...' : 'Save Placement Event'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── COMPANY DETAIL MODAL ────────────────────────────────────────── */}
      {selectedCompanyModal && (
        <CompanyDetailModal
          company={selectedCompanyModal}
          placements={placements}
          onClose={() => setSelectedCompanyModal(null)}
        />
      )}
    </div>
  );
}
