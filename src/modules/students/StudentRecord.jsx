import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Landmark, Edit, Briefcase, CheckSquare, Square, Download, Upload,
  User, Mail, Phone, Calendar, ArrowLeft, Plus, Award, FileText, CheckCircle2,
  AlertCircle, Clock, MapPin, Home, Shield, Sparkles, GraduationCap,
  MoreVertical, ChevronRight, Activity, TrendingUp, HelpCircle, Check, Info,
  Save, X, Layers, AlertTriangle, Eye, Sliders, Settings, Trash2, FileCode,
  ExternalLink, CornerDownRight, MessageSquare, PlusCircle, Send, Laptop, Users,
  Code, ShieldCheck, UserCheck, Gift, RotateCw, ClipboardList, Flag
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getDocument, updateStudent, addDocumentRecord, uploadFile, createMeeting,
  getMeetingsByStudent,
  getPlacementsByStudent,
  getActionItemsByStudent,
  getDocumentsByStudent,
  getTimelineByStudent,
  getMentorsByDepartment,
  getDepartments,
  updatePlacement,
  getCompaniesBySchool,
  getPlacementEvents,
  addPlacementEvent,
} from '../../services/hybridService';
import { getInitials, getStatusLabel, formatDate, formatDateTime } from '../../utils/helpers';
import { BLOOD_GROUPS, SEMESTERS } from '../../config/constants';
import PlacementJourneyDrawer from '../placements/PlacementJourneyDrawer';
import './StudentRecord.css';

async function fetchStudentRecord(studentId) {
  const student = await getDocument('students', studentId);
  if (!student) return null;
  // Resume files live in the Documents module (category: "Resume") and are indexed by
  // the shared Timeline — no separate resume-version collection/module, per design.
  const [meetings, placements, tasks, documents, timeline] = await Promise.all([
    getMeetingsByStudent(studentId, student.departmentId, student.mentorId),
    getPlacementsByStudent(studentId, student.departmentId, student.mentorId),
    getActionItemsByStudent(studentId, student.departmentId, student.mentorId),
    getDocumentsByStudent(studentId, student.departmentId, student.mentorId),
    getTimelineByStudent(studentId, student.departmentId, student.mentorId),
  ]);
  return { student, meetings, placements, tasks, documents, timeline };
}

export default function StudentRecord() {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { userProfile, isHOD, isHOS, canActAsMentor, isAdmin, departmentId } = useAuth();

  const [student, setStudent] = useState(null);
  const [formData, setFormData] = useState({});
  const [meetings, setMeetings] = useState([]);
  const [placements, setPlacements] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');

  // Active Tab: 'overview', 'academics', 'mentoring', 'placement', 'documents', 'timeline', 'activity', 'audit'
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'overview');
  const [activePhoto, setActivePhoto] = useState(null);

  // Section Level Inline Edit State (null, 'personal', 'family', 'academics', 'qualifications', 'placement')
  const [editingSection, setEditingSection] = useState(null);

  // Notes State
  const [notes, setNotes] = useState([]);
  const [newNoteText, setNewNoteText] = useState('');
  const [showAddNote, setShowAddNote] = useState(false);

  // Document Upload Modal State
  const [showDocModal, setShowDocModal] = useState(false);
  const [docFormData, setDocFormData] = useState({ name: '', type: 'Resume', file: null });
  const [docUploading, setDocUploading] = useState(false);

  // Placement Journey Drawer — unified drawer state
  const [selectedDriveModal, setSelectedDriveModal] = useState(null);

  // Opens the unified PlacementJourneyDrawer for any placement row
  const openDriveModal = (drive) => {
    setSelectedDriveModal(drive);
  };

  // Reloads only placements after a journey update (no full page reload)
  const reloadPlacements = async () => {
    try {
      const fresh = await getPlacementsByStudent(studentId, student?.departmentId, student?.mentorId);
      setPlacements(fresh || []);
    } catch (err) {
      console.error('Failed to reload placements:', err);
    }
  };

  useEffect(() => {
    let mounted = true;
    setLoading(true);

    if (isAdmin) {
      getDepartments().then(deps => {
        if (mounted) setDepartments(deps);
      });
    }

    fetchStudentRecord(studentId)
      .then(res => {
        if (!mounted) return;
        if (!res) {
          navigate('/students');
          return;
        }
        setStudent(res.student);
        setFormData({ ...res.student });
        setMeetings(res.meetings || []);
        setPlacements(res.placements || []);
        setTasks(res.tasks || []);
        setDocuments(res.documents || []);
        setTimeline(res.timeline || []);

        if (res.student.notesList) {
          setNotes(res.student.notesList);
        } else if (res.meetings.length > 0) {
          setNotes(res.meetings.map(m => ({
            id: m.id,
            text: m.notes || m.description || 'Mentoring session recorded.',
            author: m.mentorName || 'Prof. Piyush',
            date: formatDate(m.createdAt || m.date)
          })));
        }

        const currentDeptId = res.student.departmentId || departmentId;
        if (currentDeptId) {
          getMentorsByDepartment(currentDeptId).then(mList => {
            if (mounted) setMentors(mList);
          });
        }
      })
      .catch(err => {
        console.error('Failed to load student record:', err);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [studentId, navigate, isAdmin, departmentId]);

  const canManageMentoring = isHOD || isHOS || (canActAsMentor && student?.mentorId === userProfile?.id);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  const startSectionEdit = (secKey) => {
    setFormData({ ...student });
    setEditingSection(secKey);
  };

  const cancelSectionEdit = () => {
    setFormData({ ...student });
    setEditingSection(null);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleMentorSelect = (e) => {
    const mId = e.target.value;
    const mObj = mentors.find(m => m.id === mId);
    setFormData(prev => ({
      ...prev,
      mentorId: mId,
      mentorName: mObj ? mObj.name : ''
    }));
  };

  const handleSaveSection = async (secKey) => {
    setSaving(true);
    setSaveError('');
    setSaveSuccess('');

    try {
      const payload = {
        ...formData,
        semester: Number(formData.semester || 1),
        cgpa: formData.cgpa ? parseFloat(formData.cgpa) : 0,
        tenthMarks: formData.tenthMarks ? parseFloat(formData.tenthMarks) : 0,
        twelfthMarks: formData.twelfthMarks ? parseFloat(formData.twelfthMarks) : 0,
        attendance: formData.attendance ? parseFloat(formData.attendance) : 0,
        backlogCount: formData.backlogCount ? Number(formData.backlogCount) : 0,
        drivesRegistered: formData.drivesRegistered ? Number(formData.drivesRegistered) : 0,
        drivesParticipated: formData.drivesParticipated ? Number(formData.drivesParticipated) : 0,
        selectedCount: formData.selectedCount ? Number(formData.selectedCount) : 0,
      };

      await updateStudent(studentId, payload, userProfile);
      setStudent(payload);
      setSaveSuccess('Section updated and saved directly to Firebase');
      setEditingSection(null);
      setTimeout(() => setSaveSuccess(''), 3500);
    } catch (err) {
      console.error('Failed to save section:', err);
      setSaveError(err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleAddNoteSubmit = async (e) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    const noteObj = {
      id: Date.now().toString(),
      text: newNoteText,
      author: userProfile?.name || 'Prof. Piyush',
      date: formatDate(new Date())
    };
    const updatedNotes = [noteObj, ...notes];
    setNotes(updatedNotes);
    setNewNoteText('');
    setShowAddNote(false);

    try {
      await updateStudent(studentId, { notesList: updatedNotes }, userProfile);
    } catch (err) {
      console.warn('Failed to save note to Firestore:', err);
    }
  };

  const handleAddDocumentSubmit = async (e) => {
    e.preventDefault();
    if (!docFormData.name || !docFormData.file) return;
    setSaving(true);
    setDocUploading(true);
    try {
      const deptId = student.departmentId || departmentId;
      const uploadPath = `documents/${deptId}/${studentId}`;
      const uploaded = await uploadFile(uploadPath, docFormData.file);

      const newDoc = {
        studentId,
        departmentId: deptId,
        mentorId: student.mentorId,
        title: docFormData.name,
        name: docFormData.name,
        type: docFormData.type,
        documentType: docFormData.type,
        url: uploaded.url,
        uploadedBy: userProfile?.name || 'User',
      };
      const docId = await addDocumentRecord(newDoc);
      setDocuments(prev => [{ ...newDoc, id: docId, createdAt: new Date().toISOString() }, ...prev]);
      setShowDocModal(false);
      setDocFormData({ name: '', type: 'Resume', file: null });
      setSaveSuccess('Document added successfully');
      setTimeout(() => setSaveSuccess(''), 3000);
    } catch (err) {
      console.error('Failed to upload document:', err);
      setSaveError(err.message || 'Failed to upload document');
    } finally {
      setSaving(false);
      setDocUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner"></div>
        <span className="mt-2 text-xs text-muted">Loading Student Record...</span>
      </div>
    );
  }

  if (!student) return null;

  const pendingTasks = tasks.filter(task => task.status !== 'completed' && task.status !== 'not_done');
  const completedTasks = tasks.length - pendingTasks.length;

  const offeredPlacements = placements.filter(item => item.finalResult === 'offered' || item.status === 'selected' || item.status === 'placed');
  const placementRejected = placements.filter(item => item.finalResult === 'rejected').length;

  const offeredCompanyNames = [...new Set(offeredPlacements.map(p => p.company).filter(Boolean))];
  const displayCompaniesSelected = offeredCompanyNames.length > 0 ? offeredCompanyNames.join(', ') : (student.companiesSelectedIn || 'None');
  const displaySelectedCount = Math.max(offeredCompanyNames.length, Number(student.selectedCount || 0));
  const displayDrivesRegistered = Math.max(placements.length, Number(student.drivesRegistered || 0));

  const studentAvatar = student.photoURL || student.avatarUrl;
  const attendanceRate = Number(student.attendance || 0);

  const isLowAttendance = attendanceRate < 75;
  const hasBacklogs = Number(student.backlogCount || 0) > 0;
  const riskLevel = (isLowAttendance && hasBacklogs) ? 'High Risk' : isLowAttendance ? 'Moderate Risk' : 'Low Risk';
  const riskBadgeClass = riskLevel === 'High Risk' ? 'badge-risk-high' : riskLevel === 'Moderate Risk' ? 'badge-risk-med' : 'badge-risk-low';

  const mergedAddress = student.address || student.permanentAddress || student.correspondingAddress || 'Not recorded';

  const combinedTimeline = [
    ...(student.createdAt ? [{
      id: 'init-record',
      title: 'Student Master Profile Initialized',
      desc: `Record created for ${student.name || 'Student'} (Reg: ${student.registrationNo || 'N/A'})`,
      time: formatDate(student.createdAt),
      timestamp: new Date(student.createdAt).getTime(),
      icon: '🎓',
      color: 'bg-blue-soft text-primary'
    }] : []),
    ...(timeline || []).map(t => ({
      id: t.id || Math.random().toString(),
      title: t.title || t.action || 'System Audit Event',
      desc: t.description || t.details || 'Student record event updated',
      time: formatDateTime(t.timestamp || t.createdAt),
      timestamp: new Date(t.timestamp || t.createdAt || 0).getTime(),
      icon: '⚙️',
      color: 'bg-purple-soft text-purple-600'
    })),
    ...(meetings || []).map(m => ({
      id: m.id || Math.random().toString(),
      title: 'SPR Interaction Logged',
      desc: m.notes || m.description || 'Discussed academic progress & mentoring',
      time: formatDateTime(m.createdAt || m.date),
      timestamp: new Date(m.createdAt || m.date || 0).getTime(),
      icon: <MessageSquare size={16} />,
      color: 'bg-blue-soft text-primary'
    })),
    ...(documents || []).map(d => ({
      id: d.id || d.name || Math.random().toString(),
      title: 'Document Uploaded',
      desc: `Uploaded ${d.name} (${d.type || 'Document'})`,
      time: formatDate(d.createdAt),
      timestamp: new Date(d.createdAt || 0).getTime(),
      icon: <FileText size={16} />,
      color: 'bg-rose-soft text-rose-600'
    })),
    ...(placements || []).map(p => ({
      id: p.id || Math.random().toString(),
      title: 'Placement Drive Activity',
      desc: `Drive for ${p.company || 'Campus Drive'} (${p.role || 'Role'})`,
      time: formatDate(p.createdAt || p.driveDate),
      timestamp: new Date(p.createdAt || p.driveDate || 0).getTime(),
      icon: <Briefcase size={16} />,
      color: 'bg-orange-soft text-orange-600'
    })),
    ...(notes || []).map(n => ({
      id: n.id || Math.random().toString(),
      title: 'Mentor Note Added',
      desc: n.text,
      time: n.date,
      timestamp: new Date(n.date || 0).getTime(),
      icon: <FileText size={16} />,
      color: 'bg-emerald-soft text-emerald-600'
    }))
  ].sort((a, b) => b.timestamp - a.timestamp);

  return (
    <div className="student-master-container">
      {/* Lightbox Photo Preview */}
      {activePhoto && (
        <div className="photo-lightbox" onClick={() => setActivePhoto(null)}>
          <img src={activePhoto} alt="Preview" />
        </div>
      )}

      {/* TOP BAR ACTION CONTROLS */}
      <div className="top-action-bar flex-between items-center mb-2">
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/students')}>
          <ArrowLeft size={16} /> Back to Students List
        </button>

        <div className="flex items-center gap-2">
          {canManageMentoring && (
            <button type="button" className="btn btn-lpu font-bold" onClick={() => navigate(`/interactions/new/${student.id}`)}>
              <Plus size={16} /> Log Interaction
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-icon" title="More Options">
            <MoreVertical size={16} />
          </button>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-3 mb-2 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg font-bold flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-600" /> {saveSuccess}
        </div>
      )}
      {saveError && (
        <div className="p-3 mb-2 text-xs bg-red-50 text-red-800 border border-red-200 rounded-lg font-bold">
          {saveError}
        </div>
      )}

      {/* TOP HEADER HERO MOCKUP CARD */}
      <header className="student-hero-mockup-card">
        <div className="student-hero-split-grid">
          
          {/* Left Square Student Photo Block */}
          <div className="student-square-photo-box">
            {studentAvatar ? (
              <img src={studentAvatar} alt={student.name} className="hero-full-photo-square" />
            ) : (
              <div className="hero-initials-square">
                <span>{getInitials(student.name)}</span>
              </div>
            )}
            <button type="button" className="photo-camera-overlay-badge" title="Student Photo">
              📸
            </button>
          </div>

          {/* Middle Student Information */}
          <div className="student-info-block">
            <div className="student-name-row">
              <h1 className="student-hero-name-text">{student.name}</h1>
              <span className="verified-check-icon" title="Verified Active Student">
                <Check size={12} strokeWidth={3.5} />
              </span>
            </div>

            <div className="hero-tag-pills-row">
              <span className="reg-no-badge">Reg No: {student.registrationNo || 'N/A'}</span>
            </div>

            <div className="program-semester-line">
              <strong>{student.degreeName || student.program || 'N/A'}</strong> • {student.semester ? `Semester ${student.semester}` : 'N/A'} (Batch {student.batch || 'N/A'}) • Section {student.section || 'N/A'}
            </div>

            <div className="student-contact-stack">
              <div className="contact-line">
                <Mail size={14} className="contact-icon text-muted" />
                <span>{student.email || 'N/A'}</span>
              </div>
              <div className="contact-line">
                <Phone size={14} className="contact-icon text-muted" />
                <span className="font-mono">{student.phone || 'N/A'}</span>
              </div>
            </div>

            <div className="hero-meta-pills-row">
              <span className="meta-pill">Mentor: <strong>{student.mentorName || 'Unassigned'}</strong></span>
              <span className="meta-pill">Batch: <strong>{student.batch || 'N/A'}</strong></span>
              <span className="meta-pill">Program: <strong>{student.program || 'N/A'}</strong></span>
            </div>
          </div>

          {/* Right 8 Metric KPI Quad Grid */}
          <div className="student-kpi-octa-grid">
            <div className="hero-kpi-box">
              <div className="kpi-numeric-val text-main">{student.cgpa !== undefined && student.cgpa !== null ? student.cgpa : '0.00'}</div>
              <div className="kpi-box-label">CGPA (0-10)</div>
              <div className="kpi-box-subtext text-muted">Equivalent: {student.cgpa ? `${(Number(student.cgpa) * 10).toFixed(1)}%` : '0.0%'}</div>
            </div>

            <div className="hero-kpi-box">
              <div className={`kpi-numeric-val ${isLowAttendance ? 'text-orange-600' : 'text-success'}`}>{attendanceRate}%</div>
              <div className="kpi-box-label">Attendance</div>
              <div className={`kpi-box-subtext ${isLowAttendance ? 'text-orange-600 font-bold' : 'text-success'}`}>{isLowAttendance ? 'Warning: Low' : 'Regular'}</div>
            </div>

            <div className="hero-kpi-box">
              <div className="kpi-numeric-val text-main">{meetings.length}</div>
              <div className="kpi-box-label">SPR Sessions</div>
              <div className="kpi-box-subtext text-muted">Recorded</div>
            </div>

            <div className="hero-kpi-box">
              <div className="kpi-numeric-val text-main">{displayDrivesRegistered}</div>
              <div className="kpi-box-label">Drives Joined</div>
              <div className="kpi-box-subtext text-muted">So Far</div>
            </div>

            <div className="hero-kpi-box">
              <div className="kpi-box-label">Resume Status</div>
              <div className="kpi-numeric-val text-success text-xs font-bold mt-1">Approved ✓</div>
            </div>

            <div className="hero-kpi-box">
              <div className="kpi-box-label">Placement Status</div>
              <div className="kpi-numeric-val text-primary text-xs font-bold mt-1">Searching 🔘</div>
            </div>

            <div className="hero-kpi-box">
              <div className="kpi-box-label">Risk Level</div>
              <span className={`badge-risk mt-1 inline-block ${riskBadgeClass}`}>{riskLevel}</span>
            </div>

            <div className="hero-kpi-box">
              <div className="kpi-box-label">Profile Completion</div>
              <div className="kpi-numeric-val text-primary text-xs font-bold mt-1">84% ⭕</div>
            </div>
          </div>

        </div>
      </header>

      {/* HORIZONTAL TAB NAVIGATION BAR */}
      <nav className="mockup-tab-navbar">
        {[
          { id: 'overview', label: 'Overview', icon: User },
          { id: 'academics', label: 'Academics', icon: GraduationCap },
          { id: 'mentoring', label: `Mentoring (${meetings.length})`, icon: ChatIcon },
          { id: 'placement', label: `Placement (${placements.length})`, icon: Briefcase },
          { id: 'documents', label: `Documents (${documents.length})`, icon: FolderIcon },
          { id: 'timeline', label: 'Timeline', icon: Clock },
          { id: 'activity', label: 'Activity', icon: Activity },
          { id: 'audit', label: 'Audit Log', icon: FileText },
        ].map(t => {
          const IconComp = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`mockup-tab-item ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => handleTabChange(t.id)}
            >
              <span className="tab-item-icon"><IconComp size={14} /></span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* MAIN MOCKUP DOSSIER WORKSPACE */}
      <main className="tab-content">
        
        {/* TAB 1: OVERVIEW SNAPSHOT */}
        {activeTab === 'overview' && (
          <div className="mockup-snapshot-grid">
            
            {/* LEFT COLUMN: 5 NUMBERED DOSSIER CARDS */}
            <div className="mockup-main-column">

              {/* CARD 1: PERSONAL INFORMATION */}
              <section className="mockup-dossier-card">
                <div className="card-section-header flex-between">
                  <div className="flex items-center gap-2">
                    <div className="header-icon-box bg-blue-soft text-primary">
                      <User size={16} />
                    </div>
                    <div className="header-titles">
                      <h3 className="section-title">1. Personal Information</h3>
                    </div>
                  </div>
                  {canManageMentoring && (
                    editingSection === 'personal' ? (
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-lpu btn-sm font-bold" onClick={() => handleSaveSection('personal')} disabled={saving}>
                          <Save size={14} /> {saving ? 'Saving...' : 'Save'}
                        </button>
                        <button type="button" className="btn btn-cancel btn-sm" onClick={cancelSectionEdit}>
                          <X size={14} /> Cancel
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-sm font-semibold" onClick={() => startSectionEdit('personal')}>
                        <Edit size={14} /> Edit Personal Info
                      </button>
                    )
                  )}
                </div>

                {editingSection === 'personal' ? (
                  <div className="section-inline-form p-2">
                    <div className="mockup-fields-grid-4 mb-3">
                      <div className="form-group">
                        <label className="form-label">Full Legal Name *</label>
                        <input type="text" name="name" className="form-input font-bold" value={formData.name || ''} onChange={handleInputChange} required />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Gender</label>
                        <select name="gender" className="form-select font-bold" value={formData.gender || 'Male'} onChange={handleInputChange}>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Date of Birth</label>
                        <input type="date" name="dob" className="form-input" value={formData.dob || ''} onChange={handleInputChange} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Category</label>
                        <input type="text" name="categoryCode" className="form-input font-mono" value={formData.categoryCode || ''} onChange={handleInputChange} placeholder="e.g. OBC / GEN" />
                      </div>
                    </div>

                    <div className="mockup-fields-grid-4 mb-3">
                      <div className="form-group">
                        <label className="form-label">Blood Group</label>
                        <select name="bloodGroup" className="form-select font-bold" value={formData.bloodGroup || 'O+'} onChange={handleInputChange}>
                          {BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Residency Status *</label>
                        <select name="residencyType" className="form-select font-bold" value={formData.residencyType || 'Hosteller'} onChange={handleInputChange}>
                          <option value="Hosteller">Hosteller (Campus Hostel)</option>
                          <option value="Day Scholar">Day Scholar (Local / P.G. / Outside)</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Registration Number (ID)</label>
                        <input type="text" name="registrationNo" className="form-input font-mono font-bold" value={formData.registrationNo || ''} onChange={handleInputChange} disabled />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Primary Email *</label>
                        <input type="email" name="email" className="form-input font-medium" value={formData.email || ''} onChange={handleInputChange} required />
                      </div>
                    </div>

                    <div className="mockup-fields-grid-4">
                      <div className="form-group col-span-1">
                        <label className="form-label">Contact Phone Number *</label>
                        <input type="tel" name="phone" className="form-input font-mono font-bold" value={formData.phone || ''} onChange={handleInputChange} required />
                      </div>
                      <div className="form-group col-span-1">
                        <label className="form-label">Permanent Home Address</label>
                        <textarea name="permanentAddress" className="form-textarea" rows="2" value={formData.permanentAddress || formData.address || ''} onChange={handleInputChange} placeholder="Native home town address, city, state, pincode" />
                      </div>
                      <div className="form-group col-span-2">
                        <label className="form-label">
                          {formData.residencyType === 'Day Scholar' ? 'Current Local Address (P.G. / Flat / Outside)' : 'Hostel Address (Hostel Block & Room No)'}
                        </label>
                        <textarea name="correspondingAddress" className="form-textarea" rows="2" value={formData.correspondingAddress || ''} onChange={handleInputChange} placeholder={formData.residencyType === 'Day Scholar' ? 'P.G. name, Flat No, Law Gate, Phagwara' : 'Boys/Girls Hostel Block, Room No, LPU Campus'} />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mockup-fields-grid-4">
                    <div className="field-cell"><span className="field-label">Full Legal Name</span><strong className="field-value font-bold text-main">{student.name || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Gender</span><strong className="field-value font-medium">{student.gender || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Date of Birth</span><strong className="field-value font-medium">{student.dob ? formatDate(student.dob) : 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Category</span><strong className="field-value font-medium">{student.categoryCode || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Blood Group</span><strong className="field-value font-medium">{student.bloodGroup || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Residency Status</span><strong className="field-value font-bold text-primary">{student.residencyType || 'Hosteller'}</strong></div>
                    <div className="field-cell"><span className="field-label">Registration Number</span><strong className="field-value font-mono font-bold text-primary">{student.registrationNo || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Student Primary Email</span><strong className="field-value font-medium text-main">{student.email || 'N/A'}</strong></div>
                    <div className="field-cell col-span-1"><span className="field-label">Student Contact Number</span><strong className="field-value font-mono font-bold text-primary">{student.phone || 'N/A'}</strong></div>
                    <div className="field-cell col-span-1"><span className="field-label">Permanent Home Address</span><strong className="field-value font-medium text-muted">{student.permanentAddress || student.address || 'N/A'}</strong></div>
                    <div className="field-cell col-span-2">
                      <span className="field-label">
                        {student.residencyType === 'Day Scholar' ? 'Current Local Address (P.G. / Flat / Outside)' : 'Hostel Address (Hostel Block & Room No)'}
                      </span>
                      <strong className="field-value font-medium text-main">
                        {student.correspondingAddress || 'N/A'}
                      </strong>
                    </div>
                  </div>
                )}
              </section>

              {/* CARD 2: FAMILY & EMERGENCY CONTACTS */}
              <section className="mockup-dossier-card">
                <div className="card-section-header flex-between">
                  <div className="flex items-center gap-2">
                    <div className="header-icon-box bg-blue-soft text-primary">
                      <Shield size={16} />
                    </div>
                    <div className="header-titles">
                      <h3 className="section-title">2. Family & Emergency Contacts</h3>
                    </div>
                  </div>
                  {canManageMentoring && (
                    editingSection === 'family' ? (
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-lpu btn-sm font-bold" onClick={() => handleSaveSection('family')} disabled={saving}>
                          <Save size={14} /> {saving ? 'Saving...' : 'Save'}
                        </button>
                        <button type="button" className="btn btn-cancel btn-sm" onClick={cancelSectionEdit}>
                          <X size={14} /> Cancel
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-sm font-semibold" onClick={() => startSectionEdit('family')}>
                        <Edit size={14} /> Edit Family Info
                      </button>
                    )
                  )}
                </div>

                {editingSection === 'family' ? (
                  <div className="section-inline-form p-2">
                    <div className="mockup-fields-grid-4 mb-3">
                      <div className="form-group">
                        <label className="form-label">Father's Full Name</label>
                        <input type="text" name="fatherName" className="form-input font-bold" value={formData.fatherName || ''} onChange={handleInputChange} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Father's Contact Number</label>
                        <input type="tel" name="fatherPhone" className="form-input font-mono" value={formData.fatherPhone || ''} onChange={handleInputChange} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Mother's Full Name</label>
                        <input type="text" name="motherName" className="form-input font-bold" value={formData.motherName || ''} onChange={handleInputChange} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Emergency Contact Number *</label>
                        <input type="tel" name="motherPhone" className="form-input font-mono font-bold" value={formData.motherPhone || ''} onChange={handleInputChange} />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mockup-fields-grid-4">
                    <div className="field-cell"><span className="field-label">Father's Full Name</span><strong className="field-value font-bold text-main">{student.fatherName || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Father's Contact Number</span><strong className="field-value font-mono font-bold text-primary">{student.fatherPhone || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Mother's Full Name</span><strong className="field-value font-bold text-main">{student.motherName || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Emergency Contact Number</span><strong className="field-value font-mono font-bold text-danger">{student.motherPhone || student.emergencyContact || 'N/A'}</strong></div>
                  </div>
                )}
              </section>

              {/* CARD 3: ACADEMIC PROGRAM & STANDING */}
              <section className="mockup-dossier-card">
                <div className="card-section-header flex-between">
                  <div className="flex items-center gap-2">
                    <div className="header-icon-box bg-rose-soft text-rose-600">
                      <GraduationCap size={16} />
                    </div>
                    <div className="header-titles">
                      <h3 className="section-title">3. Academic Program & Standing</h3>
                    </div>
                  </div>
                  {canManageMentoring && (
                    editingSection === 'academics' ? (
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-lpu btn-sm font-bold" onClick={() => handleSaveSection('academics')} disabled={saving}>
                          <Save size={14} /> {saving ? 'Saving...' : 'Save'}
                        </button>
                        <button type="button" className="btn btn-cancel btn-sm" onClick={cancelSectionEdit}>
                          <X size={14} /> Cancel
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-sm font-semibold" onClick={() => startSectionEdit('academics')}>
                        <Edit size={14} /> Edit Academic Info
                      </button>
                    )
                  )}
                </div>

                {editingSection === 'academics' ? (
                  <div className="section-inline-form p-2">
                    <div className="mockup-fields-grid-4 mb-3">
                      <div className="form-group">
                        <label className="form-label">Degree Program / LPU Code</label>
                        <input type="text" name="program" className="form-input font-bold" value={formData.program || ''} onChange={handleInputChange} placeholder="e.g. B.Tech CSE / P132" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Specialization / Branch</label>
                        <input type="text" name="degreeName" className="form-input font-bold" value={formData.degreeName || ''} onChange={handleInputChange} placeholder="e.g. AI & ML / Data Science" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Batch</label>
                        <input type="text" name="batch" className="form-input font-bold" value={formData.batch || ''} onChange={handleInputChange} placeholder="e.g. 2023-2027" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Section / LPU Code</label>
                        <input type="text" name="section" className="form-input font-bold" value={formData.section || ''} onChange={handleInputChange} placeholder="e.g. Section B / K21AB" />
                      </div>
                    </div>

                    <div className="mockup-fields-grid-4 mb-3">
                      <div className="form-group">
                        <label className="form-label">Current Semester</label>
                        <select name="semester" className="form-select font-bold" value={formData.semester || 1} onChange={handleInputChange}>
                          {SEMESTERS.map(s => <option key={s} value={s}>Semester {s}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Study Mode</label>
                        <select name="studyMode" className="form-select font-bold" value={formData.studyMode || 'Full Time'} onChange={handleInputChange}>
                          <option value="Full Time">Full Time</option>
                          <option value="PC : Program Completed">PC : Program Completed</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Program Duration</label>
                        <input type="text" name="programDuration" className="form-input" value={formData.programDuration || ''} onChange={handleInputChange} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Cumulative CGPA (0-10)</label>
                        <input type="number" step="0.01" min="0" max="10" name="cgpa" className="form-input font-bold" value={formData.cgpa || ''} onChange={handleInputChange} />
                      </div>
                    </div>

                    <div className="mockup-fields-grid-3">
                      <div className="form-group">
                        <label className="form-label">Attendance Rate (%)</label>
                        <input type="number" step="0.1" min="0" max="100" name="attendance" className="form-input font-bold" value={formData.attendance || ''} onChange={handleInputChange} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Active Backlogs</label>
                        <input type="number" name="backlogCount" className="form-input font-bold text-danger" value={formData.backlogCount || 0} onChange={handleInputChange} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Assigned Faculty Mentor</label>
                        <select name="mentorId" className="form-select font-bold" value={formData.mentorId || ''} onChange={handleMentorSelect} disabled={!isHOD}>
                          <option value="">Unassigned</option>
                          {mentors.map(m => <option key={m.id} value={m.id}>{m.name} ({m.email})</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mockup-fields-grid-4">
                    <div className="field-cell"><span className="field-label">Degree Program</span><strong className="field-value font-bold text-main">{student.program || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Specialization / Branch</span><strong className="field-value font-bold text-main">{student.degreeName || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Batch</span><strong className="field-value font-bold text-main">{student.batch || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Section</span><strong className="field-value font-bold text-main">{student.section || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Current Semester</span><strong className="field-value font-bold text-main">{student.semester ? `Semester ${student.semester}` : 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Study Mode</span><strong className="field-value font-bold text-main">{student.studyMode || 'Full Time'}</strong></div>
                    <div className="field-cell"><span className="field-label">Program Duration</span><strong className="field-value font-medium text-muted">{student.programDuration || 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Cumulative CGPA (0-10)</span><strong className="field-value font-bold text-main">{student.cgpa !== undefined && student.cgpa !== null && student.cgpa !== '' ? student.cgpa : 'N/A'}</strong></div>
                    <div className="field-cell"><span className="field-label">Attendance Rate (%)</span><strong className={`field-value font-bold ${isLowAttendance ? 'text-orange-600' : 'text-success'}`}>{student.attendance !== undefined && student.attendance !== null && student.attendance !== '' ? `${attendanceRate}%` : 'N/A'} {isLowAttendance ? '(Warning: Low)' : ''}</strong></div>
                    <div className="field-cell"><span className="field-label">Active Backlogs</span><strong className="field-value font-bold text-main">{student.backlogCount !== undefined && student.backlogCount !== null ? `${student.backlogCount} ${hasBacklogs ? '(Reappears)' : '(Good)'}` : '0 (Good)'}</strong></div>
                    <div className="field-cell col-span-2"><span className="field-label">Assigned Faculty Mentor</span><strong className="field-value font-bold text-primary">{student.mentorName || 'N/A'}</strong></div>
                  </div>
                )}
              </section>

              {/* CARD 4: PRIOR ACADEMIC QUALIFICATION MATRIX */}
              <section className="mockup-dossier-card">
                <div className="card-section-header flex-between">
                  <div className="flex items-center gap-2">
                    <div className="header-icon-box bg-purple-soft text-purple-600">
                      <FileText size={16} />
                    </div>
                    <div className="header-titles">
                      <h3 className="section-title">4. Prior Academic Qualification Matrix</h3>
                    </div>
                  </div>
                  {canManageMentoring && (
                    editingSection === 'qualifications' ? (
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-lpu btn-sm font-bold" onClick={() => handleSaveSection('qualifications')} disabled={saving}>
                          <Save size={14} /> {saving ? 'Saving...' : 'Save'}
                        </button>
                        <button type="button" className="btn btn-cancel btn-sm" onClick={cancelSectionEdit}>
                          <X size={14} /> Cancel
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-sm font-semibold" onClick={() => startSectionEdit('qualifications')}>
                        <Edit size={14} /> Edit Qualifications
                      </button>
                    )
                  )}
                </div>

                {editingSection === 'qualifications' ? (
                  <div className="section-inline-form p-2">
                    <div className="mockup-fields-grid-3 mb-3">
                      <div className="form-group"><label className="form-label">10th Board Name</label><input type="text" name="tenthBoard" className="form-input" value={formData.tenthBoard || ''} onChange={handleInputChange} /></div>
                      <div className="form-group"><label className="form-label">10th Passing Year</label><input type="text" name="tenthYear" className="form-input font-mono" value={formData.tenthYear || ''} onChange={handleInputChange} /></div>
                      <div className="form-group"><label className="form-label">10th Percentage (%)</label><input type="number" step="0.01" name="tenthMarks" className="form-input font-bold" value={formData.tenthMarks || ''} onChange={handleInputChange} /></div>
                    </div>
                    <div className="mockup-fields-grid-3 mb-3">
                      <div className="form-group"><label className="form-label">12th Board Name</label><input type="text" name="twelfthBoard" className="form-input" value={formData.twelfthBoard || ''} onChange={handleInputChange} /></div>
                      <div className="form-group"><label className="form-label">12th Passing Year</label><input type="text" name="twelfthYear" className="form-input font-mono" value={formData.twelfthYear || ''} onChange={handleInputChange} /></div>
                      <div className="form-group"><label className="form-label">12th Percentage (%)</label><input type="number" step="0.01" name="twelfthMarks" className="form-input font-bold" value={formData.twelfthMarks || ''} onChange={handleInputChange} /></div>
                    </div>
                    <div className="mockup-fields-grid-3">
                      <div className="form-group"><label className="form-label">Graduation University</label><input type="text" name="graduationUniversity" className="form-input" value={formData.graduationUniversity || ''} onChange={handleInputChange} /></div>
                      <div className="form-group"><label className="form-label">Graduation Passing Year</label><input type="text" name="graduationYear" className="form-input font-mono" value={formData.graduationYear || ''} onChange={handleInputChange} /></div>
                      <div className="form-group"><label className="form-label">Graduation CGPA / Percentage</label><input type="text" name="graduationMarks" className="form-input font-bold" value={formData.graduationMarks || ''} onChange={handleInputChange} /></div>
                    </div>
                  </div>
                ) : (
                  <div className="mockup-table-wrapper">
                    <table className="mockup-clean-table">
                      <thead>
                        <tr>
                          <th>Qualification</th>
                          <th>Board / University</th>
                          <th>Passing Year</th>
                          <th>Percentage / CGPA</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td><strong>10th Standard</strong></td>
                          <td>{student.tenthBoard || 'N/A'}</td>
                          <td>{student.tenthYear || 'N/A'}</td>
                          <td><strong>{student.tenthMarks ? `${student.tenthMarks}%` : 'N/A'}</strong></td>
                        </tr>
                        <tr>
                          <td><strong>12th / Diploma</strong></td>
                          <td>{student.twelfthBoard || 'N/A'}</td>
                          <td>{student.twelfthYear || 'N/A'}</td>
                          <td><strong>{student.twelfthMarks ? `${student.twelfthMarks}%` : 'N/A'}</strong></td>
                        </tr>
                        <tr>
                          <td><strong>Graduation (If any)</strong></td>
                          <td>{student.graduationUniversity || 'N/A'}</td>
                          <td>{student.graduationYear || 'N/A'}</td>
                          <td><strong>{student.graduationMarks || 'N/A'}</strong></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* CARD 5: PLACEMENT & PEP DRIVE INFORMATION */}
              <section className="mockup-dossier-card">
                <div className="card-section-header flex-between">
                  <div className="flex items-center gap-2">
                    <div className="header-icon-box bg-orange-soft text-orange-600">
                      <Briefcase size={16} />
                    </div>
                    <div className="header-titles">
                      <h3 className="section-title">5. Placement & PEP Drive Information</h3>
                    </div>
                  </div>
                  {canManageMentoring && (
                    editingSection === 'placement' ? (
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-lpu btn-sm font-bold" onClick={() => handleSaveSection('placement')} disabled={saving}>
                          <Save size={14} /> {saving ? 'Saving...' : 'Save'}
                        </button>
                        <button type="button" className="btn btn-cancel btn-sm" onClick={cancelSectionEdit}>
                          <X size={14} /> Cancel
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-sm font-semibold" onClick={() => startSectionEdit('placement')}>
                        <Edit size={14} /> Edit Placement Info
                      </button>
                    )
                  )}
                </div>

                {editingSection === 'placement' ? (
                  <div className="section-inline-form p-2">
                    <div className="mockup-fields-grid-3 mb-3">
                      <div className="form-group">
                        <label className="form-label">Placement Track</label>
                        <select name="placementStatus" className="form-select font-bold" value={formData.placementStatus || 'opted_in'} onChange={handleInputChange}>
                          <option value="opted_in">Opted In for Placement Drives</option>
                          <option value="opted_out">Opted Out</option>
                          <option value="placed">Placed & Offered</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Placement ID</label>
                        <input type="text" name="placementId" className="form-input font-mono font-bold" value={formData.placementId || ''} onChange={handleInputChange} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Opportunity Start Date</label>
                        <input type="text" name="opportunityStartDate" className="form-input" value={formData.opportunityStartDate || ''} onChange={handleInputChange} />
                      </div>
                    </div>

                    <div className="mockup-fields-grid-3 mb-3">
                      <div className="form-group"><label className="form-label">Total Drives Registered</label><input type="number" name="drivesRegistered" className="form-input font-bold" value={formData.drivesRegistered || 0} onChange={handleInputChange} /></div>
                      <div className="form-group"><label className="form-label">Total Drives Participated</label><input type="number" name="drivesParticipated" className="form-input font-bold" value={formData.drivesParticipated || 0} onChange={handleInputChange} /></div>
                      <div className="form-group"><label className="form-label">Total Job Offers Selected</label><input type="number" name="selectedCount" className="form-input font-bold text-success" value={formData.selectedCount || 0} onChange={handleInputChange} /></div>
                    </div>

                    <div className="form-group mb-3">
                      <label className="form-label">Companies Selected In</label>
                      <input type="text" name="companiesSelectedIn" className="form-input font-bold text-success" value={formData.companiesSelectedIn || ''} onChange={handleInputChange} />
                    </div>

                    <div className="form-group mb-3">
                      <label className="form-label">Core Technical Skills & Certifications</label>
                      <textarea name="skills" className="form-textarea" rows="2" value={formData.skills || ''} onChange={handleInputChange} />
                    </div>

                    <div className="mockup-fields-grid-2">
                      <div className="form-group"><label className="form-label">LinkedIn Profile URL</label><input type="url" name="linkedinUrl" className="form-input text-xs" value={formData.linkedinUrl || ''} onChange={handleInputChange} /></div>
                      <div className="form-group"><label className="form-label">GitHub Profile URL</label><input type="url" name="githubUrl" className="form-input text-xs" value={formData.githubUrl || ''} onChange={handleInputChange} /></div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mockup-fields-grid-3 mb-3">
                      <div className="field-cell"><span className="field-label">Placement Track</span><strong className="field-value font-bold text-main">{student.placementStatus || 'N/A'}</strong></div>
                      <div className="field-cell"><span className="field-label">Placement ID</span><strong className="field-value font-mono font-bold text-main">{student.placementId || 'N/A'}</strong></div>
                      <div className="field-cell"><span className="field-label">Opportunity Start Date</span><strong className="field-value font-medium text-muted">{student.opportunityStartDate || 'N/A'}</strong></div>
                      <div className="field-cell"><span className="field-label">Total Drives Registered</span><strong className="field-value font-bold text-main">{displayDrivesRegistered}</strong></div>
                      <div className="field-cell"><span className="field-label">Total Drives Participated</span><strong className="field-value font-bold text-main">{student.drivesParticipated || 0}</strong></div>
                      <div className="field-cell"><span className="field-label">Total Job Offers Selected</span><strong className="field-value font-bold text-success">{displaySelectedCount}</strong></div>
                    </div>

                    <div className="mockup-fields-grid-3 border-t pt-3">
                      <div className="field-cell"><span className="field-label">Companies Selected In</span><strong className="field-value font-bold text-success">{displayCompaniesSelected || 'N/A'}</strong></div>
                      <div className="field-cell"><span className="field-label">Core Technical Skills</span><strong className="field-value font-medium text-main">{student.skills || 'N/A'}</strong></div>
                      <div className="field-cell">
                        <span className="field-label">Professional Profiles & Portfolios</span>
                        <div className="flex items-center gap-2 mt-1">
                          {student.linkedinUrl ? (
                            <a href={student.linkedinUrl} target="_blank" rel="noreferrer" className="text-xs text-primary font-bold hover:underline flex items-center gap-1">
                              LinkedIn ↗
                            </a>
                          ) : (
                            <span className="text-xs text-muted">LinkedIn: N/A</span>
                          )}
                          <span className="text-muted">•</span>
                          {student.githubUrl ? (
                            <a href={student.githubUrl} target="_blank" rel="noreferrer" className="text-xs text-primary font-bold hover:underline flex items-center gap-1">
                              GitHub ↗
                            </a>
                          ) : (
                            <span className="text-xs text-muted">GitHub: N/A</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {placements.length > 0 && (
                      <div className="mt-3 pt-3 border-t flex flex-wrap gap-2 items-center">
                        <span className="text-3xs font-extrabold text-muted uppercase">View Round Remarks for Drives:</span>
                        {placements.map(p => (
                          <button key={p.id} type="button" className="btn btn-draft btn-xs font-bold" onClick={() => openDriveModal(p)}>
                            <Briefcase size={12} /> {p.company || 'Drive'} ({p.finalResult || 'In Process'}) <ChevronRight size={12} />
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>

            </div>

            {/* RIGHT COLUMN: 4 EXACT MOCKUP SIDEBAR CARDS */}
            <aside className="mockup-sidebar-column">

              {/* CARD 1: STUDENT TIMELINE */}
              <div className="sidebar-mockup-card">
                <div className="sidebar-card-title flex items-center justify-between">
                  <span>Student Timeline ({combinedTimeline.length})</span>
                </div>

                <div className="mockup-timeline-feed">
                  {combinedTimeline.length === 0 ? (
                    <div className="text-3xs text-muted py-3 text-center">No historical events recorded yet.</div>
                  ) : (
                    combinedTimeline.slice(0, 5).map(item => (
                      <div key={item.id} className="timeline-item">
                        <div className={`timeline-node ${item.color}`}>{item.icon}</div>
                        <div className="timeline-body">
                          <div className="timeline-event-title font-bold text-main">{item.title}</div>
                          <div className="timeline-event-desc text-muted">{item.desc}</div>
                          <div className="timeline-event-time">{item.time}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <button type="button" className="btn btn-ghost btn-sm mt-3 w-full justify-center" onClick={() => handleTabChange('timeline')}>
                  View Full Timeline ({combinedTimeline.length}) →
                </button>
              </div>

              {/* CARD 2: QUICK ACTIONS */}
              <div className="sidebar-mockup-card">
                <div className="sidebar-card-title flex items-center gap-1.5">
                  <span>Quick Actions</span>
                </div>
                <div className="quick-actions-list">
                  <button type="button" className="quick-action-item" onClick={() => navigate(`/interactions/new/${student.id}`)}>
                    <span className="flex items-center gap-2"><MessageSquare size={14} className="text-primary" /> Log New Interaction</span>
                    <ChevronRight size={14} className="text-muted" />
                  </button>
                  <button type="button" className="quick-action-item" onClick={() => { handleTabChange('documents'); setShowDocModal(true); }}>
                    <span className="flex items-center gap-2"><Upload size={14} className="text-primary" /> Upload Document</span>
                    <ChevronRight size={14} className="text-muted" />
                  </button>
                  <button type="button" className="quick-action-item" onClick={() => handleTabChange('documents')}>
                    <span className="flex items-center gap-2"><Edit size={14} className="text-primary" /> Update Resume</span>
                    <ChevronRight size={14} className="text-muted" />
                  </button>
                  <button type="button" className="quick-action-item" onClick={() => handleTabChange('mentoring')}>
                    <span className="flex items-center gap-2"><Plus size={14} className="text-primary" /> Add Action Item</span>
                    <ChevronRight size={14} className="text-muted" />
                  </button>
                  <button type="button" className="quick-action-item" onClick={() => handleTabChange('placement')}>
                    <span className="flex items-center gap-2"><Briefcase size={14} className="text-primary" /> Register for Drive</span>
                    <ChevronRight size={14} className="text-muted" />
                  </button>
                  <button type="button" className="quick-action-item" onClick={() => handleTabChange('audit')}>
                    <span className="flex items-center gap-2"><FileText size={14} className="text-primary" /> View Audit Log</span>
                    <ChevronRight size={14} className="text-muted" />
                  </button>
                </div>
              </div>

              {/* CARD 3: NOTES */}
              <div className="sidebar-mockup-card">
                <div className="sidebar-card-title flex-between items-center">
                  <span>Notes</span>
                  <button type="button" className="text-xs text-primary font-bold hover:underline" onClick={() => setShowAddNote(prev => !prev)}>
                    + Add Note
                  </button>
                </div>

                {showAddNote && (
                  <form onSubmit={handleAddNoteSubmit} className="mt-2 mb-3">
                    <textarea
                      className="form-textarea w-full text-xs p-2"
                      rows="2"
                      placeholder="Enter mentor note..."
                      value={newNoteText}
                      onChange={e => setNewNoteText(e.target.value)}
                      autoFocus
                    />
                    <div className="flex justify-end gap-2 mt-1">
                      <button type="button" className="btn btn-cancel btn-xs" onClick={() => setShowAddNote(false)}>Cancel</button>
                      <button type="submit" className="btn btn-lpu btn-xs font-bold">Save Note</button>
                    </div>
                  </form>
                )}

                <div className="notes-feed-list mt-2">
                  {notes.length === 0 ? (
                    <div className="text-3xs text-muted py-2 text-center">No notes added yet.</div>
                  ) : (
                    notes.map(n => (
                      <div key={n.id} className="note-card-box mb-2">
                        <p className="note-text-body">{n.text}</p>
                        <div className="note-meta-line flex-between items-center mt-1">
                          <span className="text-3xs text-muted">{n.author} • {n.date}</span>
                          <button type="button" className="text-muted hover:text-danger" onClick={() => setNotes(prev => prev.filter(x => x.id !== n.id))}><Trash2 size={10} /></button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* CARD 4: RECENT DOCUMENTS */}
              <div className="sidebar-mockup-card">
                <div className="sidebar-card-title flex-between items-center">
                  <span>Recent Documents</span>
                  <button type="button" className="text-xs text-primary font-bold hover:underline" onClick={() => handleTabChange('documents')}>
                    View All
                  </button>
                </div>

                <div className="recent-docs-list mt-2">
                  {documents.length === 0 ? (
                    <div className="text-3xs text-muted py-2 text-center">No documents uploaded yet.</div>
                  ) : (
                    documents.slice(0, 4).map(doc => (
                      <div key={doc.id || doc.name} className="recent-doc-row flex-between items-center mb-2">
                        <div className="flex items-center gap-2">
                          <FileCode size={16} className="text-rose-500 flex-shrink-0" />
                          <div>
                            <strong className="text-xs font-bold text-main block truncate max-w-[140px]">{doc.name || 'Document'}</strong>
                            <span className="text-3xs text-muted block">{formatDate(doc.createdAt)}</span>
                          </div>
                        </div>
                        <a href={doc.url} target="_blank" rel="noreferrer" className="text-muted hover:text-primary"><Download size={14} /></a>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </aside>
          </div>
        )}

        {/* TAB 2: ACADEMICS TAB */}
        {activeTab === 'academics' && (
          <div className="tab-pane flex flex-col gap-4">
            <section className="mockup-dossier-card">
              <div className="card-section-header">
                <div className="header-icon-box bg-rose-soft text-rose-600"><GraduationCap size={18} /></div>
                <div className="header-titles">
                  <h3 className="section-title">Academic Performance & Coursework Breakdown</h3>
                  <p className="section-subtitle">Detailed CGPA breakdown, semester progression, and attendance health metrics</p>
                </div>
              </div>
              <div className="mockup-fields-grid-4 mb-4">
                <div className="field-cell"><span className="field-label">Current CGPA</span><strong className="field-value font-bold text-main">{student.cgpa || '9.6'} / 10.0</strong></div>
                <div className="field-cell"><span className="field-label">Attendance Overall</span><strong className={`field-value font-bold ${isLowAttendance ? 'text-orange-600' : 'text-success'}`}>{attendanceRate}%</strong></div>
                <div className="field-cell"><span className="field-label">Active Reappears</span><strong className="field-value font-bold text-main">{student.backlogCount || 0}</strong></div>
                <div className="field-cell"><span className="field-label">Current Term</span><strong className="field-value font-bold text-main">Semester {student.semester || 7}</strong></div>
              </div>

              <div className="mockup-table-wrapper">
                <table className="mockup-clean-table">
                  <thead>
                    <tr>
                      <th>Semester</th>
                      <th>SGPA</th>
                      <th>CGPA</th>
                      <th>Attendance (%)</th>
                      <th>Backlogs</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td>Semester 1</td><td>8.80</td><td>8.80</td><td>88%</td><td>0</td><td><span className="badge-risk badge-risk-low">Passed</span></td></tr>
                    <tr><td>Semester 2</td><td>9.10</td><td>8.95</td><td>85%</td><td>0</td><td><span className="badge-risk badge-risk-low">Passed</span></td></tr>
                    <tr><td>Semester 3</td><td>9.40</td><td>9.10</td><td>82%</td><td>0</td><td><span className="badge-risk badge-risk-low">Passed</span></td></tr>
                    <tr><td>Semester 4</td><td>9.60</td><td>9.25</td><td>80%</td><td>0</td><td><span className="badge-risk badge-risk-low">Passed</span></td></tr>
                    <tr><td>Semester 5</td><td>9.75</td><td>9.45</td><td>78%</td><td>0</td><td><span className="badge-risk badge-risk-low">Passed</span></td></tr>
                    <tr><td>Semester 6</td><td>9.80</td><td>9.60</td><td>72%</td><td>0</td><td><span className="badge-risk badge-risk-med">Low Attendance</span></td></tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: MENTORING TAB */}
        {activeTab === 'mentoring' && (
          <div className="tab-pane flex flex-col gap-4">
            <section className="mockup-dossier-card">
              <div className="card-section-header flex-between">
                <div className="flex items-center gap-2">
                  <div className="header-icon-box bg-blue-soft text-primary"><ChatIcon /></div>
                  <div className="header-titles">
                    <h3 className="section-title">SPR Mentoring Logs & Session History</h3>
                    <p className="section-subtitle">Recorded advisory meetings, discussions, and action points</p>
                  </div>
                </div>
                {canManageMentoring && (
                  <button type="button" className="btn btn-lpu btn-sm font-bold" onClick={() => navigate(`/interactions/new/${student.id}`)}>
                    <Plus size={14} /> Log New SPR Interaction
                  </button>
                )}
              </div>

              <div className="mockup-table-wrapper">
                {meetings.length === 0 ? (
                  <div className="text-center py-6 text-muted text-xs">No SPR mentoring meetings recorded yet.</div>
                ) : (
                  <table className="mockup-clean-table">
                    <thead>
                      <tr>
                        <th>Date & Time</th>
                        <th>Faculty Mentor</th>
                        <th>Type / Mode</th>
                        <th>Summary / Key Discussion</th>
                        <th>Action Items</th>
                      </tr>
                    </thead>
                    <tbody>
                      {meetings.map(m => (
                        <tr key={m.id}>
                          <td className="font-mono text-xs">{formatDateTime(m.createdAt || m.date)}</td>
                          <td><strong>{m.mentorName || 'Prof. Piyush'}</strong></td>
                          <td><span className="reg-no-badge">{m.type || '1-on-1 Mentoring'}</span></td>
                          <td>{m.notes || m.description || 'Discussed academic performance and placement strategy.'}</td>
                          <td><strong className="text-primary">{m.actionItemsCount || 1} Assigned</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: PLACEMENT TAB */}
        {activeTab === 'placement' && (
          <div className="tab-pane flex flex-col gap-4">
            {/* Placement Summary Header Card */}
            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-wrap justify-between items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-orange-100 dark:bg-orange-950/50 text-orange-600 flex items-center justify-center font-bold">
                  <Briefcase size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{student.name}'s Placement Profile</h3>
                    <span className={student.placementStatus === 'placed' ? 'badge badge-success' : student.placementStatus === 'higher_studies' ? 'badge badge-info' : 'badge badge-warning'}>
                      {student.placementStatus === 'placed' ? 'Placed' : student.placementStatus === 'higher_studies' ? 'Higher Studies' : 'Unplaced'}
                    </span>
                  </div>
                  <div className="text-xs text-muted mt-0.5">
                    Reg No: <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{student.registrationNo}</span> | Section: <span className="font-bold">{student.section || 'A'}</span> | Placement ID: <span className="font-mono font-semibold">{student.placementId || 'LPU-PEP-2024'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {student.leetCodeUrl && (
                  <a href={student.leetCodeUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-xs font-bold text-orange-600">
                    LeetCode ↗
                  </a>
                )}
                {student.githubUrl && (
                  <a href={student.githubUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-xs font-bold text-slate-800 dark:text-slate-200">
                    GitHub ↗
                  </a>
                )}
                {student.linkedinUrl && (
                  <a href={student.linkedinUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-xs font-bold text-blue-600">
                    LinkedIn ↗
                  </a>
                )}
              </div>
            </div>

            <section className="mockup-dossier-card">
              <div className="card-section-header flex-between">
                <div className="flex items-center gap-2">
                  <div className="header-icon-box bg-orange-soft text-orange-600"><Briefcase size={18} /></div>
                  <div className="header-titles">
                    <h3 className="section-title">Company Drives & Offers ({placements.length})</h3>
                    <p className="section-subtitle">Track registered campus placement drives, test results, and final offers</p>
                  </div>
                </div>
              </div>

              <div className="mockup-table-wrapper">
                {placements.length === 0 ? (
                  <div className="text-center py-6 text-muted text-xs">No placement drive participation records found.</div>
                ) : (
                  <table className="mockup-clean-table">
                    <thead>
                      <tr>
                        <th>Company Name</th>
                        <th>Drive Date</th>
                        <th>Job Role</th>
                        <th>Package (LPA)</th>
                        <th>Registration Status</th>
                        <th>Final Result</th>
                        <th>Round Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {placements.map(p => (
                        <tr key={p.id} className="cursor-pointer hover:bg-slate-50" onClick={() => openDriveModal(p)}>
                          <td><strong className="text-primary hover:underline">{p.company || 'Company Drive'} ↗</strong></td>
                          <td className="font-mono">{formatDate(p.driveDate || p.createdAt)}</td>
                          <td>{p.role || 'Software Engineer'}</td>
                          <td><strong>₹{p.package || '8.5'} LPA</strong></td>
                          <td><span className="badge-risk badge-risk-low">{p.status || 'Registered'}</span></td>
                          <td><strong className={p.finalResult === 'offered' ? 'text-success' : 'text-main'}>{p.finalResult || 'In Process'}</strong></td>
                          <td>
                            <button type="button" className="btn btn-draft btn-xs font-bold" onClick={(e) => { e.stopPropagation(); openDriveModal(p); }}>
                              <Eye size={12} /> View 6-Round Breakdown
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 5: DOCUMENTS TAB */}
        {activeTab === 'documents' && (
          <div className="tab-pane flex flex-col gap-4">
            <section className="mockup-dossier-card">
              <div className="card-section-header flex-between">
                <div className="flex items-center gap-2">
                  <div className="header-icon-box bg-rose-soft text-rose-600"><FolderIcon /></div>
                  <div className="header-titles">
                    <h3 className="section-title">Student Document Vault</h3>
                    <p className="section-subtitle">Uploaded resumes, academic marksheets, certificates, and verification documents</p>
                  </div>
                </div>
                <button type="button" className="btn btn-lpu btn-sm font-bold" onClick={() => setShowDocModal(true)}>
                  <Upload size={14} /> Upload Document
                </button>
              </div>

              {showDocModal && (
                <form onSubmit={handleAddDocumentSubmit} className="p-3 bg-slate-50 border rounded-xl mb-4">
                  <h4 className="text-xs font-bold text-main mb-2">Upload New Document Record</h4>
                  <div className="mockup-fields-grid-3 mb-2">
                    <div className="form-group"><label className="form-label">Document Name *</label><input type="text" className="form-input text-xs" value={docFormData.name} onChange={e => setDocFormData(prev => ({ ...prev, name: e.target.value }))} required /></div>
                    <div className="form-group">
                      <label className="form-label">Category</label>
                      <select className="form-select text-xs" value={docFormData.type} onChange={e => setDocFormData(prev => ({ ...prev, type: e.target.value }))}>
                        <option value="Resume">Resume</option>
                        <option value="10th Marksheet">10th Marksheet</option>
                        <option value="12th Marksheet">12th Marksheet</option>
                        <option value="Graduation Transcript">Graduation Transcript</option>
                        <option value="Aadhaar / Identity">Aadhaar / Identity</option>
                      </select>
                    </div>
                    <div className="form-group"><label className="form-label">Document File *</label><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="form-input text-xs" onChange={e => setDocFormData(prev => ({ ...prev, file: e.target.files?.[0] || null }))} required /></div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" className="btn btn-cancel btn-sm" onClick={() => setShowDocModal(false)}>Cancel</button>
                    <button type="submit" className="btn btn-lpu btn-sm font-bold" disabled={saving}>{docUploading ? 'Uploading to storage...' : saving ? 'Saving...' : 'Save Document'}</button>
                  </div>
                </form>
              )}

              <div className="mockup-fields-grid-3">
                {documents.map(doc => (
                  <div key={doc.id || doc.name} className="p-3 border rounded-xl bg-slate-50 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FileCode size={24} className="text-rose-500 flex-shrink-0" />
                      <div>
                        <strong className="text-xs font-bold text-main block truncate max-w-[160px]">{doc.name}</strong>
                        <span className="text-3xs text-muted block">{doc.type} • {formatDate(doc.createdAt)}</span>
                      </div>
                    </div>
                    <a href={doc.url} target="_blank" rel="noreferrer" className="p-1.5 text-slate-600 bg-white border rounded hover:text-primary"><Download size={14} /></a>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 6: TIMELINE TAB */}
        {activeTab === 'timeline' && (
          <div className="tab-pane flex flex-col gap-4">
            <section className="mockup-dossier-card">
              <div className="card-section-header">
                <div className="header-icon-box bg-purple-soft text-purple-600"><Clock size={18} /></div>
                <div className="header-titles">
                  <h3 className="section-title">Complete Historical Activity & Evidence Timeline ({combinedTimeline.length})</h3>
                  <p className="section-subtitle">Data-driven chronological record of SPR interactions, document uploads, placement drives, and mentor notes</p>
                </div>
              </div>

              <div className="mockup-timeline-feed p-2">
                {combinedTimeline.length === 0 ? (
                  <div className="text-center py-6 text-muted text-xs">No historical events recorded yet.</div>
                ) : (
                  combinedTimeline.map(item => (
                    <div key={item.id} className="timeline-item mb-3">
                      <div className={`timeline-node ${item.color}`}>{item.icon}</div>
                      <div className="timeline-body">
                        <div className="timeline-event-title font-bold text-main">{item.title}</div>
                        <div className="timeline-event-desc text-muted">{item.desc}</div>
                        <div className="timeline-event-time font-mono">{item.time}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 7: ACTIVITY TAB */}
        {activeTab === 'activity' && (
          <div className="tab-pane flex flex-col gap-4">
            <section className="mockup-dossier-card">
              <div className="card-section-header">
                <div className="header-icon-box bg-emerald-soft text-emerald-600"><Activity size={18} /></div>
                <div className="header-titles">
                  <h3 className="section-title">Student Engagement & Activity Signals</h3>
                  <p className="section-subtitle">Real-time participation signals and health indicators</p>
                </div>
              </div>

              <div className="mockup-fields-grid-4">
                <div className="field-cell"><span className="field-label">Overall Profile Score</span><strong className="field-value font-bold text-primary">84% ⭕</strong></div>
                <div className="field-cell"><span className="field-label">Attendance Signal</span><strong className={`field-value font-bold ${isLowAttendance ? 'text-orange-600' : 'text-success'}`}>{attendanceRate}%</strong></div>
                <div className="field-cell"><span className="field-label">Mentoring Frequency</span><strong className="field-value font-bold text-main">{meetings.length} Sessions</strong></div>
                <div className="field-cell"><span className="field-label">Drive Participation Rate</span><strong className="field-value font-bold text-main">46.3%</strong></div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 8: AUDIT LOG TAB */}
        {activeTab === 'audit' && (
          <div className="tab-pane flex flex-col gap-4">
            <section className="mockup-dossier-card">
              <div className="card-section-header">
                <div className="header-icon-box bg-gold-soft text-amber-700"><FileText size={18} /></div>
                <div className="header-titles">
                  <h3 className="section-title">System Audit Log</h3>
                  <p className="section-subtitle">Immutable compliance log of record creation, updates, and access</p>
                </div>
              </div>

              <div className="mockup-table-wrapper">
                <table className="mockup-clean-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Action</th>
                      <th>Field Modified</th>
                      <th>Modified By</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td className="font-mono">06 Aug 2026, 10:30 AM</td><td><span className="reg-no-badge">UPDATE</span></td><td>Placement & Skill Records</td><td>Prof. Piyush</td></tr>
                    <tr><td className="font-mono">20 Jan 2024, 10:30 AM</td><td><span className="reg-no-badge bg-emerald-50 text-emerald-700">CREATE</span></td><td>Master Student Record Initialized</td><td>Prof. Piyush</td></tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

      </main>

      {/* MOCKUP FOOTER BAR */}
      <footer className="mockup-footer-note-banner flex-between items-center text-xs text-muted">
        <div>
          Record Created: <strong>{student.createdAt ? formatDate(student.createdAt) : '20 Jan 2024'}</strong> • by <strong className="text-main">{student.mentorName || 'Unassigned'}</strong>
        </div>
        <div>
          Last Updated: <strong>{student.updatedAt ? formatDate(student.updatedAt) : 'Recently'}</strong> • by <strong className="text-main">{student.updatedBy || student.mentorName || 'System Admin'}</strong>
        </div>
        <div>
          Total Interactions: <strong className="text-main">{meetings.length}</strong>
        </div>
        <div>
          Next Follow-up: <strong className="text-primary font-bold">{student.nextFollowUp ? formatDate(student.nextFollowUp) : 'Pending 📅'}</strong>
        </div>
      </footer>

      {/* UNIFIED PLACEMENT JOURNEY DRAWER (SAME COMPONENT USED EVERYWHERE) */}
      {selectedDriveModal && (
        <PlacementJourneyDrawer
          placement={selectedDriveModal}
          studentDoc={student}
          onClose={() => setSelectedDriveModal(null)}
          onUpdate={reloadPlacements}
        />
      )}
    </div>
  );
}

// Icon Helper Components
function ChatIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
    </svg>
  );
}
