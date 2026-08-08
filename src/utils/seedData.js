import { db, auth } from '../config/firebase';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';

export const DEMO_PASSWORD = 'asdfghjkl';

export const SYSTEM_SCHOOLS = [
  { id: 'sch_computing_ai', name: 'School of Computing and AI', isPrimary: true },
  { id: 'sch_cse', name: 'School of CSE', isPrimary: false },
  { id: 'sch_emerging_ai', name: 'School of Emerging AI', isPrimary: false },
];

export const DEMO_USERS = [
  { email: 'sutharhitesh315@gmail.com', name: 'Hitesh Jangid', role: 'admin', uidCode: '24001', designation: 'System Super Administrator' },
  { email: 'mohit.hod@lpu.in', name: 'Dr. Mohit', role: 'hod', isAlsoMentor: true, uidCode: '24002', designation: 'Head of Department — AI/ML' },
  { email: 'piyush.mentor@lpu.in', name: 'Prof. Piyush', role: 'mentor', uidCode: '24101', designation: 'Assistant Professor — AI/ML' },
  { email: 'hiteshkumar.mentor@lpu.in', name: 'Prof. Hitesh Kumar', role: 'mentor', uidCode: '24102', designation: 'Assistant Professor — AI/ML' },
  { email: 'ravneetsingh.mentor@lpu.in', name: 'Prof. Ravneet Singh', role: 'mentor', uidCode: '24103', designation: 'Associate Professor — AI/ML' },
  { email: 'aadarsh.mentor@lpu.in', name: 'Prof. Aadarsh Gautam', role: 'mentor', uidCode: '24104', designation: 'Assistant Professor — AI/ML' },
  { email: 'rishiraj.mentor@lpu.in', name: 'Prof. Rishi Raj', role: 'mentor', uidCode: '24105', designation: 'Associate Professor — AI/ML' },
  { email: 'waqaas.mentor@lpu.in', name: 'Prof. Waqaas', role: 'mentor', uidCode: '24106', designation: 'Assistant Professor — AI/ML' },
];

const MENTORS = [
  { name: 'Prof. Piyush', email: 'piyush.mentor@lpu.in' },
  { name: 'Prof. Hitesh Kumar', email: 'hiteshkumar.mentor@lpu.in' },
  { name: 'Prof. Ravneet Singh', email: 'ravneetsingh.mentor@lpu.in' },
  { name: 'Prof. Aadarsh Gautam', email: 'aadarsh.mentor@lpu.in' },
  { name: 'Prof. Rishi Raj', email: 'rishiraj.mentor@lpu.in' },
  { name: 'Prof. Waqaas', email: 'waqaas.mentor@lpu.in' },
];

const FIRST_NAMES = ['Aarav', 'Ananya', 'Rohan', 'Sneha', 'Aditya', 'Pooja', 'Manav', 'Kavya', 'Dev', 'Isha', 'Kabir', 'Riya', 'Vihaan', 'Tanvi', 'Yash', 'Meera', 'Arjun', 'Neha', 'Siddharth', 'Bhavya'];
const LAST_NAMES = ['Sharma', 'Verma', 'Gupta', 'Patel', 'Kumar', 'Singh', 'Joshi', 'Reddy', 'Chopra', 'Malhotra', 'Rao', 'Nair', 'Bhasin', 'Mehta', 'Kaur', 'Jangid'];
const FOCUS_AREAS = ['Computer Vision & PyTorch', 'NLP & LLM Fine-Tuning', 'Deep Learning & Neural Nets', 'Reinforcement Learning', 'MLOps & Pipeline Deployment', 'Data Structures & Algorithms', 'Statistical Machine Learning', 'Autonomous Systems'];
const COMPANIES = ['Google', 'Microsoft', 'Amazon', 'TCS Research', 'Infosys AI', 'NVIDIA', 'Intel', 'Wipro Digital'];

export function generate60Students() {
  const students = [];
  let regCounter = 24501;

  MENTORS.forEach((m) => {
    for (let i = 1; i <= 10; i++) {
      const firstName = FIRST_NAMES[(students.length + i) % FIRST_NAMES.length];
      const lastName = LAST_NAMES[(students.length * 3 + i) % LAST_NAMES.length];
      const name = `${firstName} ${lastName}`;
      const regNo = String(regCounter++);
      const sem = (i % 2 === 0) ? 7 : 5;
      const cgpa = Number((6.8 + (i * 0.28) % 3.0).toFixed(2));
      const attendance = Math.min(98, 70 + (i * 3) % 28);
      const isPlaced = sem === 7 && (i % 3 === 0);
      const placementStatus = isPlaced ? 'placed' : (cgpa >= 8.0 ? 'ready' : (cgpa < 7.2 ? 'preparing' : 'higher_studies'));

      students.push({
        name,
        registrationNo: regNo,
        rollNo: String(i).padStart(2, '0'),
        email: `${firstName.toLowerCase()}.${regNo}@lpu.in`,
        phone: `+91 98${Math.floor(10000000 + Math.random() * 90000000)}`,
        program: 'B.Tech AI & ML',
        batch: '2023-2027',
        semester: sem,
        section: i <= 5 ? 'A' : 'B',
        cgpa,
        attendance,
        placementStatus,
        resumeStatus: isPlaced ? 'approved' : (cgpa >= 8.0 ? 'approved' : 'needs_update'),
        offersReceived: isPlaced ? 1 : 0,
        currentFocusArea: FOCUS_AREAS[(students.length + i) % FOCUS_AREAS.length],
        mentorName: m.name,
        mentorEmail: m.email,
        targetCompany: COMPANIES[(students.length + i) % COMPANIES.length],
      });
    }
  });

  return students;
}

export async function seedFullDatabase() {
  const deptId = 'dept_aiml';
  const deptName = 'Department of Artificial Intelligence & Machine Learning (AI/ML)';
  const schoolName = 'School of Computing and AI';
  const universityName = 'Lovely Professional University (LPU)';

  // 1. Primary Department Document
  await setDoc(doc(db, 'departments', deptId), {
    id: deptId,
    name: deptName,
    shortName: 'AI/ML',
    schoolName,
    universityName,
    studentCount: 60,
    mentorCount: 6,
    hodName: 'Dr. Mohit',
    isActive: true,
  }, { merge: true });

  // 2. Provision Users in Firestore & Auth
  const createdUsers = {};
  for (const u of DEMO_USERS) {
    let uid = `user_${u.email.replace(/[^a-zA-Z0-9]/g, '_')}`;
    try {
      const res = await createUserWithEmailAndPassword(auth, u.email, DEMO_PASSWORD);
      uid = res.user.uid;
    } catch (e) {
      try {
        const res = await signInWithEmailAndPassword(auth, u.email, DEMO_PASSWORD);
        uid = res.user.uid;
      } catch (e2) {}
    }

    const profile = {
      id: uid,
      email: u.email,
      name: u.name,
      uidCode: u.uidCode,
      designation: u.designation,
      role: u.role,
      isAlsoMentor: u.isAlsoMentor || false,
      isVerified: true,
      isActive: true,
      departmentId: deptId,
      departmentName: deptName,
      school: schoolName,
      university: universityName,
      assignedStudents: u.role === 'mentor' ? 10 : 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'users', uid), profile, { merge: true });
    createdUsers[u.email] = profile;
  }

  // 3. Provision 60 Mapped Students & Rich History Records
  const allStudents = generate60Students();
  for (const st of allStudents) {
    const studentId = `st_${st.registrationNo}`;
    const mentor = createdUsers[st.mentorEmail];

    const studentDoc = {
      ...st,
      id: studentId,
      departmentId: deptId,
      departmentName: deptName,
      schoolName,
      universityName,
      hodName: 'Dr. Mohit',
      mentorId: mentor?.id || '',
      mentorName: st.mentorName,
      isActive: true,
      lastInteractionDate: new Date(Date.now() - Math.floor(Math.random() * 8 * 24 * 60 * 60 * 1000)),
      nextFollowUpDate: new Date(Date.now() + Math.floor(Math.random() * 12 * 24 * 60 * 60 * 1000)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'students', studentId), studentDoc, { merge: true });

    // Seed Interaction Record
    await addDoc(collection(db, 'interactions'), {
      studentId,
      studentName: st.name,
      studentRegistrationNo: st.registrationNo,
      mentorId: mentor?.id || '',
      mentorName: st.mentorName,
      departmentId: deptId,
      interactionType: st.placementStatus === 'placed' ? 'Interview Feedback' : 'Resume Review',
      agendas: ['Resume Review', 'Placement Discussion'],
      observations: ['Deep Learning', 'Python'],
      rootCause: st.cgpa < 7.2 ? 'Attendance' : 'Coding Speed',
      summary: `Mentoring session conducted by ${st.mentorName}. Student is focusing on ${st.currentFocusArea}.`,
      meetingDate: new Date(),
      createdAt: serverTimestamp(),
    });

    // Seed Placement Drive Record
    await addDoc(collection(db, 'placements'), {
      studentId,
      studentName: st.name,
      mentorId: mentor?.id || '',
      departmentId: deptId,
      company: st.targetCompany,
      driveDate: new Date(),
      applied: true,
      finalResult: st.placementStatus === 'placed' ? 'offered' : (st.cgpa < 7.2 ? 'rejected' : 'pending'),
      package: st.placementStatus === 'placed' ? '12.5 LPA' : '',
      rejectionStage: st.cgpa < 7.2 ? 'Technical Round 1' : '',
      rejectionReason: st.cgpa < 7.2 ? 'Machine Learning Fundamentals' : '',
      createdAt: serverTimestamp(),
    });

    // Seed Action Center Item
    await addDoc(collection(db, 'actionItems'), {
      studentId,
      mentorId: mentor?.id || '',
      departmentId: deptId,
      task: `Submit updated PyTorch project repository & resume for ${st.currentFocusArea}`,
      status: st.placementStatus === 'placed' ? 'completed' : 'pending',
      assignedDate: new Date(),
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: serverTimestamp(),
    });

    // Seed Timeline Event
    await addDoc(collection(db, 'timeline'), {
      studentId,
      departmentId: deptId,
      eventType: 'interaction',
      eventTitle: `Mentoring Review — ${st.mentorName}`,
      eventDescription: `Discussed ${st.currentFocusArea} & ${st.targetCompany} drive`,
      eventIcon: '🤖',
      eventColor: '#6366F1',
      createdAt: serverTimestamp(),
    });
  }

  return true;
}
