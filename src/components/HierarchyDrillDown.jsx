import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getDepartmentsBySchool, getMentorsByDepartment } from '../services/hybridService';
import { Building2, ChevronRight, School, UserCheck, Users } from 'lucide-react';
import './HierarchyDrillDown.css';

export default function HierarchyDrillDown({
  selectedDeptId,
  onSelectDept,
  selectedMentorId,
  onSelectMentor,
  studentCount = 0
}) {
  const { userProfile, isHOS, isHOD, isMentor, departmentId } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [mentors, setMentors] = useState([]);

  // Load Departments for HOS
  useEffect(() => {
    if (isHOS) {
      const school = userProfile.school || 'School of Computing and AI';
      getDepartmentsBySchool(school).then(setDepartments).catch(console.error);
    }
  }, [isHOS, userProfile.school]);

  // Load Mentors when Department is selected (or for HOD)
  const activeDeptId = isHOS ? selectedDeptId : departmentId;

  useEffect(() => {
    if (activeDeptId) {
      getMentorsByDepartment(activeDeptId)
        .then(mList => setMentors(mList.filter(u => u.role === 'mentor' || u.isAlsoMentor || u.role === 'hod')))
        .catch(console.error);
    } else {
      setMentors([]);
    }
  }, [activeDeptId]);

  return (
    <div className="hierarchy-drilldown-bar">
      <div className="drilldown-label font-bold text-xs uppercase text-muted flex items-center gap-1">
        <Users size={14} className="text-primary" /> Role Hierarchy Drill-Down:
      </div>

      <div className="drilldown-path-row">
        {/* LEVEL 1: SCHOOL (HOS VIEW) */}
        <div className="drilldown-chip school-chip">
          <School size={14} />
          <span>{userProfile.school || 'School of Computing'}</span>
        </div>

        <ChevronRight size={14} className="text-muted" />

        {/* LEVEL 2: DEPARTMENT SELECTOR */}
        <div className="drilldown-chip dept-chip">
          <Building2 size={14} />
          {isHOS ? (
            <select
              className="drilldown-select"
              value={selectedDeptId || ''}
              onChange={e => {
                onSelectDept(e.target.value);
                onSelectMentor('');
              }}
            >
              <option value="">All Departments in School</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.shortName || 'Dept'})</option>
              ))}
            </select>
          ) : (
            <span>{userProfile.departmentName || 'Department'}</span>
          )}
        </div>

        <ChevronRight size={14} className="text-muted" />

        {/* LEVEL 3: MENTOR SELECTOR */}
        <div className="drilldown-chip mentor-chip">
          <UserCheck size={14} />
          {(isHOS || isHOD) ? (
            <select
              className="drilldown-select"
              value={selectedMentorId || ''}
              onChange={e => onSelectMentor(e.target.value)}
            >
              <option value="">All Faculty Mentors</option>
              {mentors.map(m => (
                <option key={m.id} value={m.id}>{m.name} ({m.designation || 'Faculty'})</option>
              ))}
            </select>
          ) : (
            <span>Mentor: {userProfile.name}</span>
          )}
        </div>

        <ChevronRight size={14} className="text-muted" />

        {/* LEVEL 4: RESULTING STUDENTS SCOPE */}
        <div className="drilldown-chip count-chip">
          <strong className="text-primary font-mono">{studentCount}</strong>
          <span>Students in Scope</span>
        </div>
      </div>
    </div>
  );
}
