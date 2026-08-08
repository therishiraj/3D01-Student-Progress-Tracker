import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Link } from 'react-router-dom';
import { getDepartmentsBySchool, getStudentsBySchool, getUsersByDepartment, getUsersBySchool, addDepartment, updateDocument, deleteDepartment } from '../../services/hybridService';
import { getInitials } from '../../utils/helpers';
import { ShieldAlert, Landmark, School, Trash2, CheckCircle, Clock, X, Search } from 'lucide-react';
import './Settings.css';

export default function Settings() {
  const { userProfile, isHOS, isHOD, departmentId, createUser, updateUserRole, toggleVerifyUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [departmentStudentCounts, setDepartmentStudentCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Modal / Form States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('mentor');
  const [newUidCode, setNewUidCode] = useState('');
  const [newDeptId, setNewDeptId] = useState(departmentId || '');
  const [submittingUser, setSubmittingUser] = useState(false);

  // Department Modal State
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [deptName, setDeptName] = useState('');
  const [deptShortName, setDeptShortName] = useState('');
  const [schoolName, setSchoolName] = useState(userProfile?.school || 'School of Computing and AI');
  const [submittingDept, setSubmittingDept] = useState(false);
  const roleLevel = { mentor: 1, hod: 2, admin: 3, school_admin: 3 };
  const roleLabels = { mentor: 'Faculty Mentor', hod: 'HOD', admin: 'Admin (HOS)', school_admin: 'Admin (HOS)' };
  const currentRoleLevel = roleLevel[userProfile?.role] || 0;
  const assignableRoles = Object.entries(roleLabels).filter(([role]) => !['admin', 'school_admin'].includes(role) && (roleLevel[role] || 0) < currentRoleLevel);

  function canManageAccount(account) {
    if (!account || account.id === userProfile?.id) return false;
    if (isHOD) return account.role === 'mentor' && account.departmentId === departmentId;
    return isHOS && account.school === userProfile.school && (roleLevel[account.role] || 0) < currentRoleLevel;
  }

  async function handleDeleteDept(deptId, deptName) {
    if (!window.confirm(`Are you sure you want to delete/deactivate department "${deptName}"?`)) {
      return;
    }
    setError('');
    setMessage('');
    try {
      await deleteDepartment(deptId, deptName, userProfile);
      setDepartments(prev => prev.filter(d => d.id !== deptId));
      setMessage(`Department "${deptName}" deleted successfully.`);
    } catch (err) {
      console.error(err);
      setError(`Failed to delete department "${deptName}".`);
    }
  }


  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        if (isHOS) {
          const [allUsers, allDepts, allStudents] = await Promise.all([
            getUsersBySchool(userProfile.school),
            getDepartmentsBySchool(userProfile.school),
            getStudentsBySchool(userProfile.school),
          ]);
          if (active) {
            setUsers(allUsers);
            setDepartments(allDepts);
            setDepartmentStudentCounts(allStudents.reduce((counts, student) => ({ ...counts, [student.departmentId]: (counts[student.departmentId] || 0) + 1 }), {}));
          }
        } else if (isHOD) {
          const deptUsers = await getUsersByDepartment(departmentId);
          if (active) setUsers(deptUsers);
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => { active = false; };
  }, [departmentId, isHOD, isHOS, userProfile]);

  async function handleToggleUserActive(userId, currentActive) {
    const account = users.find(user => user.id === userId);
    if (!canManageAccount(account)) return;
    try {
      await updateDocument('users', userId, { isActive: !currentActive });
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, isActive: !currentActive } : u));
      setMessage('User active status updated.');
    } catch {
      setError('Failed to update status.');
    }
  }

  async function handleToggleVerify(userId, currentVerified) {
    const account = users.find(user => user.id === userId);
    if (!canManageAccount(account)) return;
    try {
      await toggleVerifyUser(userId, !currentVerified);
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, isVerified: !currentVerified } : u));
      setMessage('User verification status updated.');
    } catch {
      setError('Failed to update verification.');
    }
  }

  async function handleRoleChange(userId, roleVal) {
    const account = users.find(user => user.id === userId);
    if (!canManageAccount(account) || (roleLevel[roleVal] || 0) >= currentRoleLevel) return;
    try {
      const isAlsoMentor = roleVal === 'hod';
      await updateUserRole(userId, roleVal, isAlsoMentor);
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: roleVal, isAlsoMentor } : u));
      setMessage('User role updated successfully.');
    } catch {
      setError('Failed to update user role.');
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    if (!newEmail || !newPassword || !newName) return;
    setSubmittingUser(true);
    setError('');
    setMessage('');

    try {
      const selectedDept = departments.find(d => d.id === newDeptId);
      const profileData = {
        name: newName,
        email: newEmail,
        uidCode: newUidCode || `UID-${Math.floor(1000 + Math.random() * 9000)}`,
        role: newRole,
        isAlsoMentor: newRole === 'hod',
        departmentId: newDeptId || departmentId,
        departmentName: selectedDept?.name || userProfile.departmentName || '',
        school: userProfile.school,
        isVerified: true,
        isActive: true,
      };

      const newId = await createUser(newEmail, newPassword, profileData);
      setUsers(prev => [{ id: newId, ...profileData }, ...prev]);
      setMessage(`Faculty account for ${newName} created successfully.`);
      setShowCreateModal(false);
      setNewEmail('');
      setNewPassword('');
      setNewName('');
    } catch (err) {
      setError(err.message || 'Failed to create user account.');
    }
    setSubmittingUser(false);
  }

  async function handleCreateDepartment(e) {
    e.preventDefault();
    if (!deptName || !deptShortName) return;
    setSubmittingDept(true);
    setError('');
    setMessage('');

    try {
      const id = await addDepartment({
        name: deptName,
        shortName: deptShortName.toUpperCase(),
        schoolName,
      });
      setDepartments(prev => [...prev, { id, name: deptName, shortName: deptShortName.toUpperCase(), schoolName }]);
      setMessage(`Department ${deptName} created successfully.`);
      setShowDeptModal(false);
      setDeptName('');
      setDeptShortName('');
    } catch (err) {
      setError(err.message || 'Failed to create department.');
    }
    setSubmittingDept(false);
  }

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;
  const visibleUsers = users.filter(user => {
    const text = `${user.name || ''} ${user.email || ''} ${user.uidCode || ''}`.toLowerCase();
    return (!userSearch || text.includes(userSearch.toLowerCase())) && (!roleFilter || user.role === roleFilter);
  });
  const activeUsers = users.filter(user => user.isActive !== false).length;
  const pendingUsers = users.filter(user => user.isVerified === false).length;
  const mentorUsers = users.filter(user => user.role === 'mentor' || user.isAlsoMentor).length;

  return (
    <div className="settings-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{isHOD ? 'Department Mentor Administration' : 'Access & Organization Administration'}</h1>
          <p className="page-subtitle">{isHOD ? 'Verify and manage mentor accounts assigned to your department. Administrator and peer HOD accounts are protected.' : 'Manage lower-level accounts, organizational structure, and security controls within your authority.'}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link to="/settings/audit" className="btn btn-secondary font-bold flex items-center gap-2">
            <ShieldAlert size={16} /> View Audit Trail
          </Link>
          {isHOS && (
            <button type="button" className="btn btn-outline font-bold" onClick={() => setShowDeptModal(true)}>
              + Add Department
            </button>
          )}
          {(isHOS || isHOD) && <button type="button" className="btn btn-primary font-bold" onClick={() => setShowCreateModal(true)}>
            + Create Faculty User
          </button>}
        </div>


      </div>

      {message && <div className="toast toast-success mb-3">{message}</div>}
      {error && <div className="login-error mb-3">{error}</div>}

      <section className="settings-summary" aria-label="Administration summary">
        <div><small>Faculty accounts</small><strong>{users.length}</strong></div>
        <div><small>Active accounts</small><strong>{activeUsers}</strong></div>
        <div><small>Pending verification</small><strong>{pendingUsers}</strong></div>
        <div><small>Mentor capacity</small><strong>{mentorUsers}</strong></div>
        {isHOS && <div><small>Departments</small><strong>{departments.length}</strong></div>}
      </section>

      {/* CREATE USER MODAL */}
      {showCreateModal && (
        <div className="photo-lightbox" style={{ background: 'rgba(0,0,0,0.6)', cursor: 'default' }}>
          <div className="card card-body" style={{ maxWidth: 500, width: '90%', margin: 'auto' }}>
            <div className="flex-between mb-3 border-b pb-2">
              <h3 className="font-bold text-base">Provision New Faculty Account</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowCreateModal(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input type="text" className="form-input" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Dr. Rajesh Sharma" required />
              </div>
              <div className="form-group">
                <label className="form-label">University Email *</label>
                <input type="email" className="form-input" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="faculty@lpu.in" required />
              </div>
              <div className="form-group">
                <label className="form-label">Temporary Password *</label>
                <input type="password" className="form-input" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="••••••••" required />
              </div>
              <div className="form-group">
                <label className="form-label">UID / Employee Code</label>
                <input type="text" className="form-input font-mono" value={newUidCode} onChange={e => setNewUidCode(e.target.value)} placeholder="UID12345" />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Role</label>
                  <select className="form-select" value={newRole} onChange={e => setNewRole(e.target.value)}>
                    {assignableRoles.map(([role, label]) => <option key={role} value={role}>{label}</option>)}
                  </select>
                </div>
                {isHOS && (
                  <div className="form-group">
                    <label className="form-label">Department</label>
                    <select className="form-select" value={newDeptId} onChange={e => setNewDeptId(e.target.value)}>
                      <option value="">Select Department...</option>
                      {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 mt-3 pt-2 border-t">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submittingUser}>{submittingUser ? 'Provisioning...' : 'Provision User'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE DEPARTMENT MODAL */}
      {showDeptModal && (
        <div className="photo-lightbox" style={{ background: 'rgba(0,0,0,0.6)', cursor: 'default' }}>
          <div className="card card-body" style={{ maxWidth: 500, width: '90%', margin: 'auto' }}>
            <div className="flex-between mb-3 border-b pb-2">
              <h3 className="font-bold text-base">Add University Department</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowDeptModal(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleCreateDepartment}>
              <div className="form-group">
                <label className="form-label">Department Name *</label>
                <input type="text" className="form-input" value={deptName} onChange={e => setDeptName(e.target.value)} placeholder="e.g. Information Technology" required />
              </div>
              <div className="form-group">
                <label className="form-label">Short Code *</label>
                <input type="text" className="form-input font-mono" value={deptShortName} onChange={e => setDeptShortName(e.target.value)} placeholder="IT" required />
              </div>
              <div className="form-group">
                <label className="form-label">School / Faculty</label>
                <input type="text" className="form-input" value={schoolName} onChange={e => setSchoolName(e.target.value)} required />
              </div>
              <div className="flex justify-end gap-2 mt-3 pt-2 border-t">
                <button type="button" className="btn btn-secondary" onClick={() => setShowDeptModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submittingDept}>{submittingDept ? 'Creating...' : 'Create Department'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isHOS && departments.length > 0 && (() => {
        // Group departments by school — school is PARENT of department
        const bySchool = departments.reduce((acc, d) => {
          const school = d.schoolName || 'Other';
          if (!acc[school]) acc[school] = [];
          acc[school].push(d);
          return acc;
        }, {});

        return (
          <div className="card card-body mb-3">
            <div className="flex-between mb-3">
              <h2 className="text-base font-bold flex items-center gap-2"><Landmark size={20} /> University Schools &amp; Departments</h2>
              <span className="text-xs text-muted">{departments.length} departments across {Object.keys(bySchool).length} schools</span>
            </div>
            {Object.entries(bySchool).map(([school, depts]) => (
              <div key={school} style={{ marginBottom: 20 }}>
                {/* School — parent level */}
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10,
                }}>
                  <div style={{
                    background: '#4F46E5',
                    color: '#fff', borderRadius: 8,
                    padding: '5px 14px', fontWeight: 700, fontSize: '0.82rem',
                    letterSpacing: '0.3px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px'
                  }}>
                    <School size={16} /> {school}
                  </div>
                  <div style={{ height: 1, flex: 1, background: 'var(--gray-200)' }} />
                </div>
                {/* Departments under this school */}
                <div className="grid grid-2" style={{ paddingLeft: 20 }}>
                  {depts.map(d => (
                    <div key={d.id} style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '10px 14px',
                      border: '1px solid var(--gray-200)',
                      borderLeft: '3px solid #6366F1',
                      borderRadius: 8,
                      background: 'var(--gray-50)',
                    }}>
                      <div>
                        <div className="font-bold text-sm">{d.name}</div>
                        <div className="text-xs text-muted">{d.shortName} • {departmentStudentCounts[d.id] || 0} Students</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="badge badge-success text-xs">{departmentStudentCounts[d.id] || 0}</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-danger"
                          onClick={() => handleDeleteDept(d.id, d.name)}
                          title="Deactivate Department"
                          style={{ padding: '2px 6px' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* USER ACCOUNTS TABLE */}
      <div className="card card-body">
        <div className="flex-between mb-3"><div><h2 className="text-base font-bold">Faculty Accounts & Access Control</h2><p className="text-xs text-muted">{visibleUsers.length} of {users.length} accounts shown</p></div></div>
        <div className="settings-user-filter"><div className="settings-search"><Search size={16}/><input className="form-input" value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Search faculty, email, or UID" /></div><select className="form-select" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}><option value="">All roles</option><option value="mentor">Faculty mentor</option><option value="hod">HOD</option><option value="admin">Administrator</option></select></div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>User / Faculty Name</th>
                <th>UID Code</th>
                <th>Email</th>
                <th>Role</th>
                <th>Verification</th>
                <th>Active Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.map(u => (
                <tr key={u.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="avatar avatar-sm" style={{ background: '#6366F1' }}>
                        {(u.photoURL || u.avatarUrl)
                          ? <img src={u.photoURL || u.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />
                          : getInitials(u.name)}
                      </div>
                      <div>
                        <div className="font-bold text-sm">{u.name}</div>
                        <div className="text-xs text-muted">{u.designation || 'Faculty'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="font-mono text-sm">{u.uidCode || '—'}</td>
                  <td className="text-sm">{u.email}</td>
                  <td>
                    {canManageAccount(u) && isHOS ? <select
                        className="form-select font-bold text-xs"
                        style={{ width: 120, padding: '2px 6px' }}
                        value={u.role || 'mentor'}
                        onChange={e => handleRoleChange(u.id, e.target.value)}
                      >
                        {assignableRoles.map(([role, label]) => <option key={role} value={role}>{label}</option>)}
                      </select> : <span className="badge badge-info">{roleLabels[u.role] || u.role}</span>}
                  </td>
                  <td>
                    {canManageAccount(u) ? <button
                      type="button"
                      className={`badge border-none cursor-pointer flex items-center gap-1 ${u.isVerified !== false ? 'badge-success' : 'badge-warning'}`}
                      onClick={() => handleToggleVerify(u.id, u.isVerified !== false)}
                      title="Click to toggle verification"
                    >
                      {u.isVerified !== false ? <><CheckCircle size={14}/> Verified</> : <><Clock size={14}/> Pending</>}
                    </button> : <span className={`badge ${u.isVerified !== false ? 'badge-success' : 'badge-warning'}`}>{u.isVerified !== false ? 'Verified' : 'Pending'}</span>}
                  </td>
                  <td>
                    <span className={`badge ${u.isActive !== false ? 'badge-success' : 'badge-danger'}`}>
                      {u.isActive !== false ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td>
                    {canManageAccount(u) ? <button
                      type="button"
                      className={`btn btn-sm ${u.isActive !== false ? 'btn-ghost text-danger' : 'btn-primary'}`}
                      onClick={() => handleToggleUserActive(u.id, u.isActive !== false)}
                    >
                      {u.isActive !== false ? 'Disable' : 'Enable'}
                    </button> : <span className="account-protected"><ShieldAlert size={13}/> Protected</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
