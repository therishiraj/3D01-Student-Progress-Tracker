import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare, CalendarCheck, ListChecks, Search,
  Plus, ArrowRight, User, AlertCircle, Calendar
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  queryDocuments, getSchoolScopedDocuments, getStudentsByDepartment,
  getStudentsByMentor, getStudentsBySchool
} from '../../services/hybridService';
import { formatDate, getInitials } from '../../utils/helpers';
import { AGENDA_CATEGORIES } from '../../config/interactionCatalog';
import HierarchyDrillDown from '../../components/HierarchyDrillDown';
import './InteractionList.css';

export default function InteractionList() {
  const { userProfile, isHOS, isHOD, isMentor, departmentId } = useAuth();
  const navigate = useNavigate();

  const [meetings, setMeetings] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Role-Based Drill Down Hierarchy States
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [selectedMentorId, setSelectedMentorId] = useState('');

  // UI State
  const [viewMode, setViewMode] = useState('by_student'); // 'by_student' | 'recent_feed'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [meetingData, studentData] = isHOS
          ? await Promise.all([
              getSchoolScopedDocuments('meetings', userProfile.school, 'meetingDate', 'desc', 300),
              getStudentsBySchool(userProfile.school),
            ])
          : await Promise.all([
              queryDocuments('meetings', [{ field: isHOD ? 'departmentId' : 'mentorId', op: '==', value: isHOD ? departmentId : userProfile.id }], 'meetingDate', 'desc', 300),
              isHOD ? getStudentsByDepartment(departmentId) : getStudentsByMentor(userProfile.id),
            ]);
        if (active) {
          setMeetings(meetingData);
          setStudents(studentData);
        }
      } catch (error) {
        console.error('Failed to load interactions:', error);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [departmentId, isHOD, isHOS, userProfile.id, userProfile.school]);

  // Instant Live Search Filtered Students
  const filteredStudents = students.filter(student => {
    const value = searchQuery.toLowerCase().trim();
    const deptMatch = !selectedDeptId || student.departmentId === selectedDeptId;
    const mentorMatch = !selectedMentorId || student.mentorId === selectedMentorId;
    const searchMatch = !value ||
      student.name?.toLowerCase().includes(value) ||
      student.registrationNo?.toLowerCase().includes(value) ||
      student.program?.toLowerCase().includes(value) ||
      student.mentorName?.toLowerCase().includes(value);

    return deptMatch && mentorMatch && searchMatch;
  });

  // Instant Live Search Filtered Meetings
  const filteredMeetings = meetings.filter(meeting => {
    const value = searchQuery.toLowerCase().trim();
    const categories = meeting.categoriesCovered || (meeting.agendaBlocks ? meeting.agendaBlocks.map(b => b.category) : []);
    const categoryMatch = selectedCategory === 'all' || categories.includes(selectedCategory);
    const deptMatch = !selectedDeptId || meeting.departmentId === selectedDeptId;
    const mentorMatch = !selectedMentorId || meeting.mentorId === selectedMentorId;
    const searchMatch = !value ||
      meeting.studentName?.toLowerCase().includes(value) ||
      meeting.studentRegistrationNo?.toLowerCase().includes(value) ||
      meeting.summary?.toLowerCase().includes(value);

    return deptMatch && mentorMatch && searchMatch && categoryMatch;
  });

  const today = new Date().toDateString();
  const todayCount = meetings.filter(meeting => {
    const date = meeting.meetingDate?.toDate ? meeting.meetingDate.toDate() : new Date(meeting.meetingDate);
    return date.toDateString() === today;
  }).length;

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  return (
    <div className="interaction-list-container">
      {/* Page Header */}
      <header className="page-header flex-between items-center">
        <div>
          <h1 className="page-title">Mentoring Interactions</h1>
          <p className="page-subtitle">Faculty mentoring discussions, student rosters, and action items</p>
        </div>
        {(isHOD || isMentor) && (
          <button
            type="button"
            className="btn btn-primary font-bold text-xs flex items-center gap-1.5 px-4 py-2"
            onClick={() => navigate('/interactions/new')}
          >
            <Plus size={16} /> Record New Interaction
          </button>
        )}
      </header>

      {/* Hierarchical Role-Based Drill Down Selector */}
      <HierarchyDrillDown
        selectedDeptId={selectedDeptId}
        onSelectDept={setSelectedDeptId}
        selectedMentorId={selectedMentorId}
        onSelectMentor={setSelectedMentorId}
        studentCount={filteredStudents.length}
      />

      {/* Summary KPI Cards */}
      <section className="interaction-summary" aria-label="Interaction stats">
        <div>
          <MessageSquare size={18} />
          <span>
            <small>Total Interactions</small>
            <strong>{filteredMeetings.length}</strong>
          </span>
        </div>
        <div>
          <CalendarCheck size={18} />
          <span>
            <small>Logged Today</small>
            <strong>{todayCount}</strong>
          </span>
        </div>
        <div>
          <User size={18} />
          <span>
            <small>Students in Scope</small>
            <strong>{filteredStudents.length}</strong>
          </span>
        </div>
        <div>
          <ListChecks size={18} />
          <span>
            <small>Mentoring Scope</small>
            <strong>{isHOS ? 'School Level' : isHOD ? 'Department Level' : 'Faculty Mentor'}</strong>
          </span>
        </div>
      </section>

      {/* View Switcher Tabs & Instant Live Search Bar */}
      <div className="interactions-control-bar">
        <div className="view-mode-tabs">
          <button
            type="button"
            className={`view-tab-btn ${viewMode === 'by_student' ? 'active' : ''}`}
            onClick={() => setViewMode('by_student')}
          >
            Organized by Student ({filteredStudents.length})
          </button>
          <button
            type="button"
            className={`view-tab-btn ${viewMode === 'recent_feed' ? 'active' : ''}`}
            onClick={() => setViewMode('recent_feed')}
          >
            Recent Interaction Log ({filteredMeetings.length})
          </button>
        </div>

        {/* Instant Real-Time Search Input */}
        <div className="search-input-group" style={{ maxWidth: '380px', flex: 1 }}>
          <Search size={16} className="search-input-icon" />
          <input
            type="text"
            className="form-input search-control-input text-xs"
            placeholder="Instant search student name, reg. no, mentor..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            autoFocus
          />
          {searchQuery && (
            <button type="button" className="clear-search-btn" onClick={() => setSearchQuery('')}>
              ✕
            </button>
          )}
        </div>
      </div>

      {/* VIEW 1: ORGANIZED BY STUDENT (USEFUL HIGH-SPEED CARD GRID) */}
      {viewMode === 'by_student' && (
        <section className="students-interaction-grid">
          {filteredStudents.length === 0 ? (
            <div className="empty-state card py-8 text-center" style={{ gridColumn: '1 / -1' }}>
              <User size={36} className="text-muted mb-2 inline-block" />
              <div className="empty-state-title text-base font-bold">No Students Found</div>
              <p className="text-xs text-muted mt-1">No student matching "{searchQuery}" in current selection.</p>
            </div>
          ) : (
            filteredStudents.map(student => {
              const studentMeetings = meetings.filter(m => m.studentId === student.id);
              const lastMeeting = studentMeetings[0];
              const riskLevel = student.riskLevel || student.severityLevel || 'low';

              return (
                <article key={student.id} className="clean-student-card">
                  {/* Avatar & Basic Identity */}
                  <div className="clean-card-header">
                    <div className="student-avatar-md">
                      {(student.photoURL || student.avatarUrl)
                        ? <img src={student.photoURL || student.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />
                        : getInitials(student.name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="student-card-name truncate">{student.name}</h3>
                      <p className="student-card-meta">
                        Reg: <span className="font-mono font-bold">{student.registrationNo}</span> · {student.program || 'B.Tech'}
                      </p>
                    </div>
                    <span className={`risk-pill ${riskLevel === 'high' ? 'risk-high' : riskLevel === 'moderate' ? 'risk-moderate' : 'risk-low'}`}>
                      {riskLevel === 'high' ? 'High Risk' : riskLevel === 'moderate' ? 'Attention' : 'On Track'}
                    </span>
                  </div>

                  {/* Mentor & Academic Details */}
                  <div className="student-mentor-row">
                    <span className="text-xs text-muted">
                      Mentor: <strong className="text-main">{student.mentorName || 'Unassigned'}</strong>
                    </span>
                    {(student.cgpa || student.attendance) && (
                      <span className="text-xs font-semibold text-muted">
                        {student.cgpa ? `CGPA: ${student.cgpa}` : ''} {student.attendance ? `· Att: ${student.attendance}%` : ''}
                      </span>
                    )}
                  </div>

                  {/* Key Mentoring Metrics */}
                  <div className="clean-card-metrics">
                    <div className="metric-box">
                      <span className="metric-label">Interactions</span>
                      <strong className="metric-val">{studentMeetings.length}</strong>
                    </div>
                    <div className="metric-box">
                      <span className="metric-label">Last Meeting</span>
                      <strong className="metric-val text-xs">{lastMeeting ? formatDate(lastMeeting.meetingDate) : 'None'}</strong>
                    </div>
                  </div>

                  {/* Interactive Fast Actions */}
                  <div className="clean-card-actions">
                    {(isHOD || isMentor) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm text-xs font-bold flex-1"
                        onClick={() => navigate(`/interactions/new/${student.id}`)}
                      >
                        <Plus size={14} className="inline mr-1" /> Log Meeting
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm text-xs font-bold flex-1"
                      onClick={() => navigate(`/students/${student.id}`)}
                    >
                      View Profile <ArrowRight size={14} className="inline ml-1" />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* VIEW 2: RECENT INTERACTION LOG FEED */}
      {viewMode === 'recent_feed' && (
        <div className="recent-log-container">
          <div className="category-filter-chips mb-3">
            <button
              type="button"
              className={`cat-filter-btn ${selectedCategory === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedCategory('all')}
            >
              All Categories ({filteredMeetings.length})
            </button>
            {AGENDA_CATEGORIES.map(cat => (
              <button
                key={cat.id}
                type="button"
                className={`cat-filter-btn ${selectedCategory === cat.id ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {filteredMeetings.length === 0 ? (
            <div className="empty-state card py-8 text-center">
              <MessageSquare size={36} className="text-muted mb-2 inline-block" />
              <div className="empty-state-title text-base font-bold">No Interactions Found</div>
              <p className="text-xs text-muted">No interactions match your search or drill-down filters.</p>
            </div>
          ) : (
            <section className="interaction-feed">
              {filteredMeetings.map(meeting => (
                <article key={meeting.id} className="interaction-card">
                  <header className="flex-between mb-2 flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="interaction-type-badge">
                        {meeting.interactionType || meeting.meetingType || 'Mentoring'}
                      </span>
                      <span className="text-xs text-muted">
                        <Calendar size={13} className="inline mr-1" /> {formatDate(meeting.meetingDate)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-xs font-bold text-primary flex items-center gap-1"
                      onClick={() => navigate(`/students/${meeting.studentId}`)}
                    >
                      Open Student Profile <ArrowRight size={14} />
                    </button>
                  </header>

                  <div className="flex items-center gap-2 mb-2">
                    <strong className="text-sm">{meeting.studentName}</strong>
                    <span className="font-mono text-xs text-muted">{meeting.studentRegistrationNo}</span>
                    <span className="text-xs text-muted">· Mentor: <strong>{meeting.mentorName || 'Faculty'}</strong></span>
                  </div>

                  <p className="text-sm text-main my-1">{meeting.summary}</p>

                  {meeting.rootCause && meeting.rootCause !== 'None' && (
                    <div className="text-xs text-danger font-semibold flex items-center gap-1 mt-1.5">
                      <AlertCircle size={13} /> Identified Issue: {meeting.rootCause}
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
}