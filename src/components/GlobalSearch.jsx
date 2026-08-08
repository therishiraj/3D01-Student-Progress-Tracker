import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, UserRoundSearch } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getStudentsByMentor, getStudentsBySchool, searchStudents } from '../services/hybridService';
import { getInitials } from '../utils/helpers';
import './GlobalSearch.css';

export default function GlobalSearch() {
  const { userProfile, isHOS, isHOD, departmentId } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const deferredQuery = useDeferredValue(query.trim());
  const searchRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (searchRef.current && !searchRef.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  useEffect(() => {
    if (deferredQuery.length < 2) return;
    let active = true;

    async function runSearch() {
      const scopedStudents = isHOS
        ? await getStudentsBySchool(userProfile.school)
        : isHOD ? await searchStudents(deferredQuery, departmentId) : await getStudentsByMentor(userProfile.id);
      const matches = (isHOD ? scopedStudents : scopedStudents.filter(student => {
            const value = deferredQuery.toLowerCase();
            return student.name?.toLowerCase().includes(value) || student.registrationNo?.toLowerCase().includes(value);
          })).slice(0, 8);
      if (active) setResults(matches);
    }

    runSearch().catch(() => active && setResults([]));
    return () => { active = false; };
  }, [deferredQuery, departmentId, isHOD, isHOS, userProfile.id, userProfile.school]);

  function openStudent(studentId) {
    setQuery('');
    setResults([]);
    setOpen(false);
    navigate(`/students/${studentId}`);
  }

  return (
    <div className="global-search" ref={searchRef}>
      <Search size={17} aria-hidden="true" />
      <input
        type="search"
        value={query}
        onChange={event => { setQuery(event.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={event => {
          if (event.key === 'Escape') setOpen(false);
          if (event.key === 'Enter' && results[0]) openStudent(results[0].id);
        }}
        placeholder="Find a student or registration number"
        aria-label="Search student records"
        aria-expanded={open && query.length >= 2}
      />
      <kbd>Enter</kbd>

      {open && query.length >= 2 && (
        <div className="global-search-results">
          <div className="global-search-label">Student records</div>
          {results.length ? results.map(student => (
            <button type="button" className="global-search-item-btn" key={student.id} onClick={() => openStudent(student.id)}>
              <span className="avatar avatar-sm">
                {(student.photoURL || student.avatarUrl)
                  ? <img src={student.photoURL || student.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />
                  : getInitials(student.name)}
              </span>
              <span>
                <strong>{student.name}</strong>
                <small>{student.registrationNo} · {student.program || 'Program not set'}</small>
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          )) : (
            <div className="global-search-empty">
              <UserRoundSearch size={20} /> No matching student in your scope
            </div>
          )}
        </div>
      )}
    </div>
  );
}