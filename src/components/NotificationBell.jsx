import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Calendar, TrendingDown, AlertTriangle, CheckSquare, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getStudentsByDepartment, getStudentsByMentor, getStudentsBySchool } from '../services/hybridService';
import { daysSince } from '../utils/helpers';
import './NotificationBell.css';

const LOW_CGPA_THRESHOLD = 6.0;
const LOW_ATTENDANCE_THRESHOLD = 75;
const NO_MEETING_DAYS = 30;

function computeAlerts(students) {
  const alerts = [];
  for (const s of students) {
    if (!s.lastMeetingDate) {
      alerts.push({ id: `${s.id}-nomeeting`, studentId: s.id, icon: <Calendar size={14} />, color: '#EF4444', text: `${s.name} — no mentoring meeting recorded` });
    } else if (daysSince(s.lastMeetingDate) >= NO_MEETING_DAYS) {
      alerts.push({ id: `${s.id}-stale`, studentId: s.id, icon: <Calendar size={14} />, color: '#EF4444', text: `${s.name} — no interaction in ${daysSince(s.lastMeetingDate)} days` });
    }
    if (typeof s.cgpa === 'number' && s.cgpa > 0 && s.cgpa < LOW_CGPA_THRESHOLD) {
      alerts.push({ id: `${s.id}-cgpa`, studentId: s.id, icon: <TrendingDown size={14} />, color: '#F59E0B', text: `${s.name} — low CGPA (${s.cgpa})` });
    }
    if (typeof s.attendance === 'number' && s.attendance > 0 && s.attendance < LOW_ATTENDANCE_THRESHOLD) {
      alerts.push({ id: `${s.id}-attendance`, studentId: s.id, icon: <AlertTriangle size={14} />, color: '#F59E0B', text: `${s.name} — attendance issue (${s.attendance}%)` });
    }
    if (s.pendingTasks > 0) {
      alerts.push({ id: `${s.id}-tasks`, studentId: s.id, icon: <CheckSquare size={14} />, color: '#3B82F6', text: `${s.name} — ${s.pendingTasks} action item${s.pendingTasks > 1 ? 's' : ''} pending` });
    }
  }
  return alerts;
}

export default function NotificationBell() {
  const { userProfile, isHOS, isHOD, canActAsMentor, departmentId } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!userProfile) return;
    let cancelled = false;

    async function load() {
      try {
        let students = [];
        if (isHOS) {
          students = await getStudentsBySchool(userProfile.school);
        } else if (isHOD) {
          students = await getStudentsByDepartment(departmentId);
        } else if (canActAsMentor) {
          students = await getStudentsByMentor(userProfile.id);
        }
        if (!cancelled) setAlerts(computeAlerts(students));
      } catch (err) {
        console.warn('Failed to compute alerts:', err);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [userProfile, isHOS, isHOD, canActAsMentor, departmentId]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="notification-root" ref={ref}>
      <button
        type="button"
        className="btn btn-ghost btn-icon notification-bell-btn"
        onClick={() => setOpen(v => !v)}
        title="System Notifications & Alerts"
      >
        <Bell size={20} />
        {alerts.length > 0 && (
          <span className="notification-badge">
            {alerts.length > 99 ? '99+' : alerts.length}
          </span>
        )}
      </button>

      {open && (
        <div className="notification-dropdown">
          <div className="notification-dropdown-header">
            <span className="font-bold text-sm flex items-center gap-2">
              <ShieldAlert size={16} className="text-warning" /> Action Alerts ({alerts.length})
            </span>
          </div>

          <div className="notification-list">
            {alerts.length === 0 ? (
              <div className="text-xs text-muted p-4 text-center">No pending alerts. All student progress records are on track.</div>
            ) : (
              alerts.slice(0, 20).map(a => (
                <Link
                  key={a.id}
                  to={`/students/${a.studentId}`}
                  className="notification-item"
                  onClick={() => setOpen(false)}
                >
                  <span className="notification-item-icon" style={{ color: a.color }}>{a.icon}</span>
                  <span className="notification-item-text">{a.text}</span>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
