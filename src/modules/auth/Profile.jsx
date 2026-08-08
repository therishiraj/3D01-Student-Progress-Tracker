import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { updateDocument, uploadFile, getStudentsByMentor, queryDocuments } from '../../services/hybridService';
import { getInitials, formatDate, daysSince } from '../../utils/helpers';
import {
  User, Users, MessageSquare, CheckCircle, BarChart3, Settings,
  Edit3, Check, Landmark, School, Award, Mail, Camera, ChevronRight, ShieldCheck,
  Building, Phone, MapPin, Clock, FileText, Sparkles, AlertCircle, Key, Lock,
  BookOpen, Calendar, Activity, ArrowRight, ExternalLink, GraduationCap
} from 'lucide-react';
import { Link } from 'react-router-dom';
import './Profile.css';

export default function Profile() {
  const { userProfile, isAdmin, isHOD, refreshUserProfile } = useAuth();

  // Profile Form States
  const [name, setName] = useState(userProfile?.name || '');
  const [uidCode, setUidCode] = useState(userProfile?.uidCode || '');
  const [designation, setDesignation] = useState(userProfile?.designation || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [personalEmail, setPersonalEmail] = useState(userProfile?.personalEmail || '');
  const [qualification, setQualification] = useState(userProfile?.qualification || '');
  const [specialization, setSpecialization] = useState(userProfile?.specialization || '');
  const [cabinLocation, setCabinLocation] = useState(userProfile?.cabinLocation || '');
  const [officeHours, setOfficeHours] = useState(userProfile?.officeHours || 'Mon-Fri: 2:00 PM - 4:00 PM');
  const [bio, setBio] = useState(userProfile?.bio || '');
  const [publicationsCount, setPublicationsCount] = useState(userProfile?.publicationsCount || '12');

  const [photoURL, setPhotoURL] = useState(userProfile?.photoURL || userProfile?.avatarUrl || '');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef(null);

  // Mentees & Interaction History States
  const [assignedStudents, setAssignedStudents] = useState([]);
  const [recentInteractions, setRecentInteractions] = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);

  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'mentees' | 'edit' | 'security'

  useEffect(() => {
    if (!userProfile?.id) return;
    let active = true;
    async function loadFacultyData() {
      try {
        const [students, interactions] = await Promise.all([
          getStudentsByMentor(userProfile.id),
          queryDocuments('interactions', [{ field: 'mentorId', op: '==', value: userProfile.id }], 'meetingDate', 'desc', 10),
        ]);
        if (active) {
          setAssignedStudents(students || []);
          setRecentInteractions(interactions || []);
        }
      } catch (err) {
        console.error('Failed to load faculty mentor data:', err);
      } finally {
        if (active) setLoadingStats(false);
      }
    }
    loadFacultyData();
    return () => { active = false; };
  }, [userProfile?.id]);

  // Upload Avatar Photo to Azure Blob Storage & update Firestore
  async function handlePhotoSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (JPEG, PNG, WebP).');
      return;
    }

    setUploadingPhoto(true);
    try {
      const uploadResult = await uploadFile(`avatars/users/${userProfile.id}`, file);
      const azureBlobUrl = uploadResult.url;

      setPhotoURL(azureBlobUrl);

      await updateDocument('users', userProfile.id, {
        photoURL: azureBlobUrl,
        avatarUrl: azureBlobUrl,
      });

      if (refreshUserProfile) await refreshUserProfile();
      setMessage('Profile photo updated and saved to Azure Blob Storage & Database.');
    } catch (err) {
      console.error('Failed to upload photo to Azure Blob Storage:', err);
      alert('Failed to upload profile photo. Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  // Save Profile Handler
  async function handleSaveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      if (userProfile?.id) {
        const updatedData = {
          name: name.trim(),
          uidCode: uidCode.trim(),
          designation: designation.trim(),
          phone: phone.trim(),
          personalEmail: personalEmail.trim(),
          qualification: qualification.trim(),
          specialization: specialization.trim(),
          cabinLocation: cabinLocation.trim(),
          officeHours: officeHours.trim(),
          bio: bio.trim(),
          publicationsCount: publicationsCount.trim(),
        };

        await updateDocument('users', userProfile.id, updatedData);
        if (refreshUserProfile) await refreshUserProfile();
        setMessage('Profile details saved successfully.');
      }
    } catch (err) {
      console.error('Error saving profile:', err);
      setMessage('Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const roleBadgeText = isAdmin
    ? 'ADMIN · HEAD OF SCHOOL'
    : isHOD
    ? 'HEAD OF DEPARTMENT'
    : 'FACULTY MENTOR';

  const uidDisplay = uidCode || userProfile?.uidCode || '24001';
  const designationDisplay = designation || (isAdmin ? 'Head of School' : isHOD ? 'Head of Department' : 'Assistant Professor');
  const totalMentees = assignedStudents.length;

  const criticalStudentsCount = assignedStudents.filter(s => (s.cgpa && s.cgpa < 6.0) || (s.attendance && s.attendance < 75)).length;
  const activeCoveragePct = totalMentees > 0 ? Math.round(((totalMentees - criticalStudentsCount) / totalMentees) * 100) : 100;

  return (
    <div className="fullpage-profile-suite">
      {/* Top Header */}
      <header className="profile-suite-header flex-between items-center mb-3">
        <div>
          <h1 className="text-xl font-black text-main flex items-center gap-2">
            <User className="text-primary" size={24} /> User Profile
          </h1>
          <p className="text-xs text-muted mt-0.5">Account details, department info, and mentoring summary</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/students" className="btn btn-secondary btn-sm text-xs font-bold flex items-center gap-1.5">
            <Users size={14} /> My Students ({totalMentees})
          </Link>
          <Link to="/interactions/new" className="btn btn-lpu btn-sm text-xs font-bold flex items-center gap-1.5">
            <MessageSquare size={14} /> Record Interaction
          </Link>
        </div>
      </header>

      {message && (
        <div className="profile-toast-message mb-3">
          <span className="flex items-center gap-1.5 font-bold"><CheckCircle size={16} /> {message}</span>
          <button type="button" onClick={() => setMessage('')} className="toast-close-btn">✕</button>
        </div>
      )}

      {/* Hero Profile Banner */}
      <section className="profile-hero-banner">
        <div className="profile-hero-left">
          <div className="profile-avatar-wrapper">
            {photoURL ? (
              <img src={photoURL} alt={userProfile?.name} className="profile-avatar-img" />
            ) : (
              <div className="profile-avatar-placeholder">
                {getInitials(userProfile?.name || 'Faculty User')}
              </div>
            )}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handlePhotoSelect}
              accept="image/*"
              style={{ display: 'none' }}
            />
            <button
              type="button"
              className="profile-camera-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              title="Upload Photo to Azure Blob Storage"
            >
              {uploadingPhoto ? <span className="text-2xs font-bold">...</span> : <Camera size={14} />}
            </button>
          </div>

          <div className="profile-identity">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="profile-badge-pill">
                <ShieldCheck size={13} /> {roleBadgeText}
              </span>
              <span className="profile-uid-tag font-mono">
                UID: {uidDisplay}
              </span>
            </div>
            <h2 className="profile-name">
              {userProfile?.name || name || 'Faculty User'}
            </h2>
            <div className="profile-meta-row">
              <span className="font-bold text-main">{designationDisplay}</span>
              <span className="text-muted">•</span>
              <span className="flex items-center gap-1"><Mail size={13} /> {userProfile?.email || 'Email not recorded'}</span>
              <span className="text-muted">•</span>
              <span className="flex items-center gap-1"><Phone size={13} /> {phone || '+91 98765 43210'}</span>
            </div>
          </div>
        </div>

        {/* Organizational Hierarchy Flow Tree */}
        <div className="org-structure-container">
          <span className="text-2xs font-extrabold uppercase text-muted tracking-wider block mb-1.5">Organizational Hierarchy</span>
          <div className="org-tree-flow">
            <div className="org-tree-node">
              <Landmark size={16} className="text-primary" />
              <div>
                <span className="org-node-level">UNIVERSITY</span>
                <span className="org-node-name">{userProfile?.universityName || 'LPU'}</span>
              </div>
            </div>
            <ChevronRight size={14} className="org-flow-arrow" />
            <div className="org-tree-node">
              <School size={16} className="text-primary" />
              <div>
                <span className="org-node-level">SCHOOL</span>
                <span className="org-node-name">{userProfile?.school || userProfile?.schoolName || 'School of Computing & AI'}</span>
              </div>
            </div>
            <ChevronRight size={14} className="org-flow-arrow" />
            <div className="org-tree-node">
              <Award size={16} className="text-primary" />
              <div>
                <span className="org-node-level">DEPARTMENT</span>
                <span className="org-node-name">{userProfile?.departmentName || 'Computer Science & AI'}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Faculty Analytics Metric Bar */}
      <section className="faculty-stats-grid mb-3">
        <div className="faculty-stat-card">
          <div className="stat-icon-badge bg-blue-soft text-primary"><Users size={20} /></div>
          <div>
            <span className="stat-label">Assigned Mentees</span>
            <strong className="stat-number">{totalMentees}</strong>
          </div>
        </div>

        <div className="faculty-stat-card">
          <div className="stat-icon-badge bg-green-soft text-success"><MessageSquare size={20} /></div>
          <div>
            <span className="stat-label">Total Interactions</span>
            <strong className="stat-number">{recentInteractions.length}</strong>
          </div>
        </div>

        <div className="faculty-stat-card">
          <div className="stat-icon-badge bg-amber-soft text-warning"><AlertCircle size={20} /></div>
          <div>
            <span className="stat-label">Students Needing Attention</span>
            <strong className="stat-number text-warning">{criticalStudentsCount}</strong>
          </div>
        </div>

        <div className="faculty-stat-card">
          <div className="stat-icon-badge bg-purple-soft text-purple"><Activity size={20} /></div>
          <div>
            <span className="stat-label">Active Coverage Rate</span>
            <strong className="stat-number text-primary">{activeCoveragePct}%</strong>
          </div>
        </div>
      </section>

      {/* Tab Navigation */}
      <div className="profile-tabs-bar mb-3">
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          <BookOpen size={15} /> Overview & Credentials
        </button>
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === 'mentees' ? 'active' : ''}`}
          onClick={() => setActiveTab('mentees')}
        >
          <Users size={15} /> Assigned Mentees ({totalMentees})
        </button>
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === 'edit' ? 'active' : ''}`}
          onClick={() => setActiveTab('edit')}
        >
          <Edit3 size={15} /> Edit Staff Credentials
        </button>
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === 'security' ? 'active' : ''}`}
          onClick={() => setActiveTab('security')}
        >
          <Lock size={15} /> Security & Role Access
        </button>
      </div>

      {/* TAB 1: OVERVIEW & CREDENTIALS */}
      {activeTab === 'overview' && (
        <div className="grid-2-col gap-4">
          {/* Left Column: Academic Credentials */}
          <section className="profile-card">
            <h3 className="text-sm font-extrabold text-main mb-3 flex items-center gap-2 border-b border-line pb-2">
              <Award size={18} className="text-primary" /> Academic & Professional Credentials
            </h3>

            <div className="credentials-info-list">
              <div className="info-row">
                <span className="info-label"><GraduationCap size={14} /> Highest Qualification:</span>
                <span className="info-value font-bold">{qualification || 'Ph.D. in Computer Science & Engineering'}</span>
              </div>
              <div className="info-row">
                <span className="info-label"><Sparkles size={14} /> Specialization:</span>
                <span className="info-value font-bold">{specialization || 'Artificial Intelligence & Machine Learning'}</span>
              </div>
              <div className="info-row">
                <span className="info-label"><MapPin size={14} /> Cabin Location:</span>
                <span className="info-value">{cabinLocation || 'Block 34, Room 402-B'}</span>
              </div>
              <div className="info-row">
                <span className="info-label"><Clock size={14} /> Office Hours:</span>
                <span className="info-value">{officeHours || 'Mon-Fri: 2:00 PM - 4:00 PM'}</span>
              </div>
              <div className="info-row">
                <span className="info-label"><FileText size={14} /> Publications Count:</span>
                <span className="info-value font-mono font-bold">{publicationsCount} Indexed Papers</span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-line">
              <span className="text-2xs font-extrabold uppercase text-muted block mb-1">Academic Statement & Vision</span>
              <p className="text-xs text-muted leading-relaxed italic">
                "{bio || 'Dedicated to advancing student outcomes through structured mentoring, hands-on technical projects, and industry-aligned skill building.'}"
              </p>
            </div>
          </section>

          {/* Right Column: Recent Mentoring Activity History */}
          <section className="profile-card">
            <div className="flex-between items-center mb-3 border-b border-line pb-2">
              <h3 className="text-sm font-extrabold text-main mb-0 flex items-center gap-2">
                <Activity size={18} className="text-primary" /> Recent Mentoring Activity
              </h3>
              <Link to="/interactions" className="text-2xs font-bold text-primary flex items-center gap-0.5">
                View All <ArrowRight size={12} />
              </Link>
            </div>

            {recentInteractions.length === 0 ? (
              <div className="text-xs text-muted p-4 text-center">No interactions recorded yet.</div>
            ) : (
              <div className="recent-activity-timeline">
                {recentInteractions.slice(0, 5).map(item => (
                  <div key={item.id} className="activity-timeline-item">
                    <div className="activity-dot" />
                    <div className="activity-content">
                      <div className="flex-between items-center">
                        <strong className="text-xs text-main">{item.studentName}</strong>
                        <span className="text-3xs text-muted font-semibold">{formatDate(item.meetingDate)}</span>
                      </div>
                      <p className="text-2xs text-muted line-clamp-1 mt-0.5">{item.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: ASSIGNED MENTEES */}
      {activeTab === 'mentees' && (
        <section className="profile-card">
          <div className="flex-between items-center mb-3 border-b border-line pb-2">
            <h3 className="text-sm font-extrabold text-main mb-0 flex items-center gap-2">
              <Users size={18} className="text-primary" /> Assigned Mentees Directory ({totalMentees})
            </h3>
            <Link to="/students" className="btn btn-secondary btn-xs font-bold">Manage Full Directory</Link>
          </div>

          {assignedStudents.length === 0 ? (
            <div className="text-xs text-muted p-4 text-center">No students currently assigned to your mentoring portfolio.</div>
          ) : (
            <div className="table-responsive">
              <table className="spr-data-table">
                <thead>
                  <tr>
                    <th>Student Name</th>
                    <th>Registration No</th>
                    <th>Program & Semester</th>
                    <th>CGPA</th>
                    <th>Attendance</th>
                    <th>Last Interaction</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {assignedStudents.map(s => (
                    <tr key={s.id}>
                      <td className="font-bold text-main">{s.name}</td>
                      <td className="font-mono text-xs font-bold">{s.registrationNo}</td>
                      <td className="text-xs">{s.program || 'B.Tech AI & ML'} ({s.semester || 'S6'})</td>
                      <td className="font-bold text-xs">{s.cgpa || 'N/A'}</td>
                      <td className="font-bold text-xs">{s.attendance ? `${s.attendance}%` : 'N/A'}</td>
                      <td className="text-xs text-muted">{s.lastMeetingDate ? formatDate(s.lastMeetingDate) : 'No meeting'}</td>
                      <td>
                        <Link to={`/interactions/new?studentId=${s.id}`} className="btn btn-lpu btn-xs font-bold">
                          Record Meeting
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: EDIT STAFF CREDENTIALS */}
      {activeTab === 'edit' && (
        <section className="profile-card">
          <h3 className="text-sm font-extrabold text-main mb-3 flex items-center gap-2 border-b border-line pb-2">
            <Edit3 size={18} className="text-primary" /> Update Staff Details & Academic Bio
          </h3>

          <form onSubmit={handleSaveProfile} className="profile-form">
            <div className="grid-2-col">
              <div className="form-group">
                <label className="form-label text-xs font-bold">Full Name *</label>
                <input
                  type="text"
                  className="form-input text-xs"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Full Name"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Employee UID / Faculty Code</label>
                <input
                  type="text"
                  className="form-input text-xs font-mono"
                  value={uidCode}
                  onChange={e => setUidCode(e.target.value)}
                  placeholder="e.g. 24001"
                />
              </div>
            </div>

            <div className="grid-2-col">
              <div className="form-group">
                <label className="form-label text-xs font-bold">Designation</label>
                <input
                  type="text"
                  className="form-input text-xs"
                  value={designation}
                  onChange={e => setDesignation(e.target.value)}
                  placeholder="e.g. Assistant Professor"
                />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Contact Phone</label>
                <input
                  type="text"
                  className="form-input text-xs font-mono"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>

            <div className="grid-2-col">
              <div className="form-group">
                <label className="form-label text-xs font-bold">Personal Email</label>
                <input
                  type="email"
                  className="form-input text-xs"
                  value={personalEmail}
                  onChange={e => setPersonalEmail(e.target.value)}
                  placeholder="personal@gmail.com"
                />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Highest Qualification</label>
                <input
                  type="text"
                  className="form-input text-xs"
                  value={qualification}
                  onChange={e => setQualification(e.target.value)}
                  placeholder="e.g. Ph.D. in Computer Science"
                />
              </div>
            </div>

            <div className="grid-2-col">
              <div className="form-group">
                <label className="form-label text-xs font-bold">Research Specialization</label>
                <input
                  type="text"
                  className="form-input text-xs"
                  value={specialization}
                  onChange={e => setSpecialization(e.target.value)}
                  placeholder="e.g. Artificial Intelligence & ML"
                />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Cabin / Office Location</label>
                <input
                  type="text"
                  className="form-input text-xs"
                  value={cabinLocation}
                  onChange={e => setCabinLocation(e.target.value)}
                  placeholder="Block 34, Room 402-B"
                />
              </div>
            </div>

            <div className="grid-2-col">
              <div className="form-group">
                <label className="form-label text-xs font-bold">Office Hours</label>
                <input
                  type="text"
                  className="form-input text-xs"
                  value={officeHours}
                  onChange={e => setOfficeHours(e.target.value)}
                  placeholder="Mon-Fri: 2:00 PM - 4:00 PM"
                />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Publications Count</label>
                <input
                  type="text"
                  className="form-input text-xs font-mono"
                  value={publicationsCount}
                  onChange={e => setPublicationsCount(e.target.value)}
                  placeholder="12"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label text-xs font-bold">Academic Vision & Bio Statement</label>
              <textarea
                className="form-textarea text-xs"
                rows={3}
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="Describe your academic vision and mentoring philosophy..."
              />
            </div>

            <footer className="form-submit-footer pt-3 border-t border-line flex-between items-center">
              <span className="text-2xs text-muted">
                To change your assigned School or Department, contact system administrator.
              </span>
              <button
                type="submit"
                className="btn btn-lpu font-bold px-6 text-xs flex items-center gap-1.5"
                disabled={saving}
              >
                {saving ? 'Saving...' : <><Check size={16} /> Save Profile</>}
              </button>
            </footer>
          </form>
        </section>
      )}

      {/* TAB 4: SECURITY & ROLE ACCESS */}
      {activeTab === 'security' && (
        <section className="profile-card">
          <h3 className="text-sm font-extrabold text-main mb-3 flex items-center gap-2 border-b border-line pb-2">
            <Lock size={18} className="text-primary" /> System Access & Privileges
          </h3>

          <div className="grid-2-col">
            <div className="access-privileges-box p-3 bg-surface-soft border border-line rounded-lg">
              <h4 className="text-xs font-bold text-main mb-2">Granted System Privileges</h4>
              <ul className="privileges-list">
                <li className="flex items-center gap-2 text-xs text-muted">
                  <CheckCircle size={14} className="text-success" /> Student Progress Record (SPR) Creation & Edit
                </li>
                <li className="flex items-center gap-2 text-xs text-muted">
                  <CheckCircle size={14} className="text-success" /> Placement Drive Tracking & Status Update
                </li>
                <li className="flex items-center gap-2 text-xs text-muted">
                  <CheckCircle size={14} className="text-success" /> Azure Blob Storage Upload Access
                </li>
                {isHOD && (
                  <li className="flex items-center gap-2 text-xs text-bold text-primary">
                    <CheckCircle size={14} className="text-primary" /> Department HOD Dashboard & Analytics Access
                  </li>
                )}
                {isAdmin && (
                  <li className="flex items-center gap-2 text-xs text-bold text-primary">
                    <CheckCircle size={14} className="text-primary" /> University Super Admin System Control
                  </li>
                )}
              </ul>
            </div>

            <div className="session-info-box p-3 bg-surface-soft border border-line rounded-lg">
              <h4 className="text-xs font-bold text-main mb-2">Active Session Details</h4>
              <div className="text-xs text-muted space-y-1">
                <div>Logged in as: <strong className="text-main">{userProfile?.email}</strong></div>
                <div>Role Scope: <strong className="text-main">{roleBadgeText}</strong></div>
                <div>Department Scope: <strong className="text-main">{userProfile?.departmentName || 'Computer Science & AI'}</strong></div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
