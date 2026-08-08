// All dropdown options, statuses, and constants for SPRS
import { LayoutDashboard, GraduationCap, MessageSquare, Briefcase, LineChart, Users, FileText, FileBadge, Award, FolderOpen, FileCheck, FileSignature, Image as ImageIcon, File } from 'lucide-react';


export const ROLES = {
  ADMIN: 'admin',
  HOD: 'hod',
  MENTOR: 'mentor',
  STUDENT: 'student',
};

export const UNIVERSITY_HIERARCHY_DEFAULTS = {
  universityName: 'Lovely Professional University (LPU)',
  schoolName: 'School of Computing and AI',
  departmentName: 'Department of Artificial Intelligence & Machine Learning',
};

export const MEETING_AGENDAS = [
  'Resume Review',
  'Placement Discussion',
  'Interview Feedback',
  'Career Guidance',
  'Academic Discussion',
  'Internship Discussion',
  'Personal Counselling',
];

export const MEETING_OBSERVATIONS = [
  'Communication',
  'Coding',
  'Technical Knowledge',
  'Resume Quality',
  'Aptitude',
  'Attendance',
  'Confidence',
  'Projects',
  'Internship',
  'Other',
];

export const INTERACTION_TYPES = [
  'Placement Discussion',
  'Resume Review',
  'Interview Feedback',
  'Internship Discussion',
  'Academic Review',
  'Project Review',
  'Career Guidance',
  'Higher Studies',
  'Attendance Issue',
  'Personal Counselling',
  'General Mentoring',
  'Other',
];

export const MEETING_TYPES = INTERACTION_TYPES;

export const FAILURE_REASONS = [
  'Communication',
  'Coding',
  'Technical',
  'Confidence',
  'Project Explanation',
  'Aptitude',
  'Domain Knowledge',
  'Other',
];

export const REJECTION_REASONS = FAILURE_REASONS;

export const DOCUMENT_CATEGORIES = [
  { value: 'resume', label: 'Resume', icon: <FileText size={18} /> },
  { value: 'certificate', label: 'Certificates', icon: <Award size={18} /> },
  { value: 'internship_letter', label: 'Internship Letter', icon: <FileBadge size={18} /> },
  { value: 'project_docs', label: 'Project Documents', icon: <FolderOpen size={18} /> },
  { value: 'offer_letter', label: 'Offer Letter', icon: <FileCheck size={18} /> },
  { value: 'recommendation', label: 'Recommendation Letter', icon: <FileSignature size={18} /> },
  { value: 'meeting_evidence', label: 'Meeting Evidence', icon: <ImageIcon size={18} /> },
  { value: 'other', label: 'Other Documents', icon: <File size={18} /> },
];

export const DOCUMENT_TYPES = DOCUMENT_CATEGORIES;


export const ROOT_CAUSES = [
  'Communication',
  'Coding / DSA',
  'Technical Knowledge',
  'Aptitude',
  'Resume Quality',
  'English / Language',
  'Confidence',
  'Attendance',
  'Time Management',
  'Internship Gap',
  'Project Quality',
  'Career Confusion',
  'Financial Issue',
  'Medical Issue',
  'Family Issue',
  'Mental Stress',
  'No Practice',
  'None',
  'Other',
];

export const PLACEMENT_STATUS = [
  { value: 'not_started', label: 'Not Started', color: '#6B7280' },
  { value: 'preparing', label: 'Preparing', color: '#F59E0B' },
  { value: 'ready', label: 'Ready', color: '#3B82F6' },
  { value: 'placed', label: 'Placed', color: '#10B981' },
  { value: 'higher_studies', label: 'Higher Studies', color: '#8B5CF6' },
];

export const RESUME_STATUS = [
  { value: 'not_reviewed', label: 'Not Reviewed', color: '#6B7280' },
  { value: 'reviewed', label: 'Reviewed', color: '#3B82F6' },
  { value: 'needs_update', label: 'Needs Update', color: '#F59E0B' },
  { value: 'approved', label: 'Approved', color: '#10B981' },
  { value: 'final', label: 'Final', color: '#059669' },
];

export const ROUND_STATUS = [
  { value: 'pass', label: 'Pass' },
  { value: 'fail', label: 'Fail' },
  { value: 'pending', label: 'Pending' },
  { value: 'na', label: 'N/A' },
];

export const PLACEMENT_ROUNDS = [
  'Online Assessment',
  'Coding Round',
  'Technical Round 1',
  'Technical Round 2',
  'HR Round',
  'Managerial Round',
  'Group Discussion',
];

export const TASK_STATUS = [
  { value: 'pending', label: 'Pending', color: '#F59E0B' },
  { value: 'in_progress', label: 'In Progress', color: '#3B82F6' },
  { value: 'completed', label: 'Completed', color: '#10B981' },
  { value: 'not_done', label: 'Not Done', color: '#EF4444' },
];

export const TASK_PRIORITY = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const PROGRAMS = ['B.Tech', 'M.Tech', 'BCA', 'MCA', 'MBA', 'B.Sc', 'M.Sc', 'PhD'];

export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export const SECTIONS = ['A', 'B', 'C', 'D', 'E'];

export const SIDEBAR_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} />, roles: ['admin', 'school_admin', 'hod', 'mentor'] },
  { path: '/students', label: 'Students', icon: <GraduationCap size={20} />, roles: ['admin', 'school_admin', 'hod', 'mentor'] },
  { path: '/interactions', label: 'Interactions', icon: <MessageSquare size={20} />, roles: ['admin', 'school_admin', 'hod', 'mentor'] },
  { path: '/placement', label: 'Placement', icon: <Briefcase size={20} />, roles: ['admin', 'school_admin', 'hod', 'mentor'] },
  { path: '/reports', label: 'Reports', icon: <LineChart size={20} />, roles: ['admin', 'school_admin', 'hod'] },
  { path: '/settings', label: 'Administration', icon: <Users size={18} />, roles: ['admin', 'school_admin', 'hod'] },
];



