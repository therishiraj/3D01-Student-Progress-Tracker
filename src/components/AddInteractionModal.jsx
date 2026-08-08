import { useEffect, useState } from 'react';
import {
  AGENDA_CATEGORIES, AGENDA_PACKS, INTERACTION_MODES,
  SEVERITY_LEVELS, PROGRESS_TRENDS
} from '../config/interactionCatalog';
import { ROOT_CAUSES, RESUME_STATUS, PLACEMENT_ROUNDS, FAILURE_REASONS } from '../config/constants';
import {
  addInteraction, uploadMultipleFiles, getOpenActionItemsForStudent,
  queryDocuments, getDocument
} from '../services/hybridService';
import {
  MessageSquare, Plus, Trash2, CheckCircle2, AlertTriangle, AlertOctagon,
  TrendingUp, Calendar, Paperclip, Check, X, Briefcase, GraduationCap,
  Code, FolderGit2, Award, HeartHandshake, Zap, Clock, ShieldAlert,
  FileText, Sparkles, Search, UserCheck
} from 'lucide-react';
import './AddInteractionModal.css';

const CATEGORY_ICON_MAP = {
  placement: Briefcase,
  academics: GraduationCap,
  skills: Code,
  projects: FolderGit2,
  internship: Award,
  wellbeing: HeartHandshake,
};

export default function AddInteractionModal({ student: initialStudent, userProfile, onClose, onSuccess }) {
  const today = new Date().toISOString().split('T')[0];

  // Current Active Student (Auto-fetched or Passed)
  const [student, setStudent] = useState(initialStudent || null);
  const [registrationNoInput, setRegistrationNoInput] = useState('');
  const [fetchingStudent, setFetchingStudent] = useState(false);
  const [fetchError, setFetchError] = useState('');

  // Top-level Consultation Meta
  const [interactionMode, setInteractionMode] = useState('in_person');
  const [meetingDate, setMeetingDate] = useState(today);
  const [severityLevel, setSeverityLevel] = useState('good');
  const [progressTrend, setProgressTrend] = useState('steady');
  const [rootCause, setRootCause] = useState('None');
  const [summary, setSummary] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);

  // Dynamic Agenda Blocks
  const [agendaBlocks, setAgendaBlocks] = useState([
    {
      id: 'block_1',
      category: 'placement',
      subcategory: 'placement_drive',
      status: 'good',
      observations: [],
      remark: '',
      actions: [],
      metrics: {
        company: '',
        round: 'Online Assessment',
        companyResult: 'in_progress',
        failureReason: '',
        offeredPackage: '',
        resumeStatus: 'reviewed',
      },
    },
  ]);

  // Action Items
  const [actionItems, setActionItems] = useState([]);

  // Previous Open Actions for Student
  const [previousTasks, setPreviousTasks] = useState([]);
  const [previousTaskUpdates, setPreviousTaskUpdates] = useState([]);
  const [loadingPrevTasks, setLoadingPrevTasks] = useState(false);

  // Form State
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Auto-Fetch Student by Registration Number
  async function handleFetchStudentByRegNo(regNoToSearch) {
    const reg = (regNoToSearch || registrationNoInput).trim();
    if (!reg) return;

    setFetchingStudent(true);
    setFetchError('');
    try {
      const results = await queryDocuments('students', [{ field: 'registrationNo', op: '==', value: reg }]);
      if (results.length > 0) {
        const foundStudent = results[0];
        setStudent(foundStudent);
        loadPreviousActions(foundStudent.id);
      } else {
        setFetchError(`No student record found for Registration No "${reg}".`);
      }
    } catch (err) {
      console.error('Error fetching student:', err);
      setFetchError('Failed to fetch student details. Please try again.');
    } finally {
      setFetchingStudent(false);
    }
  }

  // Helper to load previous open tasks
  async function loadPreviousActions(studentId) {
    if (!studentId) return;
    setLoadingPrevTasks(true);
    try {
      const tasks = await getOpenActionItemsForStudent(studentId);
      setPreviousTasks(tasks);
      setPreviousTaskUpdates(tasks.map(t => ({ id: t.id, status: t.status })));
    } catch (err) {
      console.error('Failed to load previous tasks:', err);
    } finally {
      setLoadingPrevTasks(false);
    }
  }

  // Load previous open tasks if initial student is provided
  useEffect(() => {
    if (initialStudent?.id) {
      setStudent(initialStudent);
      loadPreviousActions(initialStudent.id);
    }
  }, [initialStudent]);

  // Keyboard Escape Handler
  useEffect(() => {
    function handleEscape(event) {
      if (event.key === 'Escape' && !submitting) onClose();
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onClose, submitting]);

  // Apply Agenda Pack
  function handleApplyPack(pack) {
    const newBlocks = pack.defaultBlocks.map((b, idx) => ({
      id: `block_pack_${Date.now()}_${idx}`,
      category: b.category,
      subcategory: b.subcategory,
      status: b.status || 'good',
      observations: [...(b.observations || [])],
      remark: b.remark || '',
      actions: [...(b.actions || [])],
      metrics: {
        company: '',
        round: 'Online Assessment',
        companyResult: 'in_progress',
        failureReason: '',
        offeredPackage: '',
        resumeStatus: 'reviewed',
      },
    }));

    setAgendaBlocks(newBlocks);

    // Auto-populate action items from pack
    const newActions = [];
    pack.defaultBlocks.forEach(b => {
      if (Array.isArray(b.actions)) {
        b.actions.forEach(actionText => {
          if (actionText && !actionItems.some(a => a.task === actionText)) {
            newActions.push({
              task: actionText,
              category: b.category,
              priority: 'medium',
              deadline: '',
            });
          }
        });
      }
    });

    if (newActions.length > 0) {
      setActionItems(prev => [...prev, ...newActions]);
    }
  }

  // Toggle Previous Task Status
  function handleTogglePrevTask(taskId) {
    setPreviousTaskUpdates(prev =>
      prev.map(item => {
        if (item.id === taskId) {
          const nextStatus = item.status === 'completed' ? 'pending' : 'completed';
          return { ...item, status: nextStatus };
        }
        return item;
      })
    );
  }

  // Add Agenda Block
  function handleAddAgendaBlock() {
    setAgendaBlocks(prev => [
      ...prev,
      {
        id: `block_${Date.now()}`,
        category: 'academics',
        subcategory: 'academics_cgpa',
        status: 'good',
        observations: [],
        remark: '',
        actions: [],
        metrics: {
          company: '',
          round: 'Online Assessment',
          companyResult: 'in_progress',
          failureReason: '',
          offeredPackage: '',
          resumeStatus: 'reviewed',
        },
      },
    ]);
  }

  // Remove Agenda Block
  function handleRemoveAgendaBlock(index) {
    if (agendaBlocks.length <= 1) return;
    setAgendaBlocks(prev => prev.filter((_, i) => i !== index));
  }

  // Update Block Field
  function handleUpdateBlock(index, field, value) {
    setAgendaBlocks(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };

      if (field === 'category') {
        const catObj = AGENDA_CATEGORIES.find(c => c.id === value);
        if (catObj && catObj.subcategories.length > 0) {
          updated[index].subcategory = catObj.subcategories[0].id;
          updated[index].observations = [];
        }
      }
      return updated;
    });
  }

  // Toggle Observation Chip in a Block
  function handleToggleObservation(blockIndex, obsText) {
    setAgendaBlocks(prev => {
      const updated = [...prev];
      const currentObs = updated[blockIndex].observations || [];
      if (currentObs.includes(obsText)) {
        updated[blockIndex].observations = currentObs.filter(o => o !== obsText);
      } else {
        updated[blockIndex].observations = [...currentObs, obsText];
      }
      return updated;
    });
  }

  // Toggle/Add Suggested Action from Block to Action Items List
  function handleAddSuggestedAction(blockCategory, actionText) {
    if (actionItems.some(a => a.task === actionText)) return;
    setActionItems(prev => [
      ...prev,
      {
        task: actionText,
        category: blockCategory,
        priority: 'medium',
        deadline: '',
      },
    ]);
  }

  // Update Specific Metric Field in a Block
  function handleUpdateMetric(blockIndex, metricKey, value) {
    setAgendaBlocks(prev => {
      const updated = [...prev];
      const metrics = updated[blockIndex].metrics || {};
      updated[blockIndex].metrics = { ...metrics, [metricKey]: value };
      return updated;
    });
  }

  // Add Custom Action Item
  function handleAddCustomAction() {
    setActionItems(prev => [
      ...prev,
      {
        task: '',
        category: agendaBlocks[0]?.category || 'general',
        priority: 'medium',
        deadline: '',
      },
    ]);
  }

  // Update Action Item Field
  function handleUpdateAction(index, field, value) {
    setActionItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  }

  // Remove Action Item
  function handleRemoveAction(index) {
    setActionItems(prev => prev.filter((_, i) => i !== index));
  }

  // Submit Interaction Form
  async function handleSubmit(e) {
    e.preventDefault();
    if (!student || !student.id) {
      setError('Please select or fetch a valid student record first.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      let attachmentRecords = [];
      if (selectedFiles.length > 0) {
        const path = `departments/${student.departmentId}/students/${student.id}/interactions`;
        attachmentRecords = await uploadMultipleFiles(path, selectedFiles);
      }

      const parsedDate = meetingDate ? new Date(meetingDate + 'T12:00:00') : new Date();

      const placementBlock = agendaBlocks.find(b => b.category === 'placement' && b.metrics?.company);
      const resumeBlock = agendaBlocks.find(b => b.category === 'placement' && (b.subcategory === 'placement_resume' || b.metrics?.resumeStatus));

      const payload = {
        studentId: student.id,
        studentName: student.name,
        studentRegistrationNo: student.registrationNo,
        departmentId: student.departmentId,
        mentorId: userProfile.id,
        mentorName: userProfile.name,
        meetingDate: parsedDate,
        interactionMode,
        severityLevel,
        progressTrend,
        rootCause,
        summary: summary || agendaBlocks.map(b => `${b.category.toUpperCase()}: ${b.observations.join(', ')} ${b.remark}`).join(' | '),
        nextFollowUpDate: nextFollowUpDate ? new Date(nextFollowUpDate + 'T12:00:00') : null,
        attachments: attachmentRecords,
        agendaBlocks,

        company: placementBlock?.metrics?.company || '',
        companyRound: placementBlock?.metrics?.round || '',
        companyResult: placementBlock?.metrics?.companyResult || '',
        failureReason: placementBlock?.metrics?.failureReason || '',
        offeredPackage: placementBlock?.metrics?.offeredPackage || '',
        resumeReviewed: !!resumeBlock,
        resumeStatus: resumeBlock?.metrics?.resumeStatus || null,
      };

      const validActionItems = actionItems.filter(a => a.task && a.task.trim());
      await addInteraction(payload, validActionItems, previousTaskUpdates);

      onSuccess();
      onClose();
    } catch (err) {
      console.error('Error saving interaction:', err);
      setError('Failed to record mentoring interaction. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="photo-lightbox interaction-overlay">
      <div className="modal-container case-sheet-modal" role="dialog" aria-modal="true" aria-labelledby="interaction-modal-title">

        {/* Modal Header */}
        <header className="case-sheet-header">
          <div className="case-sheet-student-info">
            <div className="student-avatar-badge">
              {student && (student.photoURL || student.avatarUrl)
                ? <img src={student.photoURL || student.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />
                : student ? getInitials(student.name) : '?'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="interaction-modal-title" className="case-sheet-title">Record Mentoring Interaction</h2>
                {student && (
                  <span className="case-sheet-chip">{student.program || 'B.Tech'} · Sem {student.currentSemester || student.semester || '6'}</span>
                )}
              </div>
              <p className="case-sheet-subtitle">
                {student ? (
                  <>
                    <strong>{student.name}</strong> · Reg: <span className="font-mono">{student.registrationNo}</span> · Mentor: <strong>{student.mentorName || userProfile?.name}</strong>
                  </>
                ) : (
                  <span>Select or enter registration number to fetch student details</span>
                )}
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close form">
            <X size={20} />
          </button>
        </header>

        {error && <div className="login-error mb-3">{error}</div>}

        {/* REGISTRATION NUMBER AUTO-FETCH BAR (If student not pre-selected) */}
        {!initialStudent && !student && (
          <section className="registration-fetch-banner">
            <div className="flex items-center gap-2 mb-2">
              <Search size={16} className="text-primary" />
              <strong className="text-xs uppercase tracking-wider text-muted">Enter Student Registration Number:</strong>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                className="form-input font-mono font-bold text-sm flex-1"
                placeholder="Enter Registration No (e.g. 12214589)..."
                value={registrationNoInput}
                onChange={e => {
                  setRegistrationNoInput(e.target.value);
                  if (e.target.value.trim().length >= 7) handleFetchStudentByRegNo(e.target.value);
                }}
                onKeyDown={e => { if (e.key === 'Enter') handleFetchStudentByRegNo(); }}
                autoFocus
              />
              <button
                type="button"
                className="btn btn-primary font-bold text-xs"
                onClick={() => handleFetchStudentByRegNo()}
                disabled={fetchingStudent}
              >
                {fetchingStudent ? 'Fetching...' : 'Fetch Student'}
              </button>
            </div>
            {fetchError && <div className="text-xs text-danger font-semibold mt-2">{fetchError}</div>}
          </section>
        )}

        {/* CONFIRMED STUDENT BANNER (If fetched via Reg No) */}
        {!initialStudent && student && (
          <div className="student-fetched-badge flex-between items-center p-3 bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 rounded-lg mb-3">
            <div className="flex items-center gap-2">
              <UserCheck size={18} className="text-emerald-600" />
              <span className="text-xs text-emerald-800 dark:text-emerald-200">
                Found Record: <strong>{student.name}</strong> ({student.registrationNo}) · {student.program} · CGPA: <strong>{student.cgpa || 'N/A'}</strong>
              </span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm text-2xs text-muted" onClick={() => setStudent(null)}>
              Change Student
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="case-sheet-form">

          {/* SECTION 1: INTERACTION MODE & FAST PRESET PACKS */}
          <section className="case-sheet-section">
            <div className="case-sheet-meta-grid">
              <div className="form-group mb-0">
                <label className="form-label text-xs">Interaction Mode</label>
                <select
                  className="form-select font-semibold text-xs"
                  value={interactionMode}
                  onChange={e => setInteractionMode(e.target.value)}
                >
                  {INTERACTION_MODES.map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </div>

              <div className="form-group mb-0">
                <label className="form-label text-xs">Meeting Date</label>
                <input
                  type="date"
                  className="form-input font-semibold text-xs"
                  value={meetingDate}
                  max={today}
                  onChange={e => setMeetingDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group mb-0">
                <label className="form-label text-xs">Student Progress Trend</label>
                <div className="trend-selector-row">
                  {PROGRESS_TRENDS.map(trend => (
                    <button
                      key={trend.id}
                      type="button"
                      className={`trend-btn ${progressTrend === trend.id ? 'active' : ''}`}
                      onClick={() => setProgressTrend(trend.id)}
                      title={trend.label}
                    >
                      <span className="trend-symbol">{trend.symbol}</span>
                      <span className="text-xs">{trend.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Smart Agenda Packs Bar */}
            <div className="agenda-pack-bar">
              <div className="agenda-pack-label">
                <Sparkles size={14} className="text-amber-500 inline mr-1" />
                <strong>Quick Topic Packs:</strong>
              </div>
              <div className="agenda-pack-buttons">
                {AGENDA_PACKS.map(pack => (
                  <button
                    key={pack.id}
                    type="button"
                    className="agenda-pack-btn"
                    onClick={() => handleApplyPack(pack)}
                    title={pack.subtitle}
                  >
                    <span>{pack.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* SECTION 2: PREVIOUS OPEN ACTIONS REVIEW (IF ANY) */}
          {previousTasks.length > 0 && (
            <section className="case-sheet-section previous-tasks-section">
              <div className="flex-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1">
                  <Clock size={14} className="text-primary" /> Previous Open Action Items ({previousTasks.length})
                </h4>
                <span className="text-xs text-muted">Click to mark completed</span>
              </div>
              <div className="previous-tasks-list">
                {previousTasks.map(task => {
                  const updateItem = previousTaskUpdates.find(u => u.id === task.id);
                  const isDone = updateItem?.status === 'completed';
                  return (
                    <div key={task.id} className={`previous-task-card ${isDone ? 'resolved' : ''}`}>
                      <div className="flex items-center gap-2 flex-1">
                        <button
                          type="button"
                          className={`task-check-toggle ${isDone ? 'checked' : ''}`}
                          onClick={() => handleTogglePrevTask(task.id)}
                        >
                          {isDone ? <Check size={14} /> : null}
                        </button>
                        <span className={`text-xs ${isDone ? 'line-through text-muted' : 'font-medium'}`}>
                          {task.task}
                        </span>
                      </div>
                      <span className={`badge ${isDone ? 'badge-success' : 'badge-warning'} text-2xs`}>
                        {isDone ? 'Resolved Today' : 'Still Pending'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* SECTION 3: MULTI-AGENDA CASE SHEET BLOCKS */}
          <section className="case-sheet-section">
            <div className="flex-between mb-2">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-1.5">
                  <MessageSquare size={16} className="text-primary" /> Discussion Agendas ({agendaBlocks.length})
                </h3>
                <p className="text-xs text-muted">Select topic area and click observations</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm text-xs font-bold flex items-center gap-1"
                onClick={handleAddAgendaBlock}
              >
                <Plus size={14} /> Add Another Topic
              </button>
            </div>

            <div className="agenda-blocks-container">
              {agendaBlocks.map((block, bIndex) => {
                const activeCat = AGENDA_CATEGORIES.find(c => c.id === block.category) || AGENDA_CATEGORIES[0];
                const activeSubcat = activeCat.subcategories.find(s => s.id === block.subcategory) || activeCat.subcategories[0];
                const IconComponent = CATEGORY_ICON_MAP[block.category] || Briefcase;

                return (
                  <article key={block.id || bIndex} className="agenda-block-card">
                    
                    {/* Block Header Row */}
                    <div className="agenda-block-header">
                      <div className="flex items-center gap-2 flex-1 flex-wrap">
                        
                        {/* Category Dropdown */}
                        <div className="category-select-pill" style={{ backgroundColor: activeCat.bgColor }}>
                          <IconComponent size={14} style={{ color: activeCat.color }} />
                          <select
                            className="category-inline-select font-bold"
                            value={block.category}
                            onChange={e => handleUpdateBlock(bIndex, 'category', e.target.value)}
                            style={{ color: activeCat.color }}
                          >
                            {AGENDA_CATEGORIES.map(cat => (
                              <option key={cat.id} value={cat.id}>{cat.name}</option>
                            ))}
                          </select>
                        </div>

                        {/* Subcategory Dropdown */}
                        <div className="subcategory-select-wrapper">
                          <select
                            className="form-select form-select-sm text-xs font-medium"
                            value={block.subcategory}
                            onChange={e => handleUpdateBlock(bIndex, 'subcategory', e.target.value)}
                          >
                            {activeCat.subcategories.map(sub => (
                              <option key={sub.id} value={sub.id}>{sub.name}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Block Health / Status Indicator */}
                      <div className="flex items-center gap-2">
                        <div className="status-toggle-group">
                          {SEVERITY_LEVELS.map(sev => (
                            <button
                              key={sev.id}
                              type="button"
                              className={`status-pill-btn ${block.status === sev.id ? 'active' : ''}`}
                              onClick={() => handleUpdateBlock(bIndex, 'status', sev.id)}
                              style={{
                                borderColor: block.status === sev.id ? sev.color : 'transparent',
                                backgroundColor: block.status === sev.id ? sev.bg : 'transparent',
                                color: block.status === sev.id ? sev.color : 'inherit',
                              }}
                              title={sev.label}
                            >
                              <span className="status-dot" style={{ backgroundColor: sev.color }} />
                              <span className="text-2xs font-bold">{sev.label.split(' ')[0]}</span>
                            </button>
                          ))}
                        </div>

                        {agendaBlocks.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-danger p-1"
                            onClick={() => handleRemoveAgendaBlock(bIndex)}
                            title="Remove this topic block"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Pre-configured Observation Chips */}
                    <div className="agenda-block-body">
                      <div className="observation-chips-section">
                        <label className="text-2xs uppercase tracking-wider text-muted font-bold block mb-1">
                          Key Observations:
                        </label>
                        <div className="observation-chips-grid">
                          {activeSubcat.observations.map(obs => {
                            const isSelected = block.observations?.includes(obs);
                            return (
                              <button
                                key={obs}
                                type="button"
                                className={`obs-chip ${isSelected ? 'selected' : ''}`}
                                onClick={() => handleToggleObservation(bIndex, obs)}
                                style={isSelected ? { borderColor: activeCat.color, backgroundColor: activeCat.bgColor, color: activeCat.color } : {}}
                              >
                                {isSelected && <Check size={12} className="inline mr-1" />}
                                {obs}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Suggested Action Item Chips */}
                      {activeSubcat.suggestedActions?.length > 0 && (
                        <div className="suggested-actions-section mt-2">
                          <label className="text-2xs uppercase tracking-wider text-muted font-bold block mb-1">
                            Suggested Action Items:
                          </label>
                          <div className="suggested-actions-grid">
                            {activeSubcat.suggestedActions.map(actionText => {
                              const alreadyAdded = actionItems.some(a => a.task === actionText);
                              return (
                                <button
                                  key={actionText}
                                  type="button"
                                  className={`action-suggestion-chip ${alreadyAdded ? 'added' : ''}`}
                                  onClick={() => handleAddSuggestedAction(block.category, actionText)}
                                >
                                  {alreadyAdded ? <Check size={12} className="inline mr-1 text-success" /> : <Plus size={12} className="inline mr-1 text-primary" />}
                                  {actionText}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Contextual Remark */}
                      <div className="form-group mt-2 mb-0">
                        <input
                          type="text"
                          className="form-input text-xs block-remark-input"
                          placeholder="Specific observation or mentor note (optional)..."
                          value={block.remark}
                          onChange={e => handleUpdateBlock(bIndex, 'remark', e.target.value)}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* SECTION 4: ASSIGNED ACTION ITEMS */}
          <section className="case-sheet-section">
            <div className="flex-between mb-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1">
                  <Zap size={14} className="text-amber-500" /> Assigned Action Items ({actionItems.length})
                </h4>
                <p className="text-2xs text-muted">Tasks automatically sync with student portal checklists</p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm text-xs font-bold"
                onClick={handleAddCustomAction}
              >
                + Add Action Item
              </button>
            </div>

            {actionItems.length === 0 ? (
              <div className="action-items-empty-state">
                <p className="text-xs text-muted">
                  No action items assigned. Click any <strong>Suggested Action</strong> chip above or <strong>+ Add Action Item</strong>.
                </p>
              </div>
            ) : (
              <div className="action-items-list">
                {actionItems.map((action, aIdx) => (
                  <div key={aIdx} className="action-item-row">
                    <input
                      type="text"
                      className="form-input text-xs flex-1 font-medium"
                      placeholder="Task description..."
                      value={action.task}
                      onChange={e => handleUpdateAction(aIdx, 'task', e.target.value)}
                      required
                    />
                    <select
                      className="form-select text-xs action-priority-select"
                      value={action.priority}
                      onChange={e => handleUpdateAction(aIdx, 'priority', e.target.value)}
                    >
                      <option value="high">High Priority</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                    <input
                      type="date"
                      className="form-input text-xs action-date-select"
                      value={action.deadline}
                      min={today}
                      onChange={e => handleUpdateAction(aIdx, 'deadline', e.target.value)}
                      title="Deadline date"
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-danger p-1"
                      onClick={() => handleRemoveAction(aIdx)}
                      title="Remove action item"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* SECTION 5: OVERALL ASSESSMENT & METADATA */}
          <section className="case-sheet-section">
            <div className="grid-2-col mb-3">
              
              {/* Overall Severity / Health */}
              <div className="form-group mb-0">
                <label className="form-label text-xs font-bold flex items-center gap-1">
                  <ShieldAlert size={14} /> Overall Status / Risk
                </label>
                <div className="severity-selector-row">
                  {SEVERITY_LEVELS.map(sev => (
                    <button
                      key={sev.id}
                      type="button"
                      className={`severity-btn ${severityLevel === sev.id ? 'active' : ''}`}
                      onClick={() => setSeverityLevel(sev.id)}
                      style={{
                        borderColor: severityLevel === sev.id ? sev.color : 'var(--border-color)',
                        backgroundColor: severityLevel === sev.id ? sev.bg : 'transparent',
                        color: severityLevel === sev.id ? sev.color : 'inherit',
                      }}
                    >
                      <span className="status-dot" style={{ backgroundColor: sev.color }} />
                      <span className="text-xs font-bold">{sev.label.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary Obstacle / Root Cause */}
              <div className="form-group mb-0">
                <label className="form-label text-xs font-bold flex items-center gap-1">
                  <AlertTriangle size={14} /> Main Obstacle / Issue Area
                </label>
                <select
                  className="form-select text-xs font-semibold"
                  value={rootCause}
                  onChange={e => setRootCause(e.target.value)}
                >
                  {ROOT_CAUSES.map(r => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mentor Summary */}
            <div className="form-group mb-3">
              <label className="form-label text-xs font-bold flex items-center gap-1">
                <FileText size={14} /> Mentor Discussion Summary
              </label>
              <textarea
                className="form-textarea text-xs"
                rows="2"
                placeholder="Key takeaways or summary notes (optional — auto-filled if left blank)..."
                value={summary}
                onChange={e => setSummary(e.target.value)}
              />
            </div>

            {/* Evidence Attachments & Next Follow-Up */}
            <div className="grid-2-col">
              <div className="form-group mb-0">
                <label className="form-label text-xs flex items-center gap-1">
                  <Paperclip size={14} /> Attach Evidence / Files
                </label>
                <input
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  className="form-input text-xs"
                  onChange={e => setSelectedFiles(Array.from(e.target.files || []))}
                />
              </div>

              <div className="form-group mb-0">
                <label className="form-label text-xs flex items-center gap-1">
                  <Calendar size={14} /> Next Follow-Up Date
                </label>
                <input
                  type="date"
                  className="form-input text-xs"
                  value={nextFollowUpDate}
                  min={today}
                  onChange={e => setNextFollowUpDate(e.target.value)}
                />
              </div>
            </div>
          </section>

          {/* Form Actions Footer */}
          <footer className="case-sheet-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary font-bold flex items-center gap-1.5"
              disabled={submitting || !student}
            >
              {submitting ? (
                'Saving Interaction...'
              ) : (
                <>
                  <CheckCircle2 size={16} /> Save Mentoring Interaction
                </>
              )}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
