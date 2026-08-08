import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getPlacementEvents, addPlacementEvent, getPlacementMentorNotes,
  addPlacementMentorNote, getDocument
} from '../../services/hybridService';
import {
  formatDate, formatDateTimeWithPipe, formatRelative, getStatusLabel, getInitials
} from '../../utils/helpers';
import { FAILURE_REASONS } from '../../config/constants';
import {
  X, CheckCircle2, Clock, Check, ArrowRight, Briefcase, User, GraduationCap,
  Calendar, MessageSquare, Plus, Save, Building2, ChevronRight, Paperclip,
  Info, AlertCircle, Award, TrendingUp, BarChart2, BookOpen
} from 'lucide-react';
import './PlacementJourneyDrawer.css';

// ─── DEFAULT ROUNDS (fallback when company has no custom rounds) ───────────
const DEFAULT_ROUNDS = [
  'Eligible',
  'Applied',
  'Online Assessment',
  'Technical Round 1',
  'Technical Round 2',
  'HR Round',
  'Final Offer',
];

// ─── Result color mapping ──────────────────────────────────────────────────
function resultStyle(result) {
  if (!result) return { dot: '#94a3b8', badge: 'badge-info' };
  const r = result.toLowerCase();
  if (r === 'cleared' || r === 'offered')          return { dot: '#10b981', badge: 'badge-success' };
  if (r === 'not cleared' || r === 'rejected')     return { dot: '#ef4444', badge: 'badge-danger' };
  if (r === 'in progress' || r === 'in_progress')  return { dot: '#3b82f6', badge: 'badge-info' };
  return { dot: '#94a3b8', badge: 'badge-info' };
}

// ─── Main Component ───────────────────────────────────────────────────────
export default function PlacementJourneyDrawer({ placement, studentDoc, onClose, onUpdate }) {
  const { userProfile, isHOS, isHOD, isMentor, canActAsMentor } = useAuth();

  const [events, setEvents]           = useState([]);
  const [mentorNotes, setMentorNotes] = useState([]);
  const [student, setStudent]         = useState(studentDoc || {});
  const [loading, setLoading]         = useState(true);
  const [activeTab, setActiveTab]     = useState('journey'); // 'journey' | 'history' | 'notes'

  // ─── Add Note Form ─────────────────────────────────────────────────────
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteText, setNoteText]         = useState('');
  const [savingNote, setSavingNote]     = useState(false);

  // ─── Update Stage Form ─────────────────────────────────────────────────
  const [updateStage, setUpdateStage]         = useState('');
  const [customStage, setCustomStage]         = useState('');
  const [updateResult, setUpdateResult]       = useState('cleared');
  const [failureCategory, setFailureCategory] = useState('');
  const [updateRemark, setUpdateRemark]       = useState('');
  const [nextGuidance, setNextGuidance]       = useState('');
  const [savingRound, setSavingRound]         = useState(false);

  // ─── Toast ─────────────────────────────────────────────────────────────
  const [toast, setToast] = useState('');

  // Lock background scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  // ─── Data Load ─────────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    async function load() {
      if (!placement?.id) return;
      setLoading(true);
      try {
        const [evts, notes, sDoc] = await Promise.all([
          getPlacementEvents(placement.id),
          getPlacementMentorNotes(placement.id),
          (placement.studentId && !studentDoc)
            ? getDocument('students', placement.studentId)
            : Promise.resolve(null),
        ]);
        if (!alive) return;
        setEvents(evts || []);
        setMentorNotes(notes || []);
        if (sDoc) setStudent(sDoc);
      } catch (err) {
        console.error('Failed to load placement journey:', err);
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => { alive = false; };
  }, [placement?.id, studentDoc]);

  // ─── Company Rounds (resolved from placement's stored pipeline or default) ─
  const companyRounds = useMemo(() => {
    // Priority: placement.rounds (stored at entry) → events stages → default
    if (placement?.rounds && Array.isArray(placement.rounds) && placement.rounds.length > 0) {
      return placement.rounds;
    }
    if (events.length > 0) {
      const eventStages = events.map(e => e.roundName || e.stage).filter(Boolean);
      return Array.from(new Set([...DEFAULT_ROUNDS, ...eventStages]));
    }
    return DEFAULT_ROUNDS;
  }, [placement?.rounds, events]);

  // ─── Sync default stage selection ──────────────────────────────────────
  useEffect(() => {
    if (companyRounds.length > 0 && !updateStage) {
      const cur = placement?.stage;
      setUpdateStage(cur && companyRounds.includes(cur) ? cur : companyRounds[0]);
    }
  }, [companyRounds, updateStage, placement?.stage]);

  function triggerToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }

  // ─── Save Mentor Note ───────────────────────────────────────────────────
  async function handleSaveNote(e) {
    e?.preventDefault();
    if (!noteText.trim() || !placement?.id) return;
    setSavingNote(true);
    try {
      await addPlacementMentorNote(placement.id, placement.studentId, noteText, userProfile);
      setNoteText('');
      setShowNoteForm(false);
      const updated = await getPlacementMentorNotes(placement.id);
      setMentorNotes(updated || []);
      triggerToast('✓ Note saved');
      onUpdate?.();
    } catch (err) {
      console.error('Failed to save note:', err);
    } finally {
      setSavingNote(false);
    }
  }

  // ─── Save Round Update ──────────────────────────────────────────────────
  async function handleSaveRound(e) {
    e?.preventDefault();
    if (!placement?.id) return;
    const stageName = updateStage === '__custom__' ? customStage.trim() : updateStage;
    if (!stageName) return;
    setSavingRound(true);
    try {
      await addPlacementEvent(
        {
          id: placement.id,
          studentId: placement.studentId || student?.id,
          studentName: placement.studentName || student?.name,
          studentRegistrationNo: placement.studentRegistrationNo || student?.registrationNo,
          company: placement.company,
          departmentId: placement.departmentId || student?.departmentId,
        },
        {
          roundName: stageName,
          result: updateResult === 'cleared' ? 'Cleared'
                : updateResult === 'offered' ? 'Offered'
                : updateResult === 'rejected' ? 'Not Cleared'
                : 'In Progress',
          remark: updateRemark || '',
          failureCategory: updateResult === 'rejected' ? (failureCategory || null) : null,
          date: new Date().toISOString(),
        },
        userProfile
      );

      if (nextGuidance.trim()) {
        await addPlacementMentorNote(
          placement.id, placement.studentId,
          `[Guidance for ${stageName}]: ${nextGuidance.trim()}`,
          userProfile
        );
      }

      setUpdateRemark('');
      setFailureCategory('');
      setNextGuidance('');
      setCustomStage('');

      const [evts, notes] = await Promise.all([
        getPlacementEvents(placement.id),
        getPlacementMentorNotes(placement.id),
      ]);
      setEvents(evts || []);
      setMentorNotes(notes || []);
      triggerToast(`✓ "${stageName}" stage saved`);
      setActiveTab('history');
      onUpdate?.();
    } catch (err) {
      console.error('Failed to save round update:', err);
    } finally {
      setSavingRound(false);
    }
  }

  // ─── Derived Display Values ─────────────────────────────────────────────
  const currentStage  = placement?.stage || companyRounds[0] || 'Applied';
  const lastEvent     = events.length > 0 ? events[events.length - 1] : null;
  const isOffered     = placement?.finalResult === 'offered';
  const isFailed      = placement?.finalResult === 'rejected';
  const canEdit       = canActAsMentor || isHOD || isHOS;

  const overallStatus = isOffered ? 'Offered' : isFailed ? 'Rejected' : 'In Progress';
  const statusBadge   = isOffered ? 'status-active' : isFailed ? 'status-failed' : 'status-pending';

  const studentName = student?.name || placement?.studentName || '—';
  const studentReg  = student?.registrationNo || placement?.studentRegistrationNo || '—';
  const studentDept = student?.departmentName || placement?.departmentName || '—';
  const studentBatch = student?.batch || placement?.batch || '—';
  const mentorName  = student?.mentorName || placement?.mentorName || '—';

  return (
    <div className="journey-modal-backdrop" onClick={onClose}>
      <div className="journey-modal-window" onClick={e => e.stopPropagation()}>

        {/* ── TOAST ── */}
        {toast && <div className="journey-toast-pop">{toast}</div>}

        {/* ═══════════════════════════════════════════════════
            HEADER BAR
        ═══════════════════════════════════════════════════ */}
        <div className="journey-header-bar">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-500/15 text-blue-500 flex items-center justify-center flex-shrink-0">
              <Building2 size={16} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white m-0 truncate">
                {placement?.company || '—'}
              </h2>
              <p className="text-2xs text-muted m-0 truncate">
                Placement Journey · {studentName} · {placement?.role || 'Campus Drive'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <span className={`journey-status-badge ${statusBadge}`}>
              {overallStatus}
            </span>
            {placement?.package && (
              <span className="text-2xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-full">
                {placement.package} LPA
              </span>
            )}
            <button type="button" onClick={onClose}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════
            WORKSPACE
        ═══════════════════════════════════════════════════ */}
        {loading ? (
          <div className="journey-loading-state">
            <div className="journey-spinner" />
            <span className="text-2xs font-semibold">Loading placement journey...</span>
          </div>
        ) : (
          <div className="journey-workspace-body">

            {/* ─── LEFT SIDEBAR ─── */}
            <div className="journey-sidebar flex flex-col gap-3">

              {/* Student Snapshot */}
              <div className="journey-card p-4">
                <h3 className="card-heading mb-3">Student</h3>

                <div className="flex items-center gap-3 mb-4">
                  <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-bold text-sm text-slate-600 dark:text-slate-200 flex-shrink-0 border border-slate-200 dark:border-slate-600 overflow-hidden">
                    {(student?.photoURL || student?.avatarUrl)
                      ? <img src={student.photoURL || student.avatarUrl} alt="" className="w-full h-full object-cover" />
                      : getInitials(studentName)
                    }
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 dark:text-white m-0 truncate">{studentName}</p>
                    <p className="text-2xs text-muted font-mono m-0">{studentReg}</p>
                    <p className="text-2xs text-muted font-semibold m-0">{studentDept}</p>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  {[
                    { label: 'Batch',       icon: <Calendar size={11} />, value: studentBatch },
                    { label: 'CGPA',        icon: <Award size={11} />,    value: student?.cgpa ?? placement?.cgpa ?? '—' },
                    { label: 'Attendance',  icon: <Clock size={11} />,    value: student?.attendance ? `${student.attendance}%` : '—',
                      cls: (student?.attendance >= 75) ? 'text-emerald-600' : 'text-red-500' },
                    { label: 'Mentor',      icon: <User size={11} />,     value: mentorName, truncate: true },
                    { label: 'Placement',   icon: <Briefcase size={11} />, value: student?.placementStatus === 'opted_out' ? 'Opted Out' : 'Opted In',
                      cls: student?.placementStatus === 'opted_out' ? 'text-red-500' : 'text-emerald-600' },
                  ].map(({ label, icon, value, cls, truncate }) => (
                    <div key={label} className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-700/50 last:border-0">
                      <span className="text-muted flex items-center gap-1">{icon} {label}</span>
                      <span className={`font-semibold text-right ${truncate ? 'truncate max-w-[110px]' : ''} ${cls || 'text-slate-800 dark:text-slate-200'}`}>
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Company & Drive Info */}
              <div className="journey-card p-4">
                <h3 className="card-heading mb-3">Drive Info</h3>
                <div className="space-y-2 text-xs">
                  {[
                    { label: 'Company',    value: placement?.company || '—' },
                    { label: 'Drive',      value: placement?.driveName || `${placement?.company} Drive` },
                    { label: 'Role',       value: placement?.role || '—' },
                    { label: 'Date',       value: formatDate(placement?.driveDate) },
                    { label: 'CTC',        value: placement?.package ? `₹ ${placement.package} LPA` : '—', cls: 'text-emerald-600 font-bold' },
                  ].map(({ label, value, cls }) => (
                    <div key={label}>
                      <span className="text-2xs text-muted block">{label}</span>
                      <span className={`font-semibold ${cls || 'text-slate-800 dark:text-slate-200'}`}>{value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Placement Stats */}
              <div className="journey-card p-4">
                <h3 className="card-heading mb-3">Activity</h3>
                <div className="space-y-1.5 text-xs">
                  {[
                    { label: 'Applications',    value: student?.drivesRegistered ?? placement?.drivesRegistered ?? '—' },
                    { label: 'Offers',          value: student?.selectedCount ?? placement?.selectedCount ?? '—' },
                    { label: 'Journey Events',  value: events.length },
                    { label: 'Mentor Notes',    value: mentorNotes.length },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-700/50 last:border-0">
                      <span className="text-muted">{label}</span>
                      <strong className="font-bold text-slate-900 dark:text-white">{value}</strong>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* ─── RIGHT MAIN PANEL ─── */}
            <div className="journey-main-panel">

              {/* ── Pipeline (always visible) ── */}
              <div className="journey-card p-4 mb-3">
                <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
                  <h3 className="card-heading flex items-center gap-1.5">
                    <TrendingUp size={12} /> Journey Pipeline
                    <span className="text-3xs text-muted normal-case font-normal ml-1">
                      ({companyRounds.length} rounds)
                    </span>
                  </h3>
                  <div className="flex items-center gap-3 text-3xs font-semibold">
                    <span className="flex items-center gap-1 text-emerald-600"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Done</span>
                    <span className="flex items-center gap-1 text-blue-600"><span className="w-2 h-2 rounded-full bg-blue-500 inline-block" /> Current</span>
                    <span className="flex items-center gap-1 text-red-500"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Failed</span>
                    <span className="flex items-center gap-1 text-slate-400"><span className="w-2 h-2 rounded-full bg-slate-300 inline-block" /> Pending</span>
                  </div>
                </div>

                {/* Stepper */}
                <div className="stepper-pipeline-flex">
                  {companyRounds.map((round, idx) => {
                    const ev = events.find(e => (e.roundName || e.stage) === round);
                    const isPassed   = ev?.result === 'Cleared' || ev?.result === 'Offered' || isOffered;
                    const isCurrent  = currentStage.toLowerCase() === round.toLowerCase();
                    const isFail     = isFailed && isCurrent;

                    let nodeClass = 'node-pending';
                    let icon      = <span className="text-3xs font-bold text-slate-400">{idx + 1}</span>;

                    if (isPassed)      { nodeClass = 'node-completed'; icon = <Check size={13} className="text-white" />; }
                    else if (isFail)   { nodeClass = 'node-failed';    icon = <X size={13} className="text-white" />; }
                    else if (isCurrent){ nodeClass = 'node-current';   icon = <ArrowRight size={13} className="text-white" />; }

                    return (
                      <div key={round} className="flex-1 flex flex-col items-center relative min-w-[80px] text-center">
                        {idx > 0 && (
                          <div className={`stepper-connector-line ${isPassed ? 'connector-passed' : isCurrent ? 'connector-current' : 'connector-pending'}`} />
                        )}
                        <div className={`stepper-node-circle ${nodeClass} z-10 mb-1.5`}>{icon}</div>
                        <span className={`text-3xs font-bold leading-tight block px-1 ${
                          isCurrent ? 'text-blue-600 dark:text-blue-400'
                          : isPassed  ? 'text-slate-700 dark:text-slate-200'
                          : 'text-slate-400'
                        }`}>{round}</span>
                        <span className="text-3xs text-muted block mt-0.5 font-mono">
                          {ev ? formatDate(ev.date || ev.createdAt) : isCurrent ? 'Active' : '·'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Summary row */}
                <div className="grid grid-cols-4 gap-3 mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/60 text-xs">
                  <div>
                    <span className="text-2xs text-muted block">Current Stage</span>
                    <strong className="text-blue-600 dark:text-blue-400">{currentStage}</strong>
                  </div>
                  <div>
                    <span className="text-2xs text-muted block">Overall Status</span>
                    <strong className={isOffered ? 'text-emerald-600' : isFailed ? 'text-red-500' : 'text-blue-600'}>{overallStatus}</strong>
                  </div>
                  <div>
                    <span className="text-2xs text-muted block">Last Updated</span>
                    <strong className="text-slate-700 dark:text-slate-200">
                      {lastEvent ? formatRelative(lastEvent.createdAt || lastEvent.date) : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-2xs text-muted block">Updated By</span>
                    <strong className="text-slate-700 dark:text-slate-200 truncate block" title={lastEvent?.updatedBy}>
                      {lastEvent?.updatedBy || '—'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* ── Tabs ── */}
              <div className="flex gap-0 border-b border-slate-200 dark:border-slate-700 mb-3">
                {[
                  { id: 'history', label: 'Round History', icon: <Clock size={12} />, count: events.length },
                  { id: 'notes',   label: 'Mentor Notes',  icon: <MessageSquare size={12} />, count: mentorNotes.length },
                  ...(canEdit ? [{ id: 'update', label: 'Update Stage', icon: <Plus size={12} /> }] : []),
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                      activeTab === tab.id
                        ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                        : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    {tab.icon}
                    {tab.label}
                    {tab.count !== undefined && (
                      <span className={`ml-0.5 text-3xs font-bold px-1.5 py-0.5 rounded-full ${
                        activeTab === tab.id
                          ? 'bg-blue-100 dark:bg-blue-950 text-blue-600'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}>{tab.count}</span>
                    )}
                  </button>
                ))}
              </div>

              {/* ── HISTORY TAB ── */}
              {activeTab === 'history' && (
                <div>
                  {events.length === 0 ? (
                    <div className="journey-card p-6 text-center">
                      <Clock size={28} className="text-muted mx-auto mb-2" />
                      <p className="text-sm text-muted font-semibold m-0">No round history yet</p>
                      <p className="text-2xs text-muted mt-1 m-0">Updates will appear here as stages progress.</p>
                    </div>
                  ) : (
                    <div className="journey-card p-4">
                      <div className="space-y-0">
                        {[...events].reverse().map((ev, idx) => {
                          const { dot, badge } = resultStyle(ev.result);
                          return (
                            <div key={ev.id || idx} className="journey-timeline-item">
                              <div className="journey-timeline-dot" style={{ borderColor: dot, backgroundColor: `${dot}22` }} />

                              <div className="flex justify-between items-start gap-2 flex-wrap mb-0.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                                    {ev.roundName || ev.stage || 'Event'}
                                  </span>
                                  <span className={`badge ${badge} text-3xs px-2 py-0.5`}>
                                    {ev.result || 'Recorded'}
                                  </span>
                                </div>
                                <div className="text-right">
                                  <span className="text-2xs text-muted font-mono block">
                                    {formatDateTimeWithPipe(ev.date || ev.createdAt || ev.timestamp)}
                                  </span>
                                  <span className="text-3xs text-muted block">
                                    By: <strong>{ev.updatedBy || 'System'}</strong>
                                  </span>
                                </div>
                              </div>

                              {ev.remark && (
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 m-0 italic leading-snug">
                                  "{ev.remark}"
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ── NOTES TAB ── */}
              {activeTab === 'notes' && (
                <div>
                  {mentorNotes.length === 0 && !showNoteForm ? (
                    <div className="journey-card p-6 text-center mb-3">
                      <MessageSquare size={28} className="text-muted mx-auto mb-2" />
                      <p className="text-sm text-muted font-semibold m-0">No mentor notes yet</p>
                      <p className="text-2xs text-muted mt-1 m-0">Observations and guidance will appear here.</p>
                    </div>
                  ) : (
                    <div className="journey-card p-4 mb-3 space-y-3">
                      {[...mentorNotes].reverse().map(n => (
                        <div key={n.id} className="p-3 bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 rounded-lg">
                          <div className="flex justify-between items-center mb-1.5">
                            <span className="text-2xs font-bold text-amber-700 dark:text-amber-400">
                              {n.mentorName || 'Mentor'}
                            </span>
                            <span className="text-3xs text-muted font-mono">
                              {formatDateTimeWithPipe(n.timestamp || n.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-800 dark:text-slate-200 m-0 leading-relaxed">
                            {n.noteText}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {canEdit && (
                    showNoteForm ? (
                      <div className="journey-card p-4">
                        <h4 className="card-heading mb-3">Add Mentor Note</h4>
                        <form onSubmit={handleSaveNote} className="flex flex-col gap-3">
                          <textarea
                            className="form-textarea text-sm w-full rounded-lg"
                            rows={3}
                            placeholder="Record your observation about this student's performance and readiness..."
                            value={noteText}
                            onChange={e => setNoteText(e.target.value)}
                            required
                          />
                          <div className="flex justify-end gap-2">
                            <button type="button" className="btn btn-cancel btn-sm text-xs"
                              onClick={() => { setShowNoteForm(false); setNoteText(''); }}>
                              Cancel
                            </button>
                            <button type="submit" disabled={savingNote || !noteText.trim()}
                              className="btn btn-lpu btn-sm text-xs font-bold">
                              {savingNote ? 'Saving...' : <><Save size={12} className="inline mr-1" /> Save Note</>}
                            </button>
                          </div>
                        </form>
                      </div>
                    ) : (
                      <button type="button" className="btn btn-ghost btn-sm text-xs font-bold w-full flex items-center justify-center gap-2 py-2.5"
                        onClick={() => setShowNoteForm(true)}>
                        <Plus size={14} /> Add Mentor Note
                      </button>
                    )
                  )}
                </div>
              )}

              {/* ── UPDATE STAGE TAB ── */}
              {activeTab === 'update' && canEdit && (
                <div className="journey-card p-5">
                  <h4 className="card-heading mb-4">Update Placement Stage</h4>
                  <form onSubmit={handleSaveRound} className="flex flex-col gap-4">

                    <div className="grid grid-cols-2 gap-4">
                      <div className="form-group">
                        <label className="form-label text-2xs uppercase font-bold">Stage / Round *</label>
                        <select className="form-select text-sm rounded-lg font-semibold"
                          value={updateStage} onChange={e => setUpdateStage(e.target.value)}>
                          {companyRounds.map(r => <option key={r} value={r}>{r}</option>)}
                          <option value="__custom__">+ Custom Stage...</option>
                        </select>
                      </div>

                      <div className="form-group">
                        <label className="form-label text-2xs uppercase font-bold">Result *</label>
                        <select className="form-select text-sm rounded-lg font-semibold"
                          value={updateResult} onChange={e => setUpdateResult(e.target.value)}>
                          <option value="cleared">✓ Cleared</option>
                          <option value="in_progress">⋯ In Progress</option>
                          <option value="rejected">✗ Not Cleared</option>
                          <option value="offered">★ Offered</option>
                        </select>
                      </div>
                    </div>

                    {updateResult === 'rejected' && (
                      <div className="form-group">
                        <label className="form-label text-2xs uppercase font-bold">Rejection Reason / Failure Category *</label>
                        <select className="form-select text-sm rounded-lg font-semibold"
                          value={failureCategory} onChange={e => setFailureCategory(e.target.value)} required>
                          <option value="">Select reason...</option>
                          {FAILURE_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </div>
                    )}

                    {updateStage === '__custom__' && (
                      <div className="form-group">
                        <label className="form-label text-2xs uppercase font-bold">Custom Stage Name *</label>
                        <input type="text" className="form-input text-sm rounded-lg"
                          placeholder="e.g. System Design Round"
                          value={customStage} onChange={e => setCustomStage(e.target.value)} required />
                      </div>
                    )}

                    <div className="form-group">
                      <div className="flex justify-between">
                        <label className="form-label text-2xs uppercase font-bold">Remark</label>
                        <span className="text-3xs text-muted">{updateRemark.length}/500</span>
                      </div>
                      <textarea className="form-textarea text-sm rounded-lg" rows={2}
                        maxLength={500}
                        placeholder="Strong DSA skills, good communication, answered system design confidently..."
                        value={updateRemark} onChange={e => setUpdateRemark(e.target.value)} />
                    </div>

                    <div className="form-group">
                      <div className="flex justify-between">
                        <label className="form-label text-2xs uppercase font-bold">Next Action / Guidance for Student</label>
                        <span className="text-3xs text-muted">{nextGuidance.length}/500</span>
                      </div>
                      <textarea className="form-textarea text-sm rounded-lg" rows={2}
                        maxLength={500}
                        placeholder="Prepare for HR round. Focus on leadership examples and company research..."
                        value={nextGuidance} onChange={e => setNextGuidance(e.target.value)} />
                    </div>

                    <div className="flex justify-between items-center pt-1">
                      <p className="text-2xs text-muted m-0 flex items-center gap-1">
                        <Info size={11} /> Guidance will auto-save as a mentor note
                      </p>
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-cancel btn-sm text-xs" onClick={onClose}>Cancel</button>
                        <button type="submit" disabled={savingRound}
                          className="btn btn-lpu btn-sm text-xs font-bold px-4">
                          {savingRound ? 'Saving...' : <><Save size={12} className="inline mr-1" /> Save Update</>}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              )}

            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════
            FOOTER AUDIT BAR
        ═══════════════════════════════════════════════════ */}
        <div className="journey-footer-bar">
          <div className="flex items-center gap-4 text-3xs font-mono text-slate-400">
            <span>Created: <strong className="text-slate-200">{formatDateTimeWithPipe(placement?.createdAt)}</strong></span>
            <span>By: <strong className="text-slate-200">{placement?.createdBy || '—'}</strong></span>
            {lastEvent && (
              <>
                <span className="text-slate-600">·</span>
                <span>Last event: <strong className="text-slate-200">{formatDateTimeWithPipe(lastEvent.createdAt || lastEvent.date)}</strong></span>
                <span>by <strong className="text-slate-200">{lastEvent.updatedBy || '—'}</strong></span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 text-3xs font-mono text-slate-400">
            <span>Events: <strong className="text-slate-200">{events.length}</strong></span>
            <span>Notes: <strong className="text-slate-200">{mentorNotes.length}</strong></span>
            <button type="button" onClick={onClose}
              className="btn btn-ghost btn-sm text-xs font-bold text-white bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg border border-slate-600 cursor-pointer">
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
