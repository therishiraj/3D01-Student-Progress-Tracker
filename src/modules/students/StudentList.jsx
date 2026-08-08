import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getStudentsByDepartment,
  getStudentsByMentor,
  getStudentsBySchool,
  addStudent,
} from '../../services/hybridService';
import { getInitials, getStatusLabel, formatRelative } from '../../utils/helpers';
import { PLACEMENT_STATUS, RESUME_STATUS, SEMESTERS, SECTIONS } from '../../config/constants';
import { Search, X, GraduationCap, Download, UsersRound, BadgeCheck, AlertTriangle, UserMinus, FileSpreadsheet, Upload, CheckCircle2 } from 'lucide-react';
import HierarchyDrillDown from '../../components/HierarchyDrillDown';
import './StudentList.css';

export default function StudentList() {
  const { userProfile, isHOS, isHOD, canActAsMentor, departmentId } = useAuth();
  const navigate = useNavigate();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Bulk CSV Import States
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [parsedRecords, setParsedRecords] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importSuccessMsg, setImportSuccessMsg] = useState('');
  
  // Drill-down states
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [selectedMentorId, setSelectedMentorId] = useState('');

  const [search, setSearch] = useState('');
  const [filterPlacement, setFilterPlacement] = useState('');
  const [filterResume, setFilterResume] = useState('');
  const [filterSemester, setFilterSemester] = useState('');
  const [filterSection, setFilterSection] = useState('');

  useEffect(() => {
    let active = true;
    async function loadStudents() {
      try {
        let data = [];
        if (isHOS) {
          data = await getStudentsBySchool(userProfile.school);
        } else if (isHOD) {
          data = await getStudentsByDepartment(departmentId);
        } else if (canActAsMentor) {
          data = await getStudentsByMentor(userProfile.id);
        }
        if (active) setStudents(data);
      } catch (err) {
        console.error('Failed to load students:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadStudents();
    return () => { active = false; };
  }, [canActAsMentor, departmentId, isHOD, isHOS, userProfile.id, userProfile.school]);

  const filtered = students.filter(s => {
    const matchesDept = !selectedDeptId || s.departmentId === selectedDeptId;
    const matchesMentor = !selectedMentorId || s.mentorId === selectedMentorId;
    const matchesSearch = search === '' ||
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.registrationNo?.toLowerCase().includes(search.toLowerCase()) ||
      s.email?.toLowerCase().includes(search.toLowerCase());

    const matchesPlacement = !filterPlacement || s.placementStatus === filterPlacement;
    const matchesResume = !filterResume || s.resumeStatus === filterResume;
    const matchesSemester = !filterSemester || String(s.semester) === String(filterSemester);
    const matchesSection = !filterSection || s.section === filterSection;

    return matchesDept && matchesMentor && matchesSearch && matchesPlacement && matchesResume && matchesSemester && matchesSection;
  });

  const activeFiltersCount = [search, filterPlacement, filterResume, filterSemester, filterSection, selectedDeptId, selectedMentorId].filter(Boolean).length;
  const placedCount = students.filter(student => student.placementStatus === 'placed').length;
  const attentionCount = students.filter(student => student.resumeStatus === 'needs_update' || Number(student.attendance || 100) < 75 || Number(student.cgpa || 10) < 6).length;
  const unassignedCount = students.filter(student => !student.mentorId).length;

  const dynamicSections = Array.from(new Set(students.map(s => s.section).filter(Boolean))).sort();
  const availableSections = dynamicSections.length > 0 ? dynamicSections : SECTIONS;

  const resetFilters = () => { setSearch(''); setFilterPlacement(''); setFilterResume(''); setFilterSemester(''); setFilterSection(''); setSelectedDeptId(''); setSelectedMentorId(''); };

  function exportStudents() {
    const headers = ['Name', 'Registration No', 'Program', 'Semester', 'Section', 'Mentor', 'Placement', 'Resume'];
    const rows = filtered.map(s => [s.name, s.registrationNo, s.program, s.semester, s.section, s.mentorName || '', s.placementStatus || '', s.resumeStatus || '']);
    const csv = [headers, ...rows].map(row => row.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = `sprs-students-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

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

  function handleCSVFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFile(file);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      const lines = text.split(/\r\n|\n/).filter(line => line.trim().length > 0);
      if (lines.length < 2) {
        alert('The selected file contains no data rows.');
        return;
      }

      const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
      const records = [];

      for (let i = 1; i < lines.length; i++) {
        const currentline = lines[i].split(/,(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)/).map(cell => cell.trim().replace(/^["']|["']$/g, ''));
        if (currentline.length < 2) continue;

        const rowObj = {};
        headers.forEach((h, index) => {
          rowObj[h] = currentline[index] || '';
        });

        const regNo = rowObj['RegistrationNo'] || rowObj['RegNo'] || rowObj['Registration Number'] || rowObj['Student Reg No'] || rowObj['registrationNo'] || '';
        const fullName = rowObj['FullName'] || rowObj['Name'] || rowObj['Student Name'] || rowObj['name'] || '';
        const teacherUID = rowObj['TeacherUID'] || rowObj['Teacher UID'] || rowObj['MentorUID'] || rowObj['Mentor UID'] || rowObj['UID'] || '';
        const mentorName = rowObj['MentorName'] || rowObj['Mentor Name'] || rowObj['Faculty Mentor'] || rowObj['mentorName'] || userProfile?.name || 'Faculty Mentor';

        const email = rowObj['Email'] || rowObj['Student Email'] || rowObj['email'] || `${regNo}@lpu.in`;
        const phone = rowObj['Phone'] || rowObj['Mobile'] || rowObj['Contact'] || rowObj['phone'] || '';
        const gender = rowObj['Gender'] || rowObj['gender'] || 'Male';
        const dob = rowObj['DOB'] || rowObj['dob'] || '';
        const bloodGroup = rowObj['BloodGroup'] || rowObj['bloodGroup'] || 'O+';
        const categoryCode = rowObj['CategoryCode'] || rowObj['categoryCode'] || 'General';

        const program = rowObj['Program'] || rowObj['Degree'] || rowObj['Course'] || rowObj['program'] || 'B.Tech AI & ML';
        const degreeName = rowObj['DegreeName'] || rowObj['degreeName'] || program;
        const departmentName = rowObj['Department'] || rowObj['Dept'] || rowObj['departmentName'] || userProfile?.departmentName || 'Computer Science & AI';
        const section = rowObj['Section'] || rowObj['section'] || 'A';
        const batch = rowObj['Batch'] || rowObj['batch'] || '2023-2027';
        const semester = rowObj['Semester'] || rowObj['Sem'] || rowObj['semester'] || '1';
        const cgpa = rowObj['CGPA'] || rowObj['cgpa'] || '0';
        const attendance = rowObj['Attendance'] || rowObj['attendance'] || '0';
        const backlogCount = rowObj['BacklogCount'] || rowObj['backlogCount'] || '0';

        const fatherName = rowObj['FatherName'] || rowObj['Father Name'] || rowObj['fatherName'] || '';
        const fatherPhone = rowObj['FatherPhone'] || rowObj['fatherPhone'] || '';
        const fatherOccupation = rowObj['FatherOccupation'] || rowObj['fatherOccupation'] || '';
        const fatherEducation = rowObj['FatherEducation'] || rowObj['fatherEducation'] || '';
        const motherName = rowObj['MotherName'] || rowObj['Mother Name'] || rowObj['motherName'] || '';
        const motherPhone = rowObj['MotherPhone'] || rowObj['motherPhone'] || '';
        const motherOccupation = rowObj['MotherOccupation'] || rowObj['motherOccupation'] || '';
        const motherEducation = rowObj['MotherEducation'] || rowObj['motherEducation'] || '';
        const parentRelation = rowObj['ParentRelation'] || rowObj['parentRelation'] || 'Father';
        const parentPhone = rowObj['ParentPhone'] || rowObj['Parent Phone'] || rowObj['parentPhone'] || fatherPhone || '';
        const parentEmail = rowObj['ParentEmail'] || rowObj['parentEmail'] || '';

        const address = rowObj['Address'] || rowObj['address'] || '';
        const permanentAddress = rowObj['PermanentAddress'] || rowObj['permanentAddress'] || address;
        const hosteller = String(rowObj['Hosteller'] || rowObj['hosteller'] || '').toLowerCase() === 'true';

        const tenthMarks = rowObj['TenthMarks'] || rowObj['tenthMarks'] || '';
        const tenthBoard = rowObj['TenthBoard'] || rowObj['tenthBoard'] || '';
        const tenthYear = rowObj['TenthYear'] || rowObj['tenthYear'] || '';
        const twelfthMarks = rowObj['TwelfthMarks'] || rowObj['twelfthMarks'] || '';
        const twelfthBoard = rowObj['TwelfthBoard'] || rowObj['twelfthBoard'] || '';
        const twelfthYear = rowObj['TwelfthYear'] || rowObj['twelfthYear'] || '';
        const graduationUniversity = rowObj['GraduationUniversity'] || rowObj['graduationUniversity'] || '';
        const graduationMarks = rowObj['GraduationMarks'] || rowObj['graduationMarks'] || '';
        const graduationYear = rowObj['GraduationYear'] || rowObj['graduationYear'] || '';

        const placementStatus = rowObj['PlacementStatus'] || rowObj['Placement Status'] || rowObj['placementStatus'] || 'unplaced';
        const placementId = rowObj['PlacementId'] || rowObj['placementId'] || '';
        const companiesSelectedIn = rowObj['CompaniesSelectedIn'] || rowObj['companiesSelectedIn'] || '';
        const skills = rowObj['Skills'] || rowObj['skills'] || '';
        const leetCodeUrl = rowObj['LeetCodeUrl'] || rowObj['leetCodeUrl'] || '';
        const githubUrl = rowObj['GitHubUrl'] || rowObj['githubUrl'] || '';
        const linkedinUrl = rowObj['LinkedInUrl'] || rowObj['linkedinUrl'] || '';

        const state = rowObj['State'] || rowObj['state'] || 'Punjab';
        const city = rowObj['City'] || rowObj['city'] || 'Phagwara';

        if (regNo && fullName) {
          records.push({
            registrationNo: regNo,
            name: fullName,
            teacherUID,
            mentorName,
            email,
            phone,
            gender,
            dob,
            bloodGroup,
            categoryCode,
            program,
            degreeName,
            departmentName,
            departmentId: departmentId || userProfile?.departmentId || 'dept_cse',
            schoolName: userProfile?.school || userProfile?.schoolName || 'School of Computing & AI',
            section,
            batch,
            semester: Number(semester) || 1,
            cgpa: Number(cgpa) || 0,
            attendance: Number(attendance) || 0,
            backlogCount: Number(backlogCount) || 0,
            fatherName,
            fatherPhone,
            fatherOccupation,
            fatherEducation,
            motherName,
            motherPhone,
            motherOccupation,
            motherEducation,
            parentRelation,
            parentPhone,
            parentEmail,
            address,
            permanentAddress,
            hosteller,
            tenthMarks,
            tenthBoard,
            tenthYear,
            twelfthMarks,
            twelfthBoard,
            twelfthYear,
            graduationUniversity,
            graduationMarks,
            graduationYear,
            placementStatus,
            placementId,
            companiesSelectedIn,
            skills,
            leetCodeUrl,
            githubUrl,
            linkedinUrl,
            state,
            city,
            mentorId: userProfile?.id || '',
            isValid: true,
          });
        }
      }

      setParsedRecords(records);
    };
    reader.readAsText(file);
  }

  async function handleExecuteBulkImport() {
    if (parsedRecords.length === 0) return;
    setImporting(true);
    setImportProgress(0);

    // Build Set of existing student registration numbers for Zero-Duplicacy Guarantee
    const existingRegNos = new Set(
      students.map(s => String(s.registrationNo || '').trim().toLowerCase()).filter(Boolean)
    );

    let addedCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < parsedRecords.length; i++) {
      const record = parsedRecords[i];
      const cleanRegNo = String(record.registrationNo || '').trim().toLowerCase();

      // Zero-Duplicacy Check: Skip if student Registration No already exists
      if (cleanRegNo && existingRegNos.has(cleanRegNo)) {
        skippedCount++;
        setImportProgress(Math.round(((i + 1) / parsedRecords.length) * 100));
        continue;
      }

      // Role Boundary Enforcement:
      // HOD can ONLY assign mentees within their own department
      let targetDeptId = record.departmentId || departmentId || userProfile?.departmentId;
      let targetMentorName = record.mentorName || userProfile?.name || 'Faculty Mentor';
      let targetMentorId = record.mentorId || userProfile?.id || '';

      if (isHOD) {
        // Enforce HOD department boundary
        targetDeptId = departmentId || userProfile?.departmentId || targetDeptId;
        if (!targetMentorName) {
          targetMentorName = userProfile?.name || 'Department Mentor';
          targetMentorId = userProfile?.id || '';
        }
      } else if (canActAsMentor && !isHOS && !isHOD) {
        // Enforce Mentor self-scope boundary
        targetMentorId = userProfile?.id || '';
        targetMentorName = userProfile?.name || '';
        targetDeptId = departmentId || userProfile?.departmentId || targetDeptId;
      }

      const payload = {
        ...record,
        departmentId: targetDeptId,
        mentorId: targetMentorId,
        mentorName: targetMentorName,
      };

      try {
        await addStudent(payload, userProfile);
        addedCount++;
        if (cleanRegNo) existingRegNos.add(cleanRegNo);
      } catch (err) {
        console.error(`Failed to import student ${record.name}:`, err);
      }

      setImportProgress(Math.round(((i + 1) / parsedRecords.length) * 100));
    }

    setImporting(false);
    setShowImportModal(false);
    setImportFile(null);
    setParsedRecords([]);

    let msg = `Bulk Import Complete: ${addedCount} new student record${addedCount !== 1 ? 's' : ''} added.`;
    if (skippedCount > 0) {
      msg += ` Skipped ${skippedCount} duplicate registration number${skippedCount !== 1 ? 's' : ''} (Zero-Duplicacy Guarantee).`;
    }
    setImportSuccessMsg(msg);

    // Reload student list
    setLoading(true);
    try {
      let data = [];
      if (isHOS) data = await getStudentsBySchool(userProfile.school);
      else if (isHOD) data = await getStudentsByDepartment(departmentId);
      else if (canActAsMentor) data = await getStudentsByMentor(userProfile.id);
      setStudents(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;

  const subtitle = isHOS
    ? `Monitoring all student records in ${userProfile?.school || 'your school'}`
    : isHOD
      ? `All registered students in ${userProfile?.departmentName || 'your department'}`
      : 'My Assigned Mentees Directory';

  return (
    <div className="student-list-container">
      <header className="page-header">
        <div>
          <h1 className="page-title">Student Records Directory ({filtered.length})</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {(isHOD || canActAsMentor) && <Link to="/students/add" className="btn btn-lpu font-bold">+ Add New Student</Link>}
          {(isHOD || isHOS || canActAsMentor) && (
            <button type="button" className="btn btn-draft font-bold" onClick={() => setShowImportModal(true)}>
              <FileSpreadsheet size={15} /> Bulk CSV Import
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={exportStudents}><Download size={15}/> Export CSV</button>
        </div>
      </header>

      {/* Role-Based Hierarchy Drill Down Bar */}
      <HierarchyDrillDown
        selectedDeptId={selectedDeptId}
        onSelectDept={setSelectedDeptId}
        selectedMentorId={selectedMentorId}
        onSelectMentor={setSelectedMentorId}
        studentCount={filtered.length}
      />

      <section className="directory-summary" aria-label="Student directory summary">
        <div><span className="directory-summary-icon"><UsersRound size={18}/></span><span><small>Students in scope</small><strong>{filtered.length}</strong></span></div>
        <div><span className="directory-summary-icon success"><BadgeCheck size={18}/></span><span><small>Placement offers</small><strong>{placedCount}</strong></span></div>
        <div><span className="directory-summary-icon warning"><AlertTriangle size={18}/></span><span><small>Needs attention</small><strong>{attentionCount}</strong></span></div>
        <div><span className="directory-summary-icon muted"><UserMinus size={18}/></span><span><small>Unassigned mentor</small><strong>{unassignedCount}</strong></span></div>
      </section>

      {/* Filter Bar */}
      <section className="student-filter-bar flex items-center gap-3 flex-wrap mb-4">
        <div className="search-input-group" style={{ flex: '1 1 300px', maxWidth: '440px' }}>
          <Search size={16} className="search-input-icon" />
          <input
            type="text"
            className="form-input text-xs"
            placeholder="Search by student name, registration no, email..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="clear-search-btn" onClick={() => setSearch('')}>
              ✕
            </button>
          )}
        </div>

        <select className="form-select filter-select" value={filterPlacement} onChange={e => setFilterPlacement(e.target.value)}>
          <option value="">All Placement Statuses</option>
          {PLACEMENT_STATUS.map(st => <option key={st.value} value={st.value}>{st.label}</option>)}
        </select>

        <select className="form-select filter-select" value={filterResume} onChange={e => setFilterResume(e.target.value)}>
          <option value="">All Resume Statuses</option>
          {RESUME_STATUS.map(st => <option key={st.value} value={st.value}>{st.label}</option>)}
        </select>

        <select className="form-select filter-select" value={filterSemester} onChange={e => setFilterSemester(e.target.value)}>
          <option value="">All Semesters</option>
          {SEMESTERS.map(s => <option key={s} value={s}>Semester {s}</option>)}
        </select>

        <select className="form-select filter-select" value={filterSection} onChange={e => setFilterSection(e.target.value)}>
          <option value="">All Sections</option>
          {availableSections.map(s => <option key={s} value={s}>Section {s}</option>)}
        </select>

        {activeFiltersCount > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
            <X size={14} /> Reset ({activeFiltersCount})
          </button>
        )}
      </section>

      {/* Directory Table */}
      {filtered.length === 0 ? (
        <div className="empty-state card">
          <div className="empty-state-icon"><GraduationCap size={48} /></div>
          <div className="empty-state-title">No Students Found</div>
          <p className="text-muted">No student records match the active search or drill-down filters.</p>
        </div>
      ) : (
        <section className="table-container directory-table">
          <table className="table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Registration No</th>
                <th>Program & Class</th>
                {(isHOS || isHOD) && <th>Assigned Mentor</th>}
                <th>Placement</th>
                <th>Resume</th>
                <th>Last Interaction</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(s => (
                <tr key={s.id} className="clickable-row" onClick={() => navigate(`/students/${s.id}`)}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="student-row-avatar">
                        {(s.photoURL || s.avatarUrl)
                          ? <img src={s.photoURL || s.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />
                          : getInitials(s.name)}
                      </div>
                      <div>
                        <strong className="text-sm font-bold text-slate-900 dark:text-slate-100">{s.name}</strong>
                        <div className="text-xs text-muted">{s.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="font-mono text-sm font-semibold">{s.registrationNo}</td>
                  <td className="text-sm">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{s.program}</span>
                    <div className="text-xs text-muted">Sem {s.semester} • Sec {s.section}</div>
                  </td>
                  {(isHOS || isHOD) && (
                    <td className="text-sm">
                      {s.mentorName || <span className="text-muted">Unassigned</span>}
                    </td>
                  )}
                  <td>
                    <span className={s.placementStatus === 'placed' ? 'badge badge-success' : 'badge badge-warning'}>
                      {getStatusLabel(s.placementStatus)}
                    </span>
                  </td>
                  <td>
                    <span className="badge badge-info">{getStatusLabel(s.resumeStatus)}</span>
                  </td>
                  <td className="text-xs text-muted font-medium">
                    {s.lastInteractionDate || s.lastMeetingDate
                      ? formatRelative(s.lastInteractionDate || s.lastMeetingDate)
                      : 'Never'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Toast Notification Banner */}
      {importSuccessMsg && (
        <div className="p-3 mb-4 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl flex items-center justify-between font-medium text-sm">
          <span className="flex items-center gap-2">
            <CheckCircle2 size={18} className="text-emerald-600" />
            {importSuccessMsg}
          </span>
          <button type="button" onClick={() => setImportSuccessMsg('')} className="text-emerald-700 hover:text-emerald-900 font-bold">✕</button>
        </div>
      )}

      {/* Bulk CSV / Excel Import Modal */}
      {showImportModal && (
        <div className="modal-backdrop flex-center p-4">
          <div className="modal-dialog max-w-3xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="modal-header p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Bulk Student Import (CSV / Excel)</h3>
                  <p className="text-xs text-muted">Upload student dataset to automatically create full profiles</p>
                </div>
              </div>
              <button type="button" onClick={() => { setShowImportModal(false); setParsedRecords([]); setImportFile(null); }} className="btn btn-ghost btn-icon">
                <X size={18} />
              </button>
            </div>

            <div className="modal-body p-5 overflow-y-auto flex-1 flex flex-col gap-4">
              <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center justify-between flex-wrap gap-3">
                <div className="text-xs text-blue-900">
                  <strong className="font-bold block mb-0.5">Need a formatted CSV template?</strong>
                  Download our pre-structured template containing all required & optional student fields.
                </div>
                <button type="button" className="btn btn-secondary btn-sm text-xs font-bold" onClick={downloadSampleCSVTemplate}>
                  <Download size={14} /> Download Sample CSV Template
                </button>
              </div>

              {/* Upload Dropzone */}
              <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-orange-500 transition-colors rounded-2xl p-6 text-center flex flex-col items-center justify-center gap-2 cursor-pointer bg-slate-50/50 dark:bg-slate-800/30 relative">
                <input
                  type="file"
                  accept=".csv, .xlsx, .xls"
                  onChange={handleCSVFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <div className="w-12 h-12 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center mb-1">
                  <Upload size={24} />
                </div>
                <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {importFile ? importFile.name : 'Click or Drag CSV / Excel File Here'}
                </div>
                <div className="text-xs text-muted">
                  Supports standard CSV files (.csv, .xlsx) with column headers
                </div>
              </div>

              {/* Parsed Preview Table */}
              {parsedRecords.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Parsed Records Ready for Import ({parsedRecords.length})
                    </span>
                    <span className="badge badge-success text-xs font-bold flex items-center gap-1">
                      <CheckCircle2 size={12} /> {parsedRecords.length} Valid Records
                    </span>
                  </div>

                  <div className="table-container max-h-48 overflow-y-auto border rounded-xl">
                    <table className="table text-xs w-full">
                      <thead>
                        <tr>
                          <th>Registration No</th>
                          <th>Student Name</th>
                          <th>Teacher UID</th>
                          <th>Assigned Mentor</th>
                          <th>Program</th>
                          <th>Semester</th>
                          <th>CGPA</th>
                          <th>Attendance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedRecords.map((r, idx) => (
                          <tr key={idx}>
                            <td className="font-mono font-bold">{r.registrationNo}</td>
                            <td className="font-bold">{r.name}</td>
                            <td className="font-mono text-xs font-semibold">{r.teacherUID || 'Auto'}</td>
                            <td>{r.mentorName}</td>
                            <td>{r.program}</td>
                            <td>Sem {r.semester}</td>
                            <td className="font-bold text-blue-600">{r.cgpa}</td>
                            <td className="font-bold text-emerald-600">{r.attendance}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Progress Indicator */}
              {importing && (
                <div className="flex flex-col gap-1.5 p-3 bg-orange-50 border border-orange-200 rounded-xl">
                  <div className="flex justify-between text-xs font-bold text-orange-900">
                    <span>Importing records into School Database...</span>
                    <span>{importProgress}%</span>
                  </div>
                  <div className="w-full bg-orange-200 rounded-full h-2 overflow-hidden">
                    <div className="bg-orange-600 h-2 rounded-full transition-all duration-300" style={{ width: `${importProgress}%` }}></div>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-800/50">
              <button
                type="button"
                className="btn btn-cancel text-xs font-bold"
                onClick={() => { setShowImportModal(false); setParsedRecords([]); setImportFile(null); }}
                disabled={importing}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-lpu text-xs font-bold"
                onClick={handleExecuteBulkImport}
                disabled={parsedRecords.length === 0 || importing}
              >
                {importing ? `Importing... (${importProgress}%)` : `Import ${parsedRecords.length} Records Now`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
