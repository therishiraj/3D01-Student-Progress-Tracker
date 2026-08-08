import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  addInteraction, uploadMultipleFiles,
  queryDocuments, getDocument, getCompanies, createCompany,
  getMeetingsByStudent, getPlacementsByStudent, getOpenActionItemsForStudent
} from '../../services/hybridService';
import { getInitials, formatDate } from '../../utils/helpers';
import {
  Trash2, CheckCircle2,
  Paperclip, Search, Check, Plus, Building2, Briefcase,
  User, Video, UserCheck, RotateCcw, Calendar, Copy, Upload,
  Info, Award, ShieldCheck, Mail, Phone, School, FileText,
  Users, Activity, X, ClipboardList, Star, Target, Clock,
  AlertTriangle, ListChecks
} from 'lucide-react';
import './InteractionForm.css';

// SECTION 1: INTERACTION TYPES
const INTERACTION_TYPES = [
  { id: 'In-Person Meeting', label: 'In-Person Meeting', icon: User },
  { id: 'Online / Call', label: 'Online / Call', icon: Video },
  { id: 'Walk-in Discussion', label: 'Walk-in Discussion', icon: UserCheck },
  { id: 'Follow-up', label: 'Follow-up', icon: RotateCcw },
];

// SECTION A OPTIONS (exact wording from the Agenda for HoD/HoS Meeting with Students form)
const REJECTION_STAGES = [
  'Resume Shortlisting', 'Aptitude Test', 'Technical Assessment',
  'Group Discussion', 'HR Interview', 'Technical Interview', 'Final Round',
];

const PRIMARY_REJECTION_REASONS = [
  'Lack of technical knowledge', 'Poor aptitude performance', 'Weak communication skills',
  'Lack of confidence', 'Interview anxiety', 'Inadequate company-specific preparation',
  'Resume issues', 'Salary/location preferences', 'Unsure', 'Other',
];

const PREP_HOURS_OPTIONS = ['<2 hours', '2–5 hours', '5–10 hours', '>10 hours'];

const IMPROVEMENT_AREA_OPTIONS = [
  'Aptitude', 'Coding', 'Core Subject Knowledge', 'HR Interview', 'Technical Interview',
  'Communication Skills', 'English Speaking', 'Resume Building', 'Group Discussion', 'Confidence',
];

// SECTION B: PLACEMENT READINESS AREAS (1 = Poor, 5 = Excellent)
const READINESS_AREAS = [
  { key: 'aptitude', label: 'Aptitude' },
  { key: 'technicalKnowledge', label: 'Technical Knowledge' },
  { key: 'communication', label: 'Communication' },
  { key: 'interviewConfidence', label: 'Interview Confidence' },
  { key: 'resumeQuality', label: 'Resume Quality' },
  { key: 'companySpecificPrep', label: 'Company-specific Preparation' },
];

// SECTION C
const GENUINE_EFFORT_OPTIONS = ['Yes', 'Partially', 'No'];

// SECTION D: AGREED ACTION PLAN (default rows exactly as in the paper form)
const DEFAULT_ACTION_PLAN_ROWS = [
  { area: 'Aptitude', action: '', owner: 'Student / Mentor', timeline: '', successIndicator: '' },
  { area: 'Technical Knowledge', action: '', owner: 'Student / Faculty', timeline: '', successIndicator: '' },
  { area: 'Coding / Domain Skills', action: '', owner: 'Student / Faculty', timeline: '', successIndicator: '' },
  { area: 'Communication / Interview Skills', action: '', owner: 'Student / Faculty', timeline: '', successIndicator: '' },
  { area: 'Resume / Profile Improvement', action: '', owner: 'Student / Faculty', timeline: '', successIndicator: '' },
  { area: 'Company-specific Preparation', action: '', owner: 'Student', timeline: '', successIndicator: '' },
  { area: 'Mentoring / Counselling', action: '', owner: 'HoD / Mentor', timeline: '', successIndicator: '' },
  { area: 'Other', action: '', owner: '', timeline: '', successIndicator: '' },
];

const OWNER_OPTIONS = ['Student', 'Student / Mentor', 'Student / Faculty', 'Mentor', 'Faculty', 'HoD', 'HoD / Mentor', 'Other'];

// SECTION E
const EXPECTED_OUTCOME_OPTIONS = [
  'Clear Aptitude Round', 'Clear Technical Round', 'Improve Interview Performance', 'Secure Placement Offer', 'Other',
];

const PRIMARY_ROOT_CAUSE_OPTIONS = [
  'Skill Gap', 'Preparation Gap', 'Communication Gap', 'Confidence/Behavioural Gap',
  'Poor Placement Strategy', 'Attendance/Discipline Issues', 'External/Personal Factors', 'Other',
];

// OVERALL CASE STATUS OPTIONS
const STATUS_OPTIONS = [
  { id: 'good', label: 'Good Progress', color: '#10B981', bg: '#D1FAE5' },
  { id: 'needs_improvement', label: 'Needs Improvement', color: '#B45309', bg: '#FEF3C7' },
  { id: 'critical', label: 'Critical Attention', color: '#B91C1C', bg: '#FEE2E2' },
];

// Small reusable 1-5 rating row (used throughout Section B)
function RatingRow({ label, value, onChange }) {
  return (
    <div className="readiness-rating-row">
      <span className="readiness-rating-label">{label}</span>
      <div className="readiness-rating-scale">
        {[1, 2, 3, 4, 5].map(n => (
          <button
            key={n}
            type="button"
            className={`readiness-score-btn ${value === n ? 'active' : ''}`}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function InteractionForm() {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const { studentId: paramStudentId } = useParams();
  const [searchParams] = useSearchParams();
  const targetStudentId = paramStudentId || searchParams.get('studentId');

  const today = new Date().toISOString().split('T')[0];

  // Student & meeting meta
  const [student, setStudent] = useState(null);
  const [loadingStudent, setLoadingStudent] = useState(!!targetStudentId);
  const [registrationNoInput, setRegistrationNoInput] = useState('');
  const [fetchingStudent, setFetchingStudent] = useState(false);
  const [fetchError, setFetchError] = useState('');

  const [interactionDate, setInteractionDate] = useState(today);
  const [interactionType, setInteractionType] = useState('In-Person Meeting');

  // Student Details header (as in the paper form)
  const [drivesAppeared, setDrivesAppeared] = useState('');
  const [testsCleared, setTestsCleared] = useState('');
  const [interviewsAttended, setInterviewsAttended] = useState('');

  // Optional related placement drive context
  const [companiesList, setCompaniesList] = useState([]);
  const [relatedCompany, setRelatedCompany] = useState('');
  const [showCreateCompanyModal, setShowCreateCompanyModal] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyIndustry, setNewCompanyIndustry] = useState('Technology / IT & Software');
  const [newCompanyWebsite, setNewCompanyWebsite] = useState('');
  const [newCompanyRoles, setNewCompanyRoles] = useState('Software Engineer, Full Stack Developer, Data Analyst');
  const [companyError, setCompanyError] = useState('');

  // SECTION A: Student Self-Assessment
  const [rejectionStage, setRejectionStage] = useState('');
  const [primaryReason, setPrimaryReason] = useState('');
  const [primaryReasonOther, setPrimaryReasonOther] = useState('');
  const [prepHours, setPrepHours] = useState('2–5 hours');
  const [improvementAreas, setImprovementAreas] = useState([]);

  // SECTION B: Placement Readiness
  const [readiness, setReadiness] = useState({
    aptitude: 3, technicalKnowledge: 3, communication: 3,
    interviewConfidence: 3, resumeQuality: 3, companySpecificPrep: 3,
  });

  // SECTION C: HoD/Mentor Discussion Points
  const [genuineEffort, setGenuineEffort] = useState('Yes');
  const [effortRemarks, setEffortRemarks] = useState('');
  const [strengths, setStrengths] = useState('');
  const [improvementAreasNote, setImprovementAreasNote] = useState('');
  const [personalConcerns, setPersonalConcerns] = useState('');

  // SECTION D: Agreed Action Plan
  const [actionPlanRows, setActionPlanRows] = useState(
    DEFAULT_ACTION_PLAN_ROWS.map((r, i) => ({ ...r, id: `row_${i}` }))
  );

  // SECTION E: Follow-up & HoD Overall Assessment
  const [nextReviewDate, setNextReviewDate] = useState('');
  const [expectedOutcomes, setExpectedOutcomes] = useState([]);
  const [expectedOutcomeOther, setExpectedOutcomeOther] = useState('');
  const [primaryRootCause, setPrimaryRootCause] = useState('');
  const [rootCauseOther, setRootCauseOther] = useState('');
  const [overallRemarks, setOverallRemarks] = useState('');
  const [overallStatus, setOverallStatus] = useState('good');
  const [selectedFiles, setSelectedFiles] = useState([]);

  // Previous open action items for this student (quick resolve while meeting)
  const [previousTasks, setPreviousTasks] = useState([]);
  const [previousTaskUpdates, setPreviousTaskUpdates] = useState([]);

  // Form State
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Load Companies
  useEffect(() => {
    async function loadComp() {
      try {
        const comps = await getCompanies();
        setCompaniesList(comps);
      } catch (err) {
        console.error('Error loading companies:', err);
      }
    }
    loadComp();
  }, []);

  // Live Student Meetings & Placements Metrics
  const [pastMeetingsCount, setPastMeetingsCount] = useState(0);
  const [lastMeetingDateVal, setLastMeetingDateVal] = useState(null);
  const [placementsCount, setPlacementsCount] = useState(0);

  useEffect(() => {
    if (!student?.id) return;
    getMeetingsByStudent(student.id, student.departmentId, student.mentorId)
      .then(mtgs => {
        setPastMeetingsCount(mtgs.length);
        if (mtgs.length > 0) setLastMeetingDateVal(mtgs[0].meetingDate || mtgs[0].createdAt);
      })
      .catch(console.error);

    getPlacementsByStudent(student.id, student.departmentId, student.mentorId)
      .then(pls => setPlacementsCount(pls.length))
      .catch(console.error);

    getOpenActionItemsForStudent(student.id)
      .then(tasks => {
        setPreviousTasks(tasks);
        setPreviousTaskUpdates(tasks.map(t => ({ id: t.id, status: t.status })));
      })
      .catch(console.error);
  }, [student?.id]);

  // Load Student
  useEffect(() => {
    let active = true;
    async function loadStudentData() {
      if (!targetStudentId) {
        try {
          const results = await queryDocuments('students', [], 'name', 'asc', 1);
          if (active && results.length > 0) applyStudentDefaults(results[0]);
        } catch (e) {
          console.warn('No sample student found:', e);
        } finally {
          if (active) setLoadingStudent(false);
        }
        return;
      }
      try {
        const studentDoc = await getDocument('students', targetStudentId);
        if (active && studentDoc) applyStudentDefaults(studentDoc);
      } catch (err) {
        console.error('Error fetching student:', err);
      } finally {
        if (active) setLoadingStudent(false);
      }
    }
    loadStudentData();
    return () => { active = false; };
  }, [targetStudentId]);

  // Pre-fill the "Drives Appeared" field from the student's record (still editable by the mentor)
  function applyStudentDefaults(s) {
    setStudent(s);
    const inferred = s?.drivesParticipated ?? s?.drivesRegistered;
    if (inferred !== undefined && inferred !== null) setDrivesAppeared(String(inferred));
  }

  // Fetch Student by Reg No
  async function handleFetchStudentByRegNo() {
    const reg = registrationNoInput.trim();
    if (!reg) return;
    setFetchingStudent(true);
    setFetchError('');
    try {
      const results = await queryDocuments('students', [{ field: 'registrationNo', op: '==', value: reg }]);
      if (results.length > 0) {
        applyStudentDefaults(results[0]);
      } else {
        setFetchError(`No student record found for Registration No "${reg}".`);
      }
    } catch (err) {
      console.error('Error fetching student:', err);
      setFetchError('Failed to fetch student details.');
    } finally {
      setFetchingStudent(false);
    }
  }

  function handleCopyRegNo() {
    if (student?.registrationNo) {
      navigator.clipboard.writeText(student.registrationNo);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function handleTogglePrevTask(taskId) {
    setPreviousTaskUpdates(prev =>
      prev.map(item => item.id === taskId
        ? { ...item, status: item.status === 'completed' ? 'pending' : 'completed' }
        : item)
    );
  }

  function toggleImprovementArea(item) {
    setImprovementAreas(prev => {
      if (prev.includes(item)) return prev.filter(i => i !== item);
      if (prev.length >= 3) return prev; // max 3, as per the paper form
      return [...prev, item];
    });
  }

  function toggleExpectedOutcome(item) {
    setExpectedOutcomes(prev => prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item]);
  }

  function updateActionPlanRow(id, field, value) {
    setActionPlanRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  }

  function handleAddActionPlanRow() {
    setActionPlanRows(prev => [...prev, { id: `row_${Date.now()}`, area: '', action: '', owner: 'Student', timeline: '', successIndicator: '' }]);
  }

  function handleRemoveActionPlanRow(id) {
    setActionPlanRows(prev => prev.filter(r => r.id !== id));
  }

  async function handleCreateCompanySubmit(e) {
    e.preventDefault();
    const name = newCompanyName.trim();
    if (!name) return;

    if (companiesList.some(c => c.name.toLowerCase() === name.toLowerCase())) {
      setCompanyError(`Company "${name}" already exists in the School Master Registry.`);
      return;
    }

    setCompanyError('');
    try {
      const created = await createCompany({
        name,
        schoolName: student?.schoolName || userProfile?.schoolName || 'School of Computing & AI',
        departmentId: student?.departmentId || userProfile?.departmentId || '',
        industry: newCompanyIndustry,
        website: newCompanyWebsite.trim(),
        roles: newCompanyRoles,
      }, userProfile);
      setCompaniesList(prev => [...prev, created]);
      setRelatedCompany(created.name);
      setNewCompanyName('');
      setNewCompanyWebsite('');
      setShowCreateCompanyModal(false);
    } catch (err) {
      console.error('Error creating company:', err);
      setCompanyError('Failed to register company in School Registry.');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!student || !student.id) {
      setError('Please select or search a valid student record first.');
      return;
    }
    if (!rejectionStage) {
      setError('Section A: Please select which stage the student usually gets rejected at.');
      return;
    }
    if (!primaryReason) {
      setError('Section A: Please select the primary reason believed for rejection.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      let uploadedAttachments = [];
      if (selectedFiles.length > 0) {
        const path = `departments/${student.departmentId}/students/${student.id}/spr_evidence`;
        uploadedAttachments = await uploadMultipleFiles(path, selectedFiles);
      }

      const parsedDate = interactionDate ? new Date(interactionDate + 'T12:00:00') : new Date();
      const resolvedPrimaryReason = primaryReason === 'Other' ? (primaryReasonOther.trim() || 'Other') : primaryReason;
      const resolvedRootCause = primaryRootCause === 'Other' ? (rootCauseOther.trim() || 'Other') : (primaryRootCause || 'None');

      const selfAssessment = {
        rejectionStage,
        primaryReason: resolvedPrimaryReason,
        prepHoursPerWeek: prepHours,
        improvementAreas,
      };

      const placementReadiness = { ...readiness };

      const hodDiscussion = {
        genuineEffort,
        remarks: effortRemarks.trim(),
        strengths: strengths.trim(),
        improvementAreas: improvementAreasNote.trim(),
        personalConcerns: personalConcerns.trim(),
      };

      // Only carry forward action-plan rows the mentor actually filled in
      const filledActionPlanRows = actionPlanRows
        .filter(r => (r.area && r.area.trim()) && (r.action && r.action.trim()))
        .map(r => ({
          area: r.area.trim(),
          action: r.action.trim(),
          owner: r.owner || 'Student',
          timeline: r.timeline || '',
          successIndicator: (r.successIndicator || '').trim(),
        }));

      const followUp = {
        nextReviewDate: nextReviewDate || '',
        expectedOutcomes,
        expectedOutcomeOther: expectedOutcomes.includes('Other') ? expectedOutcomeOther.trim() : '',
        primaryRootCause: resolvedRootCause,
        remarks: overallRemarks.trim(),
      };

      const summaryText = overallRemarks.trim() || [
        `Rejection stage: ${rejectionStage}`,
        `Primary reason: ${resolvedPrimaryReason}`,
        genuineEffort ? `Genuine effort: ${genuineEffort}` : '',
      ].filter(Boolean).join(' | ');

      const actionsList = filledActionPlanRows.map(r => ({
        task: r.action,
        category: r.area,
        priority: overallStatus === 'critical' ? 'high' : 'medium',
        deadline: r.timeline || '',
        owner: r.owner,
        successIndicator: r.successIndicator,
      }));

      const payload = {
        studentId: student.id,
        studentName: student.name,
        studentRegistrationNo: student.registrationNo,
        departmentId: student.departmentId,
        program: student.program,
        semester: student.semester || 'S6',
        mentorId: userProfile.id,
        mentorName: userProfile.name,
        meetingDate: parsedDate,
        interactionMode: interactionType,
        interactionType,
        severityLevel: overallStatus,
        rootCause: resolvedRootCause,
        summary: summaryText,
        nextFollowUpDate: nextReviewDate ? new Date(nextReviewDate + 'T12:00:00') : null,
        attachments: uploadedAttachments,
        relatedCompany: relatedCompany || '',
        cgpaAtMeeting: student.cgpa ?? null,
        drivesAppeared: drivesAppeared ? Number(drivesAppeared) : 0,
        testsCleared: testsCleared ? Number(testsCleared) : 0,
        interviewsAttended: interviewsAttended ? Number(interviewsAttended) : 0,
        selfAssessment,
        placementReadiness,
        hodDiscussion,
        actionPlanRows: filledActionPlanRows,
        followUp,
        categoriesCovered: ['Placement Intervention'],
      };

      await addInteraction(payload, actionsList, previousTaskUpdates);
      navigate(`/students/${student.id}`);
    } catch (err) {
      console.error('Error saving SPR:', err);
      setError('Failed to save Student Progress Record. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingStudent) return <div className="loading-spinner"><div className="spinner" /></div>;

  const currentStudentName = student?.name || 'Select a Student';
  const currentRegNo = student?.registrationNo || student?.vid || '—';
  const currentCgpa = student?.cgpa !== undefined && student?.cgpa !== null ? `${student.cgpa}` : '—';
  const currentPhone = student?.phone || '—';
  const currentEmail = student?.email || '—';

  return (
    <div className="spr-mockup-page-container">

      <div className="spr-split-workspace">

        {/* LEFT COLUMN: STUDENT PROFILE */}
        <aside className="spr-sidebar-panel">

          <div className="sidebar-student-search-box">
            <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block flex items-center gap-1">
              <Search size={12} className="text-primary" /> Search Student Registration
            </label>
            <div className="flex items-center gap-2">
              <div className="search-input-group flex-1">
                <Search size={14} className="search-input-icon text-muted" />
                <input
                  type="text"
                  className="form-input search-control-input font-mono font-bold text-xs"
                  placeholder="Enter Reg No..."
                  value={registrationNoInput}
                  onChange={e => setRegistrationNoInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleFetchStudentByRegNo(); } }}
                />
              </div>
              <button type="button" className="btn btn-primary btn-xs font-bold" onClick={handleFetchStudentByRegNo} disabled={fetchingStudent}>
                {fetchingStudent ? '...' : 'Find'}
              </button>
            </div>
            {fetchError && <div className="text-3xs text-danger font-semibold mt-1">{fetchError}</div>}
          </div>

          <div className="student-profile-hero-card">
            <div className="hero-top-badge flex-between items-center mb-3">
              <span className="text-3xs font-extrabold uppercase tracking-wider opacity-90">Student Profile</span>
              <span className="active-status-badge">{student ? 'Active' : 'Unselected'}</span>
            </div>

            <div className="student-hero-avatar-box mb-3">
              <div className="student-large-avatar">
                {(student?.photoURL || student?.avatarUrl)
                  ? <img src={student.photoURL || student.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />
                  : student?.name ? getInitials(student.name) : '?'}
              </div>
            </div>

            <h2 className="student-hero-name text-center text-lg font-black text-white mb-0.5">{currentStudentName}</h2>

            <div className="reg-no-pill-box text-center mb-2">
              <span className="reg-no-pill">
                Registration No. <strong>{currentRegNo}</strong>
                {student && (
                  <button type="button" onClick={handleCopyRegNo} className="copy-btn" title="Copy Registration No">
                    <Copy size={11} />
                  </button>
                )}
              </span>
              {copied && <span className="copied-toast">Copied!</span>}
            </div>

            <div className="student-tags-row flex justify-center gap-1 mb-3 flex-wrap">
              <span className="tag-chip">{student?.program || 'Program'}</span>
              <span className="tag-chip">{student?.batch ? `Batch ${student.batch}` : 'Batch'}</span>
              <span className="tag-chip">{student?.section ? `Sec ${student.section}` : (student?.semester ? `Sem ${student.semester}` : 'Section')}</span>
            </div>

            <div className="student-details-list">
              <div className="detail-item">
                <User size={13} className="text-muted" />
                <span>Faculty Mentor: <strong>{student?.mentorName || userProfile?.name || 'Faculty Mentor'}</strong></span>
              </div>
              <div className="detail-item">
                <School size={13} className="text-muted" />
                <span>School: <strong>{student?.schoolName || userProfile?.school || 'School of Computing'}</strong></span>
              </div>
              <div className="detail-item">
                <Award size={13} className="text-muted" />
                <span>Department: <strong>{student?.departmentName || userProfile?.departmentName || 'Department'}</strong></span>
              </div>
              <div className="detail-item">
                <Mail size={13} className="text-muted" />
                <span className="truncate">Email: <strong>{currentEmail}</strong></span>
              </div>
              <div className="detail-item">
                <Phone size={13} className="text-muted" />
                <span>Phone: <strong>{currentPhone}</strong></span>
              </div>
            </div>

            <div className="cgpa-highlight-box">
              <div>
                <span className="text-3xs uppercase font-extrabold text-muted block">Academic CGPA</span>
                <strong className="text-sm font-black text-main">{currentCgpa} {currentCgpa !== '—' && <small className="text-3xs font-bold text-muted">/ 10</small>}</strong>
              </div>
              <span className="badge badge-success text-3xs font-extrabold uppercase px-2 py-0.5">
                {currentCgpa === '—' ? 'Status' : parseFloat(currentCgpa) >= 9 ? 'High-CGPA' : parseFloat(currentCgpa) >= 6 ? 'Good' : 'Needs Focus'}
              </span>
            </div>
          </div>

          <div className="spr-sidebar-card">
            <h3 className="text-xs font-black text-main uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Users size={14} className="text-primary" /> Parent & Guardian Contact
            </h3>
            <div className="text-xs space-y-1.5 text-main">
              <div>Father: <strong>{student?.fatherName || student?.parentName || '—'}</strong></div>
              <div>Mother: <strong>{student?.motherName || '—'}</strong></div>
              <div>Phone: <strong className="font-mono text-primary">{student?.fatherPhone || student?.parentPhone || student?.parentContact || '—'}</strong></div>
              <div>Emergency: <strong className="font-mono text-danger">{student?.emergencyContact || student?.motherPhone || student?.phone || '—'}</strong></div>
            </div>
          </div>

          <div className="spr-sidebar-card">
            <h3 className="text-xs font-black text-main uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Briefcase size={14} className="text-success" /> Placement Status
            </h3>
            <div className="text-xs space-y-1.5 text-main">
              <div className="flex-between"><span>Status:</span> <span className="badge badge-success text-3xs uppercase font-extrabold">{student?.placementStatus === 'opted_in' ? 'Eligible & Active' : (student?.placementStatus || '—')}</span></div>
              <div className="flex-between"><span>Drives:</span> <strong>{placementsCount > 0 ? `${placementsCount} Companies Joined` : (student?.drivesRegistered ? `${student.drivesRegistered} Registered` : '—')}</strong></div>
            </div>
          </div>

          <div className="spr-sidebar-card">
            <h3 className="text-xs font-black text-main uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Activity size={14} className="text-purple" /> Mentoring Record Status
            </h3>
            <div className="text-xs space-y-1.5 text-main">
              <div className="flex-between"><span>Total Interactions:</span> <strong>{pastMeetingsCount > 0 ? `${pastMeetingsCount} Records` : '0 Records'}</strong></div>
              <div className="flex-between"><span>Pending Action Items:</span> <strong className="text-amber-700">{previousTasks.length} Pending</strong></div>
              <div className="flex-between"><span>Last Meeting:</span> <strong className="text-muted">{lastMeetingDateVal ? formatDate(lastMeetingDateVal) : '—'}</strong></div>
            </div>
          </div>

        </aside>

        {/* RIGHT MAIN PANEL: SPR FORM */}
        <main className="spr-main-panel">
          <header className="spr-form-main-header mb-2">
            <h1 className="text-xl font-black text-main flex items-center gap-2">
              <ClipboardList className="text-primary" size={24} /> One-to-One Placement Intervention Record
            </h1>
            <p className="text-xs text-muted mt-0.5">
              Digitized version of the HoD/HoS Agenda for Meeting with Students — diagnose the root cause and agree a measurable action plan.
            </p>
          </header>

          {error && <div className="login-error mb-3">{error}</div>}

          <form onSubmit={handleSubmit} className="spr-form-card-container">

            {/* SECTION 1 – RECORD INFORMATION / STUDENT DETAILS */}
            <section className="spr-form-section">
              <div className="section-title-row flex-between items-center mb-3">
                <h2 className="section-header-title flex items-center gap-2">
                  <FileText size={16} className="text-primary" /> STUDENT DETAILS & RECORD INFORMATION
                </h2>
                <span className="today-badge font-mono text-2xs font-bold text-muted flex items-center gap-1">
                  <Calendar size={12} /> {today}
                </span>
              </div>

              <div className="grid-2-col mb-3">
                <div className="form-group mb-0">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted">Student Registration Number *</label>
                  <div className="search-input-group">
                    <Search size={15} className="search-input-icon text-muted" />
                    <input type="text" className="form-input search-control-input font-mono font-bold text-xs" value={`${currentRegNo} - ${currentStudentName}`} readOnly />
                  </div>
                </div>
                <div className="form-group mb-0">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted">Meeting / Interaction Date *</label>
                  <input type="date" className="form-input text-xs font-semibold" value={interactionDate} max={today} onChange={e => setInteractionDate(e.target.value)} required />
                </div>
              </div>

              <div className="grid-3-col mb-3">
                <div className="form-group mb-0">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted">No. of Placement Drives Appeared</label>
                  <input type="number" min="0" className="form-input text-xs font-semibold" value={drivesAppeared} onChange={e => setDrivesAppeared(e.target.value)} placeholder="0" />
                </div>
                <div className="form-group mb-0">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted">No. of Tests Cleared</label>
                  <input type="number" min="0" className="form-input text-xs font-semibold" value={testsCleared} onChange={e => setTestsCleared(e.target.value)} placeholder="0" />
                </div>
                <div className="form-group mb-0">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted">No. of Interviews Attended</label>
                  <input type="number" min="0" className="form-input text-xs font-semibold" value={interviewsAttended} onChange={e => setInterviewsAttended(e.target.value)} placeholder="0" />
                </div>
              </div>

              <div className="form-group mb-0">
                <label className="form-label text-2xs font-extrabold uppercase text-muted mb-2 block">Mode of Interaction *</label>
                <div className="interaction-mode-pills-grid">
                  {INTERACTION_TYPES.map(type => {
                    const IconComp = type.icon;
                    const isSelected = interactionType === type.id;
                    return (
                      <button key={type.id} type="button" className={`interaction-mode-card ${isSelected ? 'selected' : ''}`} onClick={() => setInteractionType(type.id)}>
                        <IconComp size={18} className={isSelected ? 'text-primary' : 'text-muted'} />
                        <span className="text-xs font-bold">{type.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* PREVIOUS OPEN ACTION ITEMS */}
            {previousTasks.length > 0 && (
              <section className="spr-form-section previous-tasks-section">
                <div className="flex-between mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1">
                    <Clock size={14} className="text-primary" /> Previous Open Action Items ({previousTasks.length})
                  </h4>
                  <span className="text-2xs text-muted">Click to mark completed</span>
                </div>
                <div className="previous-tasks-list">
                  {previousTasks.map(task => {
                    const updateItem = previousTaskUpdates.find(u => u.id === task.id);
                    const isDone = updateItem?.status === 'completed';
                    return (
                      <div key={task.id} className={`previous-task-card ${isDone ? 'resolved' : ''}`}>
                        <div className="flex items-center gap-2 flex-1">
                          <button type="button" className={`task-check-toggle ${isDone ? 'checked' : ''}`} onClick={() => handleTogglePrevTask(task.id)}>
                            {isDone ? <Check size={14} /> : null}
                          </button>
                          <span className={`text-xs ${isDone ? 'line-through text-muted' : 'font-medium'}`}>{task.task}</span>
                        </div>
                        <span className={`badge ${isDone ? 'badge-success' : 'badge-warning'} text-2xs`}>{isDone ? 'Resolved Today' : 'Still Pending'}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* SECTION A – STUDENT SELF-ASSESSMENT */}
            <section className="spr-form-section">
              <h2 className="section-header-title flex items-center gap-2 mb-1">
                <User size={16} className="text-primary" /> SECTION A – STUDENT SELF-ASSESSMENT
              </h2>
              <p className="text-2xs text-muted mb-3">To be answered by the student before or during the discussion.</p>

              {/* Optional related company / drive */}
              <div className="form-group mb-3">
                <div className="flex-between items-center mb-1">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted mb-0">Related Company / Drive (optional)</label>
                  <button type="button" className="btn btn-ghost btn-xs text-primary font-bold flex items-center gap-1" onClick={() => setShowCreateCompanyModal(true)}>
                    <Plus size={12} /> Add New Company
                  </button>
                </div>
                <select className="form-select text-xs font-semibold" value={relatedCompany} onChange={e => setRelatedCompany(e.target.value)}>
                  <option value="">Not tied to a specific drive</option>
                  {companiesList.map(c => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>

              <div className="form-group mb-3">
                <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">1. Which stage do you usually get rejected at? *</label>
                <div className="pdf-radio-grid">
                  {REJECTION_STAGES.map(stage => (
                    <button key={stage} type="button" className={`pdf-radio-pill ${rejectionStage === stage ? 'selected' : ''}`} onClick={() => setRejectionStage(stage)}>
                      {rejectionStage === stage && <Check size={12} className="inline mr-1" />}{stage}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group mb-3">
                <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">2. What do you believe is the primary reason for your rejection? *</label>
                <div className="pdf-radio-grid">
                  {PRIMARY_REJECTION_REASONS.map(reason => (
                    <button key={reason} type="button" className={`pdf-radio-pill ${primaryReason === reason ? 'selected' : ''}`} onClick={() => setPrimaryReason(reason)}>
                      {primaryReason === reason && <Check size={12} className="inline mr-1" />}{reason}
                    </button>
                  ))}
                </div>
                {primaryReason === 'Other' && (
                  <input type="text" className="form-input text-xs mt-2" placeholder="Please specify..." value={primaryReasonOther} onChange={e => setPrimaryReasonOther(e.target.value)} />
                )}
              </div>

              <div className="form-group mb-3">
                <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">3. How many hours per week do you spend preparing specifically for placements?</label>
                <div className="pdf-radio-grid">
                  {PREP_HOURS_OPTIONS.map(h => (
                    <button key={h} type="button" className={`pdf-radio-pill ${prepHours === h ? 'selected' : ''}`} onClick={() => setPrepHours(h)}>
                      {prepHours === h && <Check size={12} className="inline mr-1" />}{h}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group mb-0">
                <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">4. Which areas need the most improvement? (Select up to three) — {improvementAreas.length}/3 selected</label>
                <div className="pdf-radio-grid">
                  {IMPROVEMENT_AREA_OPTIONS.map(area => {
                    const isSelected = improvementAreas.includes(area);
                    const disabled = !isSelected && improvementAreas.length >= 3;
                    return (
                      <button key={area} type="button" disabled={disabled} className={`pdf-radio-pill ${isSelected ? 'selected' : ''} ${disabled ? 'disabled' : ''}`} onClick={() => toggleImprovementArea(area)}>
                        {isSelected && <Check size={12} className="inline mr-1" />}{area}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* SECTION B – PLACEMENT READINESS */}
            <section className="spr-form-section">
              <h2 className="section-header-title flex items-center gap-2 mb-1">
                <Star size={16} className="text-primary" /> SECTION B – PLACEMENT READINESS
              </h2>
              <p className="text-2xs text-muted mb-3">Rate yourself: 1 = Poor, 5 = Excellent.</p>
              <div className="readiness-ratings-block">
                {READINESS_AREAS.map(area => (
                  <RatingRow
                    key={area.key}
                    label={area.label}
                    value={readiness[area.key]}
                    onChange={n => setReadiness(prev => ({ ...prev, [area.key]: n }))}
                  />
                ))}
              </div>
            </section>

            {/* SECTION C – HOD DISCUSSION POINTS */}
            <section className="spr-form-section">
              <h2 className="section-header-title flex items-center gap-2 mb-1">
                <ShieldCheck size={16} className="text-primary" /> SECTION C – HOD DISCUSSION POINTS
              </h2>
              <p className="text-2xs text-muted mb-3">To be filled in by the HoD / Mentor during the discussion.</p>

              <div className="form-group mb-3">
                <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">5. Has the student demonstrated genuine effort towards placement preparation? *</label>
                <div className="pdf-radio-grid">
                  {GENUINE_EFFORT_OPTIONS.map(opt => (
                    <button key={opt} type="button" className={`pdf-radio-pill ${genuineEffort === opt ? 'selected' : ''}`} onClick={() => setGenuineEffort(opt)}>
                      {genuineEffort === opt && <Check size={12} className="inline mr-1" />}{opt}
                    </button>
                  ))}
                </div>
                <textarea className="form-textarea text-xs mt-2" rows="2" placeholder="Remarks..." value={effortRemarks} onChange={e => setEffortRemarks(e.target.value)} />
              </div>

              <div className="grid-2-col mb-3">
                <div className="form-group mb-0">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">6. Key strengths observed by the department</label>
                  <textarea className="form-textarea text-xs" rows="3" value={strengths} onChange={e => setStrengths(e.target.value)} />
                </div>
                <div className="form-group mb-0">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">7. Key improvement areas identified</label>
                  <textarea className="form-textarea text-xs" rows="3" value={improvementAreasNote} onChange={e => setImprovementAreasNote(e.target.value)} />
                </div>
              </div>

              <div className="form-group mb-0">
                <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">8. Any personal, medical, financial, or family concerns affecting placement performance?</label>
                <textarea className="form-textarea text-xs" rows="2" placeholder="Optional — sensitive information, visible to HoD/Mentor only" value={personalConcerns} onChange={e => setPersonalConcerns(e.target.value)} />
              </div>
            </section>

            {/* SECTION D – AGREED ACTION PLAN */}
            <section className="spr-form-section">
              <div className="flex-between items-center mb-1">
                <h2 className="section-header-title flex items-center gap-2">
                  <Target size={16} className="text-primary" /> SECTION D – AGREED ACTION PLAN
                </h2>
                <button type="button" className="btn btn-secondary btn-sm text-xs font-bold flex items-center gap-1" onClick={handleAddActionPlanRow}>
                  <Plus size={14} /> Add Row
                </button>
              </div>
              <p className="text-2xs text-muted mb-3">
                Each action should be specific, practical, achievable and measurable, with a clear owner, timeline and success indicator. These rows also sync automatically to the student's action-item checklist.
              </p>

              <div className="action-plan-table">
                <div className="action-plan-table-head">
                  <span>Improvement Area</span>
                  <span>Specific Action to be Taken</span>
                  <span>Owner</span>
                  <span>Timeline</span>
                  <span>Success Indicator</span>
                  <span></span>
                </div>
                {actionPlanRows.map(row => (
                  <div key={row.id} className="action-plan-table-row">
                    <input type="text" className="form-input text-xs font-semibold" placeholder="Area" value={row.area} onChange={e => updateActionPlanRow(row.id, 'area', e.target.value)} />
                    <textarea className="form-textarea text-xs" rows="2" placeholder="Specific action to be taken..." value={row.action} onChange={e => updateActionPlanRow(row.id, 'action', e.target.value)} />
                    <select className="form-select text-xs" value={row.owner} onChange={e => updateActionPlanRow(row.id, 'owner', e.target.value)}>
                      <option value="">Owner...</option>
                      {OWNER_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                    <input type="date" className="form-input text-xs" value={row.timeline} min={today} onChange={e => updateActionPlanRow(row.id, 'timeline', e.target.value)} />
                    <input type="text" className="form-input text-xs" placeholder="e.g. Clear 80% of mock tests" value={row.successIndicator} onChange={e => updateActionPlanRow(row.id, 'successIndicator', e.target.value)} />
                    <button type="button" className="btn btn-ghost btn-xs text-danger" onClick={() => handleRemoveActionPlanRow(row.id)} title="Remove row">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="guidelines-alert-box p-3 bg-amber-soft border border-amber-line rounded-lg flex items-start gap-2 mt-3">
                <Info size={16} className="text-amber-700 flex-shrink-0 mt-0.5" />
                <p className="text-3xs text-amber-800 leading-tight">
                  Rows left with no action text are not saved as action items — fill in only the areas relevant to this discussion.
                </p>
              </div>
            </section>

            {/* SECTION E – FOLLOW-UP & HOD OVERALL ASSESSMENT */}
            <section className="spr-form-section">
              <h2 className="section-header-title flex items-center gap-2 mb-3">
                <ListChecks size={16} className="text-primary" /> SECTION E – FOLLOW-UP & HOD OVERALL ASSESSMENT
              </h2>

              <div className="grid-2-col mb-3">
                <div className="form-group mb-0">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">Next Review Date</label>
                  <input type="date" className="form-input text-xs font-semibold" value={nextReviewDate} min={today} onChange={e => setNextReviewDate(e.target.value)} />
                </div>
                <div className="form-group mb-0">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">
                    <AlertTriangle size={13} className="inline mr-1" /> Primary Root Cause (HoD Overall Assessment) *
                  </label>
                  <select className="form-select text-xs font-semibold" value={primaryRootCause} onChange={e => setPrimaryRootCause(e.target.value)} required>
                    <option value="">Choose one...</option>
                    {PRIMARY_ROOT_CAUSE_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                  {primaryRootCause === 'Other' && (
                    <input type="text" className="form-input text-xs mt-2" placeholder="Please specify..." value={rootCauseOther} onChange={e => setRootCauseOther(e.target.value)} />
                  )}
                </div>
              </div>

              <div className="form-group mb-3">
                <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">Expected Outcome by Next Review</label>
                <div className="pdf-radio-grid">
                  {EXPECTED_OUTCOME_OPTIONS.map(opt => {
                    const isSelected = expectedOutcomes.includes(opt);
                    return (
                      <button key={opt} type="button" className={`pdf-radio-pill ${isSelected ? 'selected' : ''}`} onClick={() => toggleExpectedOutcome(opt)}>
                        {isSelected && <Check size={12} className="inline mr-1" />}{opt}
                      </button>
                    );
                  })}
                </div>
                {expectedOutcomes.includes('Other') && (
                  <input type="text" className="form-input text-xs mt-2" placeholder="Please specify..." value={expectedOutcomeOther} onChange={e => setExpectedOutcomeOther(e.target.value)} />
                )}
              </div>

              <div className="grid-2-col mb-3">
                <div className="form-group mb-0">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">Overall Case Status *</label>
                  <div className="overall-status-pill-grid">
                    {STATUS_OPTIONS.map(st => (
                      <button
                        key={st.id}
                        type="button"
                        className={`status-big-pill ${overallStatus === st.id ? 'active' : ''}`}
                        onClick={() => setOverallStatus(st.id)}
                        style={{
                          borderColor: overallStatus === st.id ? st.color : 'var(--line)',
                          backgroundColor: overallStatus === st.id ? st.bg : 'var(--surface)',
                          color: overallStatus === st.id ? st.color : 'var(--text-muted)',
                        }}
                      >
                        <span className="text-xs font-extrabold">{st.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="form-group mb-0">
                  <label className="form-label text-2xs flex items-center gap-1"><Paperclip size={14} /> Attach Evidence / Files (optional)</label>
                  <div className="evidence-upload-input-box p-2 bg-surface border border-line rounded-lg flex items-center gap-2">
                    <label className="btn btn-secondary btn-xs font-bold cursor-pointer flex items-center gap-1">
                      <Upload size={12} /> Browse Files
                      <input type="file" multiple accept="image/*,application/pdf" style={{ display: 'none' }} onChange={e => setSelectedFiles(Array.from(e.target.files || []))} />
                    </label>
                    <span className="text-xs text-muted">{selectedFiles.length > 0 ? `${selectedFiles.length} file(s) attached` : 'No files selected.'}</span>
                  </div>
                </div>
              </div>

              <div className="form-group mb-3">
                <label className="form-label text-2xs font-extrabold uppercase text-muted mb-1 block">Remarks & Recommendations</label>
                <textarea className="form-textarea text-xs" rows="3" placeholder="HoD's final remarks and recommendations for this student..." value={overallRemarks} onChange={e => setOverallRemarks(e.target.value)} />
              </div>

              <div className="guidelines-alert-box p-3 bg-blue-soft border border-blue-line rounded-lg flex items-start gap-2">
                <Info size={16} className="text-primary flex-shrink-0 mt-0.5" />
                <p className="text-3xs text-blue-900 leading-tight">
                  By saving this record, <strong>{userProfile?.name || 'the signed-in mentor'}</strong> confirms this discussion took place with <strong>{currentStudentName}</strong> on {interactionDate}. Digital signature is captured automatically via your account.
                </p>
              </div>
            </section>

            {/* FORM FOOTER */}
            <footer className="spr-form-footer pt-3 border-t border-line flex-between items-center">
              <button type="button" className="btn btn-cancel text-xs font-bold" onClick={() => navigate(-1)} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-lpu font-extrabold px-8 text-xs flex items-center gap-2" disabled={submitting || !student}>
                {submitting ? 'Saving Student Progress Record...' : <><CheckCircle2 size={16} /> Save Student Progress Record (SPR)</>}
              </button>
            </footer>

          </form>
        </main>
      </div>

      {/* CREATE NEW COMPANY MODAL */}
      {showCreateCompanyModal && (
        <div className="modal-backdrop-blur">
          <div className="modal-card-container">
            <div className="flex-between items-center mb-3 pb-2 border-b border-line">
              <div>
                <h3 className="text-base font-extrabold text-main flex items-center gap-2">
                  <Building2 className="text-primary" size={20} /> Register New Company
                </h3>
                <span className="text-2xs text-muted block mt-0.5">School Master Registry</span>
              </div>
              <button type="button" className="btn btn-ghost btn-xs text-muted hover:text-main" onClick={() => setShowCreateCompanyModal(false)}>
                <X size={18} />
              </button>
            </div>

            {companyError && <div className="text-xs text-danger font-semibold mb-3 bg-danger-soft p-2.5 rounded-lg border border-danger-line">{companyError}</div>}

            <form onSubmit={handleCreateCompanySubmit} className="space-y-3">
              <div className="form-group">
                <label className="form-label text-2xs font-extrabold uppercase text-muted block">Company Name *</label>
                <input type="text" className="form-input text-xs font-bold" placeholder="e.g. Amazon, TCS, Google, Infosys..." value={newCompanyName} onChange={e => setNewCompanyName(e.target.value)} required autoFocus />
              </div>

              <div className="grid-2-col">
                <div className="form-group">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted block">Industry Sector</label>
                  <select className="form-select text-xs font-semibold" value={newCompanyIndustry} onChange={e => setNewCompanyIndustry(e.target.value)}>
                    <option value="Technology / IT & Software">Technology / IT & Software</option>
                    <option value="Core Engineering & Electronics">Core Engineering & Electronics</option>
                    <option value="Finance & Banking">Finance & Banking</option>
                    <option value="Consulting & Business Services">Consulting & Business Services</option>
                    <option value="Healthcare & Pharma">Healthcare & Pharma</option>
                    <option value="Other Industry">Other Industry</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label text-2xs font-extrabold uppercase text-muted block">Website (Optional)</label>
                  <input type="url" className="form-input text-xs font-semibold" placeholder="https://company.com" value={newCompanyWebsite} onChange={e => setNewCompanyWebsite(e.target.value)} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label text-2xs font-extrabold uppercase text-muted block">Job Roles Offered (Comma Separated)</label>
                <input type="text" className="form-input text-xs font-semibold" placeholder="e.g. Software Engineer, AI Research Intern, Cloud Architect" value={newCompanyRoles} onChange={e => setNewCompanyRoles(e.target.value)} />
              </div>

              <div className="flex-end items-center gap-2.5 pt-3 border-t border-line">
                <button type="button" className="btn btn-cancel btn-sm font-bold" onClick={() => setShowCreateCompanyModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-lpu btn-sm font-bold flex items-center gap-1.5"><Plus size={15} /> Register Company</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
