// Utility helpers
export function formatDate(date) {
  if (!date) return '—';
  try {
    const d = date.toDate ? date.toDate() : new Date(date);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) {
    return '—';
  }
}

export function formatDateTime(date) {
  if (!date) return '—';
  try {
    const d = date.toDate ? date.toDate() : new Date(date);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  } catch (e) {
    return '—';
  }
}

export function formatDateTimeWithPipe(date) {
  if (!date) return '—';
  try {
    const d = date.toDate ? date.toDate() : new Date(date);
    if (isNaN(d.getTime())) return '—';
    const dateStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${dateStr} | ${timeStr}`;
  } catch (e) {
    return '—';
  }
}

export function formatRelative(date) {
  if (!date) return '—';
  try {
    const d = date.toDate ? date.toDate() : new Date(date);
    if (isNaN(d.getTime())) return '—';
    const now = new Date();
    const diff = Math.floor((now - d) / (1000 * 60 * 60 * 24));
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff < 7) return `${diff} days ago`;
    if (diff < 30) return `${Math.floor(diff / 7)} weeks ago`;
    return formatDate(date);
  } catch (e) {
    return '—';
  }
}

export function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

export function getStatusColor(status) {
  const colors = {
    not_started: '#6B7280', preparing: '#F59E0B', ready: '#3B82F6',
    placed: '#10B981', higher_studies: '#8B5CF6',
    not_reviewed: '#6B7280', reviewed: '#3B82F6', needs_update: '#F59E0B',
    approved: '#10B981', final: '#059669',
    pending: '#F59E0B', in_progress: '#3B82F6', completed: '#10B981',
    not_done: '#EF4444',
    pass: '#10B981', fail: '#EF4444', na: '#6B7280',
    offered: '#10B981', rejected: '#EF4444', not_applied: '#6B7280',
  };
  return colors[status] || '#6B7280';
}

export function getStatusLabel(status) {
  return status ? status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) : '—';
}

export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

export function daysSince(date) {
  if (!date) return Infinity;
  try {
    const d = date.toDate ? date.toDate() : new Date(date);
    if (isNaN(d.getTime())) return Infinity;
    return Math.floor((new Date() - d) / (1000 * 60 * 60 * 24));
  } catch (e) {
    return Infinity;
  }
}

