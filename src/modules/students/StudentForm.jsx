import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getDocument, addStudent, updateStudent,
  getMentorsByDepartment, getDepartments, uploadFile
} from '../../services/hybridService';
import { BLOOD_GROUPS, PROGRAMS, SEMESTERS, SECTIONS } from '../../config/constants';
import {
  User, Shield, GraduationCap, Briefcase, Phone, Mail, MapPin,
  FileText, Award, Save, ArrowLeft, CheckCircle2, Building, Heart,
  ChevronRight, ChevronLeft, ChevronUp, ChevronDown, Layers, Camera, Check,
  BarChart3, CalendarClock, MessageSquare, Download, Sparkles
} from 'lucide-react';
import './StudentForm.css';

const FORM_TABS = [
  {
    id: 'personal', label: '1. Identity & Personal', icon: User,
    fields: ['name', 'registrationNo', 'gender', 'dob', 'bloodGroup', 'categoryCode', 'email', 'phone', 'permanentAddress', 'correspondingAddress'],
  },
  {
    id: 'family', label: '2. Family & Contacts', icon: Shield,
    fields: ['fatherName', 'fatherPhone', 'fatherOccupation', 'fatherEducation', 'motherName', 'motherPhone', 'motherOccupation', 'motherEducation', 'parentRelation', 'parentContact', 'parentEmail'],
  },
  {
    id: 'academics', label: '3. Academics & Standing', icon: GraduationCap,
    fields: ['program', 'degreeName', 'semester', 'batch', 'section', 'programDuration', 'cgpa', 'attendance', 'backlogCount', 'studyMode', 'mentorId'],
  },
  {
    id: 'qualifications', label: '4. Qualifications', icon: FileText,
    fields: ['tenthBoard', 'tenthYear', 'tenthMarks', 'twelfthBoard', 'twelfthYear', 'twelfthMarks', 'graduationUniversity', 'graduationYear', 'graduationMarks'],
  },
  {
    id: 'placement', label: '5. Placement & Drives', icon: Briefcase,
    fields: ['placementStatus', 'placementId', 'opportunityStartDate', 'companiesSelectedIn', 'drivesRegistered', 'drivesParticipated', 'selectedCount', 'skills', 'leetCodeUrl', 'githubUrl', 'linkedinUrl'],
  },
];

// Fields that must be filled before the record can be saved (see `required` on their inputs below).
// Kept in sync with every label in the form that carries a trailing "*".
const REQUIRED_FIELDS = ['name', 'registrationNo', 'gender', 'dob', 'email', 'phone', 'parentContact'];

// A record is "filled" for progress-tracking purposes if it holds a non-empty, non-default value.
// Numeric fields that default to 0 (backlogCount, drivesRegistered, etc.) are treated as unfilled
// until the mentor actively sets them, so the tab badge reflects real progress, not just defaults.
function isFieldFilled(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (typeof value === 'number') return value !== 0;
  return Boolean(value);
}

// Draft is only ever saved for the "Add New Student" flow — edit mode redirects to the
// StudentRecord inline editor before this component renders, so there's no risk of collision.
const DRAFT_STORAGE_KEY = 'sprs.newStudentDraft.v1';

function formatDraftTimestamp(ts) {
  if (!ts) return '';
  const diffMinutes = Math.round((Date.now() - ts) / 60000);
  if (diffMinutes < 1) return 'moments ago';
  if (diffMinutes === 1) return '1 minute ago';
  if (diffMinutes < 60) return `${diffMinutes} minutes ago`;
  return new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function StudentForm() {
  const { studentId } = useParams();
  const isEditMode = !!studentId;
  const { userProfile, departmentId, isAdmin, isHOD } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') || 'personal';
  const setActiveTab = (tabId) => setSearchParams({ tab: tabId }, { replace: true });

  useEffect(() => {
    if (isEditMode) {
      navigate(`/students/${studentId}?edit=true`, { replace: true });
    }
  }, [isEditMode, studentId, navigate]);

  const [showStepByStep, setShowStepByStep] = useState(false);

  // Collapsible section states
  const [collapsedSections, setCollapsedSections] = useState({
    personal: false,
    family: false,
    academics: false,
    qualifications: false,
    placement: false,
  });

  const toggleSectionCollapse = (secKey) => {
    setCollapsedSections(prev => ({ ...prev, [secKey]: !prev[secKey] }));
  };

  const [formData, setFormData] = useState({
    name: '',
    registrationNo: '',
    vid: '',
    email: '',
    phone: '',
    gender: 'Male',
    dob: '',
    bloodGroup: 'O+',
    categoryCode: 'OBC',
    address: '',
    permanentAddress: '',
    correspondingAddress: '',
    hosteller: false,
    hostelAddress: '',

    fatherName: '',
    fatherPhone: '',
    fatherOccupation: '',
    fatherEducation: '',
    motherName: '',
    motherPhone: '',
    motherOccupation: '',
    motherEducation: '',
    parentRelation: 'Father',
    parentContact: '',
    parentEmail: '',

    program: 'B.Tech AI & ML',
    degreeName: 'B.Tech AI & ML',
    batch: '2023-2027',
    semester: 1,
    section: 'A',
    programDuration: '4 year(s) | 8 semester(s)',
    studyMode: 'Full Time',
    cgpa: '',
    tenthMarks: '',
    tenthBoard: '',
    tenthYear: '',
    twelfthMarks: '',
    twelfthBoard: '',
    twelfthYear: '',
    graduationUniversity: '',
    graduationMarks: '',
    graduationYear: '',
    attendance: '',
    backlogCount: 0,
    mentorId: isAdmin ? '' : userProfile?.id || '',
    mentorName: isAdmin ? '' : userProfile?.name || '',
    departmentId: departmentId || '',
    departmentName: userProfile?.departmentName || '',

    placementStatus: 'unplaced',
    placementId: '',
    opportunityStartDate: '',
    companiesSelectedIn: '',
    drivesRegistered: 0,
    drivesParticipated: 0,
    selectedCount: 0,
    skills: '',
    leetCodeUrl: '',
    githubUrl: '',
    linkedinUrl: '',
  });

  function downloadSampleCSVTemplate() {
    const sampleHeaders = 'RegistrationNo,FullName,TeacherUID,MentorName,Email,Phone,Gender,DOB,BloodGroup,CategoryCode,Program,DegreeName,Department,Section,Batch,Semester,CGPA,Attendance,BacklogCount,FatherName,FatherPhone,FatherOccupation,FatherEducation,MotherName,MotherPhone,MotherOccupation,MotherEducation,ParentRelation,ParentPhone,ParentEmail,Address,PermanentAddress,Hosteller,TenthMarks,TenthBoard,TenthYear,TwelfthMarks,TwelfthBoard,TwelfthYear,GraduationUniversity,GraduationMarks,GraduationYear,PlacementStatus,PlacementId,CompaniesSelectedIn,Skills,LeetCodeUrl,GitHubUrl,LinkedInUrl,State,City\n';
    
    const sampleRows = 
      '12104510,Aarav Sharma,24001,Dr. Rajesh Sharma,aarav.12104510@lpu.in,9876543210,Male,2003-05-15,O+,General,B.Tech AI & ML,B.Tech AI & ML,Computer Science & AI,B,2023-2027,6,8.75,88,0,Vikram Sharma,9876543211,Business,Graduation,Sunita Sharma,9876543212,Homemaker,Graduation,Father,9876543211,vikram.sharma@example.com,"House 42, Model Town, Jalandhar","House 42, Model Town, Jalandhar",false,92.4,CBSE,2019,88.6,CBSE,2021,LPU,8.75,2027,placed,500102,Tech Mahindra,"Python, C++, Java, React, Machine Learning, SQL",https://leetcode.com/aarav_sharma,https://github.com/aaravsharma,https://linkedin.com/in/aaravsharma,Punjab,Jalandhar\n' +
      '12104511,Diya Patel,24001,Dr. Rajesh Sharma,diya.12104511@lpu.in,9876543212,Female,2003-08-20,A+,General,B.Tech Computer Science,B.Tech Computer Science,Computer Science & AI,A,2023-2027,6,9.20,94,0,Suresh Patel,9876543213,Engineer,Post Graduation,Anita Patel,9876543214,Teacher,Graduation,Father,9876543213,suresh.patel@example.com,"Flat 102, Navrangpura, Ahmedabad","Flat 102, Navrangpura, Ahmedabad",false,95.0,GSEB,2019,91.2,GSEB,2021,LPU,9.20,2027,unplaced,500103,None,"Java, Python, Data Structures, AWS",https://leetcode.com/diyapatel,https://github.com/diyapatel,https://linkedin.com/in/diyapatel,Gujarat,Ahmedabad\n';

    const blob = new Blob([sampleHeaders + sampleRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lpu_student_master_comprehensive_template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function fillSampleDemoData() {
    setFormData(prev => ({
      ...prev,
      name: 'Aarav Sharma',
      registrationNo: '12104510',
      email: 'aarav.12104510@lpu.in',
      phone: '+91 9876543210',
      gender: 'Male',
      dob: '2003-05-15',
      bloodGroup: 'O+',
      categoryCode: 'General',
      address: 'House 42, Model Town, Jalandhar, Punjab',
      permanentAddress: 'House 42, Model Town, Jalandhar, Punjab',
      correspondingAddress: 'BH-4 Hostel, Lovely Professional University',

      fatherName: 'Vikram Sharma',
      fatherPhone: '+91 9876543211',
      fatherOccupation: 'Business',
      fatherEducation: 'Graduation',
      motherName: 'Sunita Sharma',
      motherPhone: '+91 9876543212',
      motherOccupation: 'Homemaker',
      motherEducation: 'Graduation',
      parentRelation: 'Father',
      parentContact: '+91 9876543211',
      parentEmail: 'vikram.sharma@example.com',

      program: 'B.Tech AI & ML',
      degreeName: 'B.Tech AI & ML',
      batch: '2023-2027',
      semester: 6,
      section: 'B',
      programDuration: '4 year(s) | 8 semester(s)',
      studyMode: 'Full Time',
      cgpa: '8.75',
      tenthMarks: '92.4',
      tenthBoard: 'CBSE',
      tenthYear: '2019',
      twelfthMarks: '88.6',
      twelfthBoard: 'CBSE',
      twelfthYear: '2021',
      graduationUniversity: 'LPU',
      graduationMarks: '8.75',
      graduationYear: '2027',
      attendance: '88',
      backlogCount: 0,

      placementStatus: 'unplaced',
      placementId: '500102',
      opportunityStartDate: '15 Jan 2025',
      companiesSelectedIn: 'Tech Mahindra',
      drivesRegistered: 3,
      drivesParticipated: 2,
      selectedCount: 1,
      skills: 'Python, C++, Java, React, Machine Learning, SQL',
      leetCodeUrl: 'https://leetcode.com/aarav_sharma',
      githubUrl: 'https://github.com/aaravsharma',
      linkedinUrl: 'https://linkedin.com/in/aaravsharma',
    }));
  }

  const [departments, setDepartments] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);

  // ── Draft auto-save state ──────────────────────────────────────────────
  // Read any leftover draft synchronously via a lazy initializer (rather than an effect) so
  // there's no extra render, and no "setState during an effect" cascade to worry about.
  const [pendingDraft] = useState(() => { // { data, savedAt } found in localStorage on mount
    if (isEditMode) return null;
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const hasRealContent = parsed?.data && Object.entries(parsed.data).some(
        ([key, value]) => key !== 'mentorId' && key !== 'mentorName' && key !== 'departmentId' && key !== 'departmentName' && isFieldFilled(value)
      );
      return hasRealContent ? parsed : null;
    } catch (err) {
      console.error('Failed to read saved draft:', err);
      return null;
    }
  });
  const [showDraftBanner, setShowDraftBanner] = useState(() => pendingDraft !== null);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const skipNextAutosave = useRef(true); // don't write a draft on the very first render

  // Debounced auto-save: while the mentor is filling the "Add New Student" form,
  // silently persist their progress so a closed tab or dropped connection doesn't lose it.
  useEffect(() => {
    if (isEditMode || showDraftBanner) return;
    if (skipNextAutosave.current) {
      skipNextAutosave.current = false;
      return;
    }
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ data: formData, savedAt: Date.now() }));
        setLastSavedAt(Date.now());
      } catch (err) {
        console.error('Failed to auto-save draft:', err);
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [formData, isEditMode, showDraftBanner]);

  function restoreDraft() {
    if (pendingDraft?.data) {
      setFormData(prev => ({ ...prev, ...pendingDraft.data }));
      setLastSavedAt(pendingDraft.savedAt);
    }
    setShowDraftBanner(false);
  }

  function discardDraft() {
    try { localStorage.removeItem(DRAFT_STORAGE_KEY); } catch (err) { console.error('Failed to clear draft:', err); }
    setShowDraftBanner(false);
  }

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoUploading(true);
    setError('');
    try {
      const targetId = studentId || formData.registrationNo || Date.now().toString();
      const uploaded = await uploadFile(`avatars/students/${targetId}`, file);
      setFormData(prev => ({ ...prev, photoURL: uploaded.url, avatarUrl: uploaded.url }));
    } catch (err) {
      console.error('Failed to upload student photo:', err);
      setError(err.message || 'Failed to upload photo');
    } finally {
      setPhotoUploading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    if (isAdmin) {
      getDepartments().then(deps => {
        if (mounted) setDepartments(deps);
      });
    }

    const currentDeptId = formData.departmentId || departmentId;
    if (currentDeptId) {
      getMentorsByDepartment(currentDeptId).then(mList => {
        if (mounted) setMentors(mList);
      });
    }

    if (isEditMode) {
      getDocument('students', studentId)
        .then(data => {
          if (!mounted) return;
          if (data) {
            setFormData(prev => ({
              ...prev,
              ...data,
              registrationNo: data.registrationNo || data.id,
              vid: data.vid || '',
            }));
            if (data.departmentId && data.departmentId !== currentDeptId) {
              getMentorsByDepartment(data.departmentId).then(mList => {
                if (mounted) setMentors(mList);
              });
            }
          }
        })
        .catch(err => {
          console.error('Failed to fetch student:', err);
          if (mounted) setError('Could not load student record');
        })
        .finally(() => {
          if (mounted) setLoading(false);
        });
    }

    return () => { mounted = false; };
  }, [studentId, isEditMode, departmentId, isAdmin]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleDeptChange = async (e) => {
    const newDeptId = e.target.value;
    const selectedDept = departments.find(d => d.id === newDeptId);
    setFormData(prev => ({
      ...prev,
      departmentId: newDeptId,
      departmentName: selectedDept ? selectedDept.name : '',
      mentorId: '',
      mentorName: '',
    }));
    if (newDeptId) {
      const mList = await getMentorsByDepartment(newDeptId);
      setMentors(mList);
    } else {
      setMentors([]);
    }
  };

  const handleMentorChange = (e) => {
    const mId = e.target.value;
    const mObj = mentors.find(m => m.id === mId);
    setFormData(prev => ({
      ...prev,
      mentorId: mId,
      mentorName: mObj ? mObj.name : ''
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      const effectiveDeptId = formData.departmentId || departmentId;
      const payload = {
        ...formData,
        departmentId: effectiveDeptId,
        semester: Number(formData.semester),
        cgpa: formData.cgpa ? parseFloat(formData.cgpa) : 0,
        tenthMarks: formData.tenthMarks ? parseFloat(formData.tenthMarks) : 0,
        twelfthMarks: formData.twelfthMarks ? parseFloat(formData.twelfthMarks) : 0,
        attendance: formData.attendance ? parseFloat(formData.attendance) : 0,
        backlogCount: formData.backlogCount ? Number(formData.backlogCount) : 0,
        drivesRegistered: formData.drivesRegistered ? Number(formData.drivesRegistered) : 0,
        drivesParticipated: formData.drivesParticipated ? Number(formData.drivesParticipated) : 0,
        selectedCount: formData.selectedCount ? Number(formData.selectedCount) : 0,
      };

      if (isEditMode) {
        await updateStudent(studentId, payload, userProfile);
        navigate(`/students/${studentId}`);
      } else {
        const newId = await addStudent(payload, userProfile);
        try { localStorage.removeItem(DRAFT_STORAGE_KEY); } catch (err) { console.error('Failed to clear draft:', err); }
        navigate(`/students/${newId}`);
      }
    } catch (err) {
      console.error('Failed to save student:', err);
      setError(err.message || 'Failed to save student profile record');
    } finally {
      setSaving(false);
    }
  };

  // Edit mode redirects to StudentRecord's inline editor (see the effect above) — this
  // guard must come after every hook above so hook order stays identical on every render.
  if (isEditMode) return null;

  if (loading) {
    return (
      <div className="loading-spinner py-12 text-center">
        <div className="spinner"></div>
        <span className="mt-2 text-xs text-muted block">Loading student profile record...</span>
      </div>
    );
  }

  const studentAvatar = formData.photoURL || formData.avatarUrl;

  return (
    <div className="student-form-master-container">
      {/* TOP HEADER TITLE & CONTROLS BAR */}
      <div className="top-editor-header flex-between flex-wrap gap-4 items-center mb-3">
        <div>
          <h1 className="text-xl font-black text-main flex items-center gap-2">
            {isEditMode ? 'Edit Student Profile' : 'Add New Student'}
          </h1>
          <p className="text-xs text-muted">
            Complete student identity, family, academics, and placement details
            {!isEditMode && <span className="required-field-legend"> · <span className="text-danger font-bold">*</span> required to save</span>}
          </p>
          {!isEditMode && lastSavedAt && !showDraftBanner && (
            <p className="text-3xs text-muted draft-saved-indicator">
              <Check size={11} /> Draft auto-saved {formatDraftTimestamp(lastSavedAt)}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isEditMode && (
            <>
              <button
                type="button"
                className="btn btn-secondary text-xs font-bold flex items-center gap-1.5"
                onClick={downloadSampleCSVTemplate}
              >
                <Download size={14} /> Download Excel Template
              </button>
              <button
                type="button"
                className="btn btn-draft text-xs font-bold flex items-center gap-1.5"
                onClick={fillSampleDemoData}
              >
                <Sparkles size={14} /> Fill Demo Sample Data
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-secondary text-xs font-bold flex items-center gap-1.5"
            onClick={() => setShowStepByStep(prev => !prev)}
          >
            <Layers size={14} />
            {showStepByStep ? 'Show All Sections' : 'Step-by-Step View'}
          </button>
          <button
            type="button"
            className="btn btn-cancel text-xs font-bold"
            onClick={() => navigate(isEditMode ? `/students/${studentId}` : '/students')}
          >
            <ArrowLeft size={14} /> Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="btn btn-lpu font-bold text-xs flex items-center gap-1.5"
          >
            <Save size={14} /> {saving ? 'Saving...' : 'Save Student'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-3 text-xs bg-red-50 text-red-700 rounded-lg border border-red-200 font-medium">
          {error}
        </div>
      )}

      {showDraftBanner && (
        <div className="draft-restore-banner">
          <div className="flex items-center gap-2">
            <Layers size={16} className="flex-shrink-0" />
            <span>
              You have an unsaved draft from <strong>{formatDraftTimestamp(pendingDraft?.savedAt)}</strong>. Restore it and pick up where you left off?
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button type="button" className="btn btn-lpu btn-xs font-bold" onClick={restoreDraft}>Restore Draft</button>
            <button type="button" className="btn btn-ghost btn-xs font-bold" onClick={discardDraft}>Discard</button>
          </div>
        </div>
      )}

      {/* STEPPER TABS NAVIGATION BAR */}
      <nav className="mockup-stepper-tabs">
        {FORM_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const filledCount = tab.fields.filter(f => isFieldFilled(formData[f])).length;
          const totalCount = tab.fields.length;
          const isComplete = filledCount === totalCount;
          const missingRequired = tab.fields.some(f => REQUIRED_FIELDS.includes(f) && !isFieldFilled(formData[f]));
          return (
            <button
              key={tab.id}
              type="button"
              className={`stepper-tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span className="tab-step-icon"><Icon size={14} /></span>
              <span className="tab-step-label">{tab.label}</span>
              <span
                className={`tab-completion-badge ${isComplete ? 'complete' : ''} ${missingRequired ? 'needs-required' : ''}`}
                title={missingRequired ? 'Has required fields still empty' : `${filledCount} of ${totalCount} fields filled`}
              >
                {isComplete ? <Check size={11} /> : `${filledCount}/${totalCount}`}
              </span>
            </button>
          );
        })}
      </nav>

      {/* FORM EDITOR MAIN WORKSPACE (2 COLUMNS: SIDEBAR & MAIN SECTIONS) */}
      <div className="editor-workspace-grid">
        
        {/* LEFT COLUMN: STUDENT IDENTITY SIDEBAR & QUICK SUMMARY */}
        <aside className="editor-left-sidebar">
          
          {/* Card 1: Student Identity & Photo Box */}
          <div className="sidebar-identity-box">
            
            {/* Square Photo Box */}
            <div className="sidebar-square-photo-container">
              {studentAvatar ? (
                <img src={studentAvatar} alt={formData.name} className="hero-full-photo-square" />
              ) : (
                <div className="hero-initials-square">
                  <span>{formData.name ? formData.name.charAt(0).toUpperCase() : 'S'}</span>
                </div>
              )}
              <label className="photo-camera-overlay-badge" title="Change Photo" style={{ cursor: photoUploading ? 'wait' : 'pointer' }}>
                <Camera size={14} />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  style={{ display: 'none' }}
                  disabled={photoUploading}
                  onChange={handlePhotoSelect}
                />
              </label>
            </div>

            <div className="sidebar-bio-stack">
              <h2 className="sidebar-student-name">{formData.name || 'New Student Record'}</h2>
              <div className="reg-pill-box">
                <span className="reg-no-badge">Reg No: {formData.registrationNo || 'Pending Reg'}</span>
              </div>

              <div className="sidebar-program-line font-semibold">
                {formData.degreeName || formData.program || 'B.Tech AI & ML'}
              </div>
              <div className="sidebar-sub-program text-xs text-muted">
                Semester {formData.semester || 1} ({formData.batch || '2023-2027'})
              </div>
              <div className="sidebar-section-line text-xs font-semibold">
                Section {formData.section || 'A'}
              </div>

              <div className="sidebar-meta-list text-xs text-muted border-t pt-2 mt-2">
                <div className="meta-line flex items-center gap-1.5">
                  <Mail size={12} className="text-muted flex-shrink-0" />
                  <span className="truncate">{formData.email || 'student@lpu.in'}</span>
                </div>
                <div className="meta-line flex items-center gap-1.5 font-mono">
                  <Phone size={12} className="text-muted flex-shrink-0" />
                  <span>{formData.phone || '+91 0000000000'}</span>
                </div>
                <div className="meta-line flex items-center gap-1.5">
                  <User size={12} className="text-muted flex-shrink-0" />
                  <span>Mentor: <strong>{formData.mentorName || 'Faculty Mentor'}</strong></span>
                </div>
                <div className="meta-line flex items-center gap-1.5">
                  <GraduationCap size={12} className="text-muted flex-shrink-0" />
                  <span>Batch: <strong>{formData.batch || '2023-2027'}</strong></span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Quick Summary */}
          <div className="sidebar-quick-summary-box">
            <div className="summary-title font-bold text-xs text-main mb-2">Quick Summary</div>
            <div className="quick-summary-stack">
              <div className="summary-item-row">
                <div className="kpi-mini-icon bg-blue-soft text-primary"><BarChart3 size={16} /></div>
                <div>
                  <div className="summary-num font-black text-sm">{formData.cgpa || '0.0'}</div>
                  <div className="summary-label text-3xs uppercase font-bold text-muted">Cumulative CGPA</div>
                  <div className="summary-sub text-3xs text-muted">Equivalent: {formData.cgpa ? `${(Number(formData.cgpa) * 10).toFixed(1)}%` : '0.0%'}</div>
                </div>
              </div>

              <div className="summary-item-row">
                <div className="kpi-mini-icon bg-orange-soft text-orange-600"><CalendarClock size={16} /></div>
                <div>
                  <div className="summary-num font-black text-sm text-orange-600">{formData.attendance ? `${formData.attendance}%` : '0%'}</div>
                  <div className="summary-label text-3xs uppercase font-bold text-muted">Attendance Rate</div>
                  <div className="summary-sub text-3xs text-slate-500 font-bold">{formData.attendance && Number(formData.attendance) < 75 ? 'Warning: Low' : 'Normal'}</div>
                </div>
              </div>

              <div className="summary-item-row">
                <div className="kpi-mini-icon bg-purple-soft text-purple-600"><MessageSquare size={16} /></div>
                <div>
                  <div className="summary-num font-black text-sm">0</div>
                  <div className="summary-label text-3xs uppercase font-bold text-muted">Mentoring Interactions</div>
                  <div className="summary-sub text-3xs text-muted">Recorded Sessions</div>
                </div>
              </div>

              <div className="summary-item-row">
                <div className="kpi-mini-icon bg-emerald-soft text-emerald-600"><Briefcase size={16} /></div>
                <div>
                  <div className="summary-num font-black text-sm">{formData.selectedCount || 0} Offers</div>
                  <div className="summary-label text-3xs uppercase font-bold text-muted">Placement Drives & Offers</div>
                  <div className="summary-sub text-3xs text-muted">{formData.drivesRegistered || 1} Drives Registered</div>
                </div>
              </div>
            </div>
          </div>

        </aside>

        {/* RIGHT COLUMN: 5 COLLAPSIBLE MASTER FORM SECTIONS */}
        <form onSubmit={handleSubmit} className="editor-main-form">
          
          {/* SECTION 1: IDENTITY & PERSONAL */}
          {(!showStepByStep || activeTab === 'personal') && (
            <section className="editor-card-section">
              <div className="section-card-header flex-between">
                <div className="flex items-center gap-2">
                  <div className="header-icon-box bg-blue-soft text-primary">
                    <User size={16} />
                  </div>
                  <div>
                    <h3 className="section-title">1. Student Identity & Personal Info</h3>
                    <p className="section-subtitle">Personal details, contact info, and address</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-collapse-toggle"
                  onClick={() => toggleSectionCollapse('personal')}
                >
                  {collapsedSections.personal ? 'Expand ' : 'Collapse '}
                  {collapsedSections.personal ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </button>
              </div>

              {!collapsedSections.personal && (
                <div className="section-fields-body">
                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">Full Legal Name *</label>
                      <input
                        type="text"
                        name="name"
                        className="form-input font-bold"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="Bhavya Singh"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Registration Number *</label>
                      <input
                        type="text"
                        name="registrationNo"
                        className="form-input font-mono font-bold"
                        value={formData.registrationNo}
                        onChange={handleChange}
                        placeholder="24510"
                        required
                        disabled={isEditMode}
                      />
                    </div>
                  </div>

                  <div className="form-grid-4">
                    <div className="form-group">
                      <label className="form-label">Gender *</label>
                      <select name="gender" className="form-select" value={formData.gender} onChange={handleChange}>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Date of Birth *</label>
                      <input type="date" name="dob" className="form-input" value={formData.dob} onChange={handleChange} required />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Blood Group</label>
                      <select name="bloodGroup" className="form-select" value={formData.bloodGroup} onChange={handleChange}>
                        {BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Category Code</label>
                      <input type="text" name="categoryCode" className="form-input font-mono" value={formData.categoryCode} onChange={handleChange} placeholder="OBC" />
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label">Student Primary Email *</label>
                      <input
                        type="email"
                        name="email"
                        className="form-input font-medium"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="bhavya.24510@lpu.in"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Student Contact Number *</label>
                      <input
                        type="tel"
                        name="phone"
                        className="form-input font-mono font-bold"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="+91 9879394191"
                        required
                      />
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label">Permanent Residence Address</label>
                      <textarea
                        name="permanentAddress"
                        className="form-textarea"
                        rows="2"
                        value={formData.permanentAddress}
                        onChange={handleChange}
                        placeholder="Permanent street address, city, district, state, and pincode"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Corresponding Address</label>
                      <textarea
                        name="correspondingAddress"
                        className="form-textarea"
                        rows="2"
                        value={formData.correspondingAddress}
                        onChange={handleChange}
                        placeholder="Current active address during semester"
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* SECTION 2: FAMILY & CONTACTS */}
          {(!showStepByStep || activeTab === 'family') && (
            <section className="editor-card-section">
              <div className="section-card-header flex-between">
                <div className="flex items-center gap-2">
                  <div className="header-icon-box bg-blue-soft text-primary">
                    <Shield size={16} />
                  </div>
                  <div>
                    <h3 className="section-title">2. Parent & Guardian Contact Details</h3>
                    <p className="section-subtitle">Parent details, occupations, and emergency contact numbers</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-collapse-toggle"
                  onClick={() => toggleSectionCollapse('family')}
                >
                  {collapsedSections.family ? 'Expand ' : 'Collapse '}
                  {collapsedSections.family ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </button>
              </div>

              {!collapsedSections.family && (
                <div className="section-fields-body">
                  <div className="form-grid-4">
                    <div className="form-group">
                      <label className="form-label">Father's Full Name</label>
                      <input type="text" name="fatherName" className="form-input" value={formData.fatherName} onChange={handleChange} placeholder="Father full name" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Father's Contact Number</label>
                      <input type="tel" name="fatherPhone" className="form-input font-mono" value={formData.fatherPhone} onChange={handleChange} placeholder="+91 98xxx xxxxx" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Father's Occupation</label>
                      <input type="text" name="fatherOccupation" className="form-input" value={formData.fatherOccupation} onChange={handleChange} placeholder="e.g. Agriculture / Business" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Father's Education Level</label>
                      <input type="text" name="fatherEducation" className="form-input" value={formData.fatherEducation} onChange={handleChange} placeholder="e.g. Graduation / Post Graduation" />
                    </div>
                  </div>

                  <div className="form-grid-4">
                    <div className="form-group">
                      <label className="form-label">Mother's Full Name</label>
                      <input type="text" name="motherName" className="form-input" value={formData.motherName} onChange={handleChange} placeholder="Mother full name" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Mother's Contact Number</label>
                      <input type="tel" name="motherPhone" className="form-input font-mono" value={formData.motherPhone} onChange={handleChange} placeholder="+91 98xxx xxxxx" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Mother's Occupation</label>
                      <input type="text" name="motherOccupation" className="form-input" value={formData.motherOccupation} onChange={handleChange} placeholder="e.g. House Wife / Service" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Mother's Education Level</label>
                      <input type="text" name="motherEducation" className="form-input" value={formData.motherEducation} onChange={handleChange} placeholder="e.g. Graduation" />
                    </div>
                  </div>

                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">Designated Primary Contact</label>
                      <select name="parentRelation" className="form-select font-bold" value={formData.parentRelation} onChange={handleChange}>
                        <option value="Father">Father</option>
                        <option value="Mother">Mother</option>
                        <option value="Guardian">Guardian</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Primary Parent Contact Number *</label>
                      <input type="tel" name="parentContact" className="form-input font-mono font-bold" value={formData.parentContact || formData.fatherPhone} onChange={handleChange} placeholder="+91 98xxx xxxxx" required />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Parent Email Address</label>
                      <input type="email" name="parentEmail" className="form-input" value={formData.parentEmail} onChange={handleChange} placeholder="parent@example.com" />
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* SECTION 3: ACADEMICS & STANDING */}
          {(!showStepByStep || activeTab === 'academics') && (
            <section className="editor-card-section">
              <div className="section-card-header flex-between">
                <div className="flex items-center gap-2">
                  <div className="header-icon-box bg-blue-soft text-primary">
                    <GraduationCap size={16} />
                  </div>
                  <div>
                    <h3 className="section-title">3. Academic Details & Performance</h3>
                    <p className="section-subtitle">Program, batch, section, CGPA, attendance, and assigned mentor</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-collapse-toggle"
                  onClick={() => toggleSectionCollapse('academics')}
                >
                  {collapsedSections.academics ? 'Expand ' : 'Collapse '}
                  {collapsedSections.academics ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </button>
              </div>

              {!collapsedSections.academics && (
                <div className="section-fields-body">
                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">Degree Program</label>
                      <select name="program" className="form-select font-bold" value={formData.program} onChange={handleChange}>
                        {PROGRAMS.map(prog => <option key={prog} value={prog}>{prog}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Degree Full Name</label>
                      <input type="text" name="degreeName" className="form-input font-medium" value={formData.degreeName} onChange={handleChange} placeholder="e.g. Master of Technology (Computer Science and Engineering)" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Current Semester</label>
                      <select name="semester" className="form-select font-bold" value={formData.semester} onChange={handleChange}>
                        {SEMESTERS.map(sem => <option key={sem} value={sem}>Semester {sem}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">Batch</label>
                      <input type="text" name="batch" className="form-input font-bold" value={formData.batch} onChange={handleChange} placeholder="2023-2027" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Section</label>
                      <input type="text" name="section" className="form-input font-bold" value={formData.section} onChange={handleChange} placeholder="e.g. Section B, K23PN, B14" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Program Duration</label>
                      <input type="text" name="programDuration" className="form-input" value={formData.programDuration} onChange={handleChange} placeholder="e.g. 2 year(s) | 4 semester(s)" />
                    </div>
                  </div>

                  <div className="form-grid-4">
                    <div className="form-group">
                      <label className="form-label">Cumulative CGPA (0-10)</label>
                      <input type="number" min="0" max="10" step="0.01" name="cgpa" className="form-input font-bold" value={formData.cgpa} onChange={handleChange} placeholder="9.6" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Attendance Rate (%)</label>
                      <input type="number" min="0" max="100" step="0.1" name="attendance" className="form-input font-bold" value={formData.attendance} onChange={handleChange} placeholder="72" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Active Backlog Count</label>
                      <input type="number" min="0" max="20" name="backlogCount" className="form-input font-bold text-danger" value={formData.backlogCount} onChange={handleChange} placeholder="0" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Study Mode</label>
                      <select name="studyMode" className="form-select" value={formData.studyMode} onChange={handleChange}>
                        <option value="Full Time">Full Time</option>
                        <option value="PC : Program Completed">PC : Program Completed</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Assigned Faculty Mentor</label>
                    <select name="mentorId" className="form-select font-bold" value={formData.mentorId} onChange={handleMentorChange} disabled={!isHOD}>
                      <option value="">Unassigned</option>
                      {mentors.map(m => <option key={m.id} value={m.id}>{m.name} ({m.email})</option>)}
                    </select>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* SECTION 4: PRIOR QUALIFICATIONS */}
          {(!showStepByStep || activeTab === 'qualifications') && (
            <section className="editor-card-section">
              <div className="section-card-header flex-between">
                <div className="flex items-center gap-2">
                  <div className="header-icon-box bg-blue-soft text-primary">
                    <FileText size={16} />
                  </div>
                  <div>
                    <h3 className="section-title">4. Prior Academic Qualifications</h3>
                    <p className="section-subtitle">10th, 12th/Diploma, and graduation academic scores</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-collapse-toggle"
                  onClick={() => toggleSectionCollapse('qualifications')}
                >
                  {collapsedSections.qualifications ? 'Expand ' : 'Collapse '}
                  {collapsedSections.qualifications ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </button>
              </div>

              {!collapsedSections.qualifications && (
                <div className="section-fields-body">
                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">10th Board Name</label>
                      <input type="text" name="tenthBoard" className="form-input" value={formData.tenthBoard} onChange={handleChange} placeholder="e.g. CBSE / RBSE" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">10th Passing Year</label>
                      <input type="text" name="tenthYear" className="form-input font-mono" value={formData.tenthYear} onChange={handleChange} placeholder="2017" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">10th Percentage (%)</label>
                      <input type="number" step="0.01" name="tenthMarks" className="form-input font-bold" value={formData.tenthMarks} onChange={handleChange} placeholder="94.0" />
                    </div>
                  </div>

                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">12th / Diploma Board Name</label>
                      <input type="text" name="twelfthBoard" className="form-input" value={formData.twelfthBoard} onChange={handleChange} placeholder="e.g. CBSE / RBSE" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">12th / Diploma Passing Year</label>
                      <input type="text" name="twelfthYear" className="form-input font-mono" value={formData.twelfthYear} onChange={handleChange} placeholder="2019" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">12th / Diploma Percentage (%)</label>
                      <input type="number" step="0.01" name="twelfthMarks" className="form-input font-bold" value={formData.twelfthMarks} onChange={handleChange} placeholder="81.4" />
                    </div>
                  </div>

                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">Graduation University Name</label>
                      <input type="text" name="graduationUniversity" className="form-input" value={formData.graduationUniversity} onChange={handleChange} placeholder="e.g. BTU Bikaner" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Graduation Passing Year</label>
                      <input type="text" name="graduationYear" className="form-input font-mono" value={formData.graduationYear} onChange={handleChange} placeholder="2023" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Graduation Percentage / CGPA</label>
                      <input type="text" name="graduationMarks" className="form-input font-bold" value={formData.graduationMarks} onChange={handleChange} placeholder="85.70%" />
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* SECTION 5: PLACEMENT & DRIVES */}
          {(!showStepByStep || activeTab === 'placement') && (
            <section className="editor-card-section">
              <div className="section-card-header flex-between">
                <div className="flex items-center gap-2">
                  <div className="header-icon-box bg-blue-soft text-primary">
                    <Briefcase size={16} />
                  </div>
                  <div>
                    <h3 className="section-title">5. Placement & Professional Links</h3>
                    <p className="section-subtitle">Placement status, drive participation, and portfolio links</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-collapse-toggle"
                  onClick={() => toggleSectionCollapse('placement')}
                >
                  {collapsedSections.placement ? 'Expand ' : 'Collapse '}
                  {collapsedSections.placement ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </button>
              </div>

              {!collapsedSections.placement && (
                <div className="section-fields-body">
                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">Placement Track</label>
                      <select name="placementStatus" className="form-select font-bold" value={formData.placementStatus} onChange={handleChange}>
                        <option value="opted_in">Opted In for Placement Drives</option>
                        <option value="opted_out">Opted Out</option>
                        <option value="placed">Placed & Offered</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Placement ID</label>
                      <input type="text" name="placementId" className="form-input font-mono font-bold" value={formData.placementId} onChange={handleChange} placeholder="e.g. 500036" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Opportunity Start Date</label>
                      <input type="text" name="opportunityStartDate" className="form-input" value={formData.opportunityStartDate} onChange={handleChange} placeholder="27 Oct 2024" />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Companies Selected In</label>
                    <input type="text" name="companiesSelectedIn" className="form-input font-bold text-success" value={formData.companiesSelectedIn} onChange={handleChange} placeholder="e.g. Celebal Tech, Creanovation Tech" />
                  </div>

                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">Total Drives Registered</label>
                      <input type="number" name="drivesRegistered" className="form-input font-bold" value={formData.drivesRegistered} onChange={handleChange} placeholder="110" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Total Drives Participated</label>
                      <input type="number" name="drivesParticipated" className="form-input font-bold" value={formData.drivesParticipated} onChange={handleChange} placeholder="51" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Total Job Offers Selected</label>
                      <input type="number" name="selectedCount" className="form-input font-bold text-success" value={formData.selectedCount} onChange={handleChange} placeholder="2" />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Core Technical Skills & Certifications</label>
                    <textarea
                      name="skills"
                      className="form-textarea"
                      rows="2"
                      value={formData.skills}
                      onChange={handleChange}
                      placeholder="e.g. C++, Python, Data Structures, React, Node.js, AWS Certified Cloud Practitioner"
                    />
                  </div>

                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">LeetCode Profile URL</label>
                      <input
                        type="url"
                        name="leetCodeUrl"
                        className="form-input text-xs"
                        value={formData.leetCodeUrl}
                        onChange={handleChange}
                        placeholder="https://leetcode.com/username"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">GitHub Profile URL</label>
                      <input
                        type="url"
                        name="githubUrl"
                        className="form-input text-xs"
                        value={formData.githubUrl}
                        onChange={handleChange}
                        placeholder="https://github.com/username"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">LinkedIn Profile URL</label>
                      <input
                        type="url"
                        name="linkedinUrl"
                        className="form-input text-xs"
                        value={formData.linkedinUrl}
                        onChange={handleChange}
                        placeholder="https://linkedin.com/in/username"
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

        </form>
      </div>
    </div>
  );
}