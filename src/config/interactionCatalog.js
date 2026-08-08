// Master catalog for SPRS "Doctor Case Sheet" Multi-Agenda Interaction System

export const INTERACTION_MODES = [
  { id: 'in_person', label: 'In-Person (Office / Cabin)', icon: 'Users' },
  { id: 'walk_in', label: 'Quick Walk-In / Corridor', icon: 'Zap' },
  { id: 'online', label: 'Online (Teams / Meet / Zoom)', icon: 'Video' },
  { id: 'phone', label: 'Phone Call / WhatsApp', icon: 'Phone' },
  { id: 'lab', label: 'Lab / Classroom Discussion', icon: 'Laptop' },
];

export const SEVERITY_LEVELS = [
  { id: 'good', label: 'On Track (Good Progress)', color: '#10B981', bg: '#D1FAE5', icon: 'CheckCircle2' },
  { id: 'needs_attention', label: 'Needs Attention (Moderate Risk)', color: '#F59E0B', bg: '#FEF3C7', icon: 'AlertTriangle' },
  { id: 'critical', label: 'Critical Alert (High Risk)', color: '#EF4444', bg: '#FEE2E2', icon: 'AlertOctagon' },
];

export const PROGRESS_TRENDS = [
  { id: 'improving', label: 'Improving', symbol: '📈', color: '#10B981' },
  { id: 'steady', label: 'Consistent / Steady', symbol: '➡️', color: '#3B82F6' },
  { id: 'lagging', label: 'Declining / Lagging', symbol: '📉', color: '#EF4444' },
];

export const AGENDA_CATEGORIES = [
  {
    id: 'placement',
    name: 'Placement & Corporate Readiness',
    shortName: 'Placement',
    color: '#3B82F6',
    bgColor: '#EFF6FF',
    iconName: 'Briefcase',
    subcategories: [
      {
        id: 'placement_drive',
        name: 'Company Drive / Application',
        observations: [
          'Applied for eligible drive — preparing for OA',
          'Not applying to active eligible drives (low intent)',
          'Resume shortlisted for initial shortlist',
          'Eligibility criteria doubt / query resolved',
          'Job offer received — reviewing CTC & terms',
        ],
        suggestedActions: [
          'Apply to 3 active campus drives before deadline',
          'Review company job description & previous questions',
          'Verify eligibility criteria with placement cell',
        ],
      },
      {
        id: 'placement_oa',
        name: 'Online Assessment (OA) Preparation',
        observations: [
          'Failed OA due to time management / test speed',
          'Aptitude section cleared, coding questions failed',
          'Struggled with complex DSA (DP/Graphs/Trees)',
          'Cleared OA successfully — moving to Technical round',
          'Compiler / environment setup issues in test',
        ],
        suggestedActions: [
          'Complete 5 timed mock online assessments',
          'Practice speed-coding for 30 minutes daily',
          'Review previous year company OA question bank',
        ],
      },
      {
        id: 'placement_technical',
        name: 'Technical Interview Round',
        observations: [
          'Strong problem solving, successfully passed Round 1',
          'Struggled with Core CS fundamentals (OS, DBMS, Networks)',
          'Unable to write clean, bug-free code on whiteboard/editor',
          'Could not explain projects with architecture depth',
          'Lack of confidence during live coding challenge',
        ],
        suggestedActions: [
          'Revise core CS subjects (OOPs, DBMS, OS, Computer Networks)',
          'Practice live coding explanations with mentor',
          'Re-architect project explanation with STAR method',
        ],
      },
      {
        id: 'placement_hr',
        name: 'HR & Managerial Round',
        observations: [
          'Weak introduction and communication delivery',
          'Lack of company knowledge and research',
          'Hesitant in situational / behavioral questions',
          'Excellent cultural fit and confident presentation',
          'Salary negotiation / relocation clarity needed',
        ],
        suggestedActions: [
          'Prepare 2-minute impactful STAR self-introduction',
          'Research company mission, leadership, and products',
          'Prepare answers for 5 standard behavioral questions',
        ],
      },
      {
        id: 'placement_resume',
        name: 'Resume Review & Quality',
        observations: [
          'Resume approved — verified and industry ready',
          'Project descriptions lack metrics and impact numbers',
          'Formatting cluttered, inconsistent font sizes',
          'Key technical skills and GitHub links missing',
          'Resume updated to Version 2 based on feedback',
        ],
        suggestedActions: [
          'Rewrite project bullets with Action Verb + Tech + Impact',
          'Add verified GitHub and live deployment URLs',
          'Submit updated PDF resume to mentor for approval',
        ],
      },
      {
        id: 'placement_strategy',
        name: 'Placement Strategy & Target Companies',
        observations: [
          'Targeting Product / Tier-1 companies (10+ LPA)',
          'Targeting Service / Core engineering roles',
          'Needs backup strategy for mass recruitment drives',
          'Strong placement readiness score (> 80%)',
        ],
        suggestedActions: [
          'Create target list of 10 Dream and 10 Core companies',
          'Align daily practice schedule with drive calendar',
        ],
      },
    ],
  },
  {
    id: 'academics',
    name: 'Academic Performance & Compliance',
    shortName: 'Academics',
    color: '#8B5CF6',
    bgColor: '#F5F3FF',
    iconName: 'GraduationCap',
    subcategories: [
      {
        id: 'academics_attendance',
        name: 'Attendance Shortage (< 75%)',
        observations: [
          'Attendance critically low (< 75%), at debarment risk',
          'Frequent absenteeism in morning classes',
          'Medical certificate submitted for authorized absence',
          'Attendance improved above 80% this month',
          'Parent contacted regarding attendance shortfall',
        ],
        suggestedActions: [
          'Maintain 90%+ attendance in next 30 days',
          'Submit medical certificate with HOD endorsement',
          'Attend mandatory remedial makeup sessions',
        ],
      },
      {
        id: 'academics_cgpa',
        name: 'CGPA & Semester Grades',
        observations: [
          'CGPA above 8.0 — eligible for all Tier-1 drives',
          'CGPA borderline (6.0 - 6.5) — risk of missing cutoffs',
          'Significant grade improvement observed in mid-term',
          'Difficulty maintaining balance between prep and exams',
        ],
        suggestedActions: [
          'Target minimum 7.5 SGPA in upcoming semester exams',
          'Allocate 2 hours daily for semester subject revision',
        ],
      },
      {
        id: 'academics_backlogs',
        name: 'Backlog Clearance & Re-appear',
        observations: [
          'Active backlog in Semester 3 — preparing for re-appear',
          'Cleared all previous backlogs successfully (0 active)',
          'Needs dedicated subject tutoring for difficult paper',
        ],
        suggestedActions: [
          'Register for upcoming backlog re-appear examination',
          'Solve previous 5 years university question papers',
          'Meet course instructor for weekly doubt clearance',
        ],
      },
      {
        id: 'academics_subjects',
        name: 'Core Subject Difficulty',
        observations: [
          'Struggling in Mathematics / Theory of Computation',
          'Facing difficulty in Data Structures lab practicals',
          'Concept clarity gained after faculty mentoring',
        ],
        suggestedActions: [
          'Attend peer study group sessions on Tuesday/Thursday',
          'Complete assigned practice problem sets',
        ],
      },
    ],
  },
  {
    id: 'skills',
    name: 'Skill Development & Coding',
    shortName: 'Skills',
    color: '#10B981',
    bgColor: '#ECFDF5',
    iconName: 'Code',
    subcategories: [
      {
        id: 'skills_dsa',
        name: 'DSA & Problem Solving (LeetCode / GFG)',
        observations: [
          'Proficient in Arrays/Strings, weak in DP and Graphs',
          'Total solved problems < 50 (Needs urgent ramp-up)',
          '100+ problems solved with consistent coding streak',
          'Struggles to calculate time and space complexity',
        ],
        suggestedActions: [
          'Solve 2 LeetCode Medium problems daily',
          'Complete curated Top 50 Interview Questions list',
          'Practice explaining time/space complexities aloud',
        ],
      },
      {
        id: 'skills_fullstack',
        name: 'Full-Stack / Web / App Development',
        observations: [
          'Strong frontend (React/HTML/CSS), basic backend understanding',
          'Full-stack MERN/Java project deployed and functional',
          'Lacking understanding of REST APIs and database schema',
          'No active GitHub commit history in the last 30 days',
        ],
        suggestedActions: [
          'Deploy full-stack project with live URL and README',
          'Commit code to GitHub daily to maintain active streak',
          'Add JWT authentication and MongoDB/PostgreSQL models',
        ],
      },
      {
        id: 'skills_aptitude',
        name: 'Aptitude & Logical Reasoning',
        observations: [
          'Aptitude test score below 60% threshold',
          'Speed good in verbal, weak in quantitative formulas',
          'Consistently scoring 80%+ in aptitude mock tests',
        ],
        suggestedActions: [
          'Attempt 3 full-length quantitative aptitude mock tests',
          'Revise shortcuts for Time & Work, Speed & Distance, Probability',
        ],
      },
      {
        id: 'skills_communication',
        name: 'Spoken English & Communication',
        observations: [
          'Hesitant in spontaneous English speech and group discussion',
          'Good vocabulary but lacks structured communication flow',
          'Confident, clear speech with good body language',
        ],
        suggestedActions: [
          'Participate in weekly campus Toastmasters / GD sessions',
          'Record 2-minute daily video speaking on technical topics',
        ],
      },
    ],
  },
  {
    id: 'projects',
    name: 'Projects & Research Innovation',
    shortName: 'Projects',
    color: '#F59E0B',
    bgColor: '#FFFBEB',
    iconName: 'FolderGit2',
    subcategories: [
      {
        id: 'projects_capstone',
        name: 'Capstone / Major / Minor Project',
        observations: [
          'Project architecture and scope clearly defined',
          'Implementation lagging behind scheduled project milestones',
          'Live working prototype demonstrable to interviewers',
          'Project documentation / SRS report pending completion',
        ],
        suggestedActions: [
          'Complete Milestone 1 and submit progress report',
          'Integrate backend database and API endpoints',
          'Prepare 10-slide PowerPoint for project evaluation',
        ],
      },
      {
        id: 'projects_hackathons',
        name: 'Hackathons & Competitions',
        observations: [
          'Participated in Smart India Hackathon / Devpost hackathon',
          'Won 1st / 2nd prize in intra-university coding contest',
          'Built innovative prototype in 24-hour sprint',
        ],
        suggestedActions: [
          'Document hackathon project with demo video link',
          'Add hackathon certificate and badge to LinkedIn/Resume',
        ],
      },
      {
        id: 'projects_research',
        name: 'Research Paper & Publications',
        observations: [
          'Research manuscript drafted for IEEE / Scopus conference',
          'Paper accepted for presentation at international conference',
          'Literature survey completed with 20+ paper citations',
        ],
        suggestedActions: [
          'Incorporate mentor review comments in paper draft',
          'Submit final camera-ready copy to conference portal',
        ],
      },
    ],
  },
  {
    id: 'internship',
    name: 'Internship & Industry Exposure',
    shortName: 'Internship',
    color: '#EC4899',
    bgColor: '#FDF2F8',
    iconName: 'Award',
    subcategories: [
      {
        id: 'internship_search',
        name: 'Internship Search & Selection',
        observations: [
          'Actively applying on LinkedIn, Internshala, and portals',
          'Received 6-month industry internship offer',
          'Needs guidance on choosing between 2 internship offers',
        ],
        suggestedActions: [
          'Submit internship offer letter for university evaluation',
          'Apply to 5 curated startup internships on AngelList/LinkedIn',
        ],
      },
      {
        id: 'internship_noc',
        name: 'University NOC & Verification',
        observations: [
          'NOC documentation submitted and approved by department',
          'Awaiting company background verification details',
          'Attendance exemption approved for full-time internship',
        ],
        suggestedActions: [
          'Submit company joining confirmation email',
          'Share weekly internship timesheet and logbook',
        ],
      },
      {
        id: 'internship_report',
        name: 'Internship Report & Evaluation',
        observations: [
          'Positive feedback received from corporate supervisor',
          'Final internship report and presentation completed',
          'Pre-Placement Offer (PPO) awarded by company',
        ],
        suggestedActions: [
          'Submit company evaluation form signed by supervisor',
          'Upload completion certificate to document repository',
        ],
      },
    ],
  },
  {
    id: 'wellbeing',
    name: 'Personal Mentoring & Guidance',
    shortName: 'Wellbeing',
    color: '#06B6D4',
    bgColor: '#ECFEFF',
    iconName: 'HeartHandshake',
    subcategories: [
      {
        id: 'wellbeing_career',
        name: 'Career Direction & Decision',
        observations: [
          'Confused between Corporate Job, GATE, or Higher Studies (MS)',
          'Clear career goal established after mentoring discussion',
          'Needs advice on selecting specialized elective courses',
        ],
        suggestedActions: [
          'Connect with department alumni working in target domain',
          'Create a 6-month prioritized preparation roadmap',
        ],
      },
      {
        id: 'wellbeing_routine',
        name: 'Discipline & Time Management',
        observations: [
          'Irregular daily schedule affecting test performance',
          'High stress / burnout from multiple simultaneous deadlines',
          'Motivated mindset and positive attitude towards improvement',
        ],
        suggestedActions: [
          'Set up daily 4-hour uninterrupted study block',
          'Schedule follow-up check-in with mentor in 7 days',
        ],
      },
    ],
  },
];

// Smart Agenda Packs: 1-Click Fast Template Loaders
export const AGENDA_PACKS = [
  {
    id: 'pack_placement_drive',
    title: 'Placement & Drive Pack',
    subtitle: 'OA Prep + Technical Round + Placement Strategy',
    icon: 'Briefcase',
    color: '#3B82F6',
    defaultInteractionType: 'Placement Discussion',
    defaultBlocks: [
      {
        category: 'placement',
        subcategory: 'placement_drive',
        status: 'needs_attention',
        observations: ['Applied for eligible drive — preparing for OA'],
        remark: 'Preparing for upcoming campus drive.',
        actions: ['Apply to 3 active campus drives before deadline', 'Review company job description & previous questions'],
      },
      {
        category: 'skills',
        subcategory: 'skills_dsa',
        status: 'needs_attention',
        observations: ['Proficient in Arrays/Strings, weak in DP and Graphs'],
        remark: 'Needs speed ramp-up in algorithmic problem solving.',
        actions: ['Solve 2 LeetCode Medium problems daily'],
      },
    ],
  },
  {
    id: 'pack_resume_profile',
    title: 'Resume & Profile Pack',
    subtitle: 'Resume Quality + Capstone Project + GitHub',
    icon: 'FileText',
    color: '#10B981',
    defaultInteractionType: 'Resume Review',
    defaultBlocks: [
      {
        category: 'placement',
        subcategory: 'placement_resume',
        status: 'needs_attention',
        observations: ['Project descriptions lack metrics and impact numbers', 'Key technical skills and GitHub links missing'],
        remark: 'Resume format requires structured bullet points.',
        actions: ['Rewrite project bullets with Action Verb + Tech + Impact', 'Submit updated PDF resume to mentor for approval'],
      },
      {
        category: 'projects',
        subcategory: 'projects_capstone',
        status: 'good',
        observations: ['Project architecture and scope clearly defined'],
        remark: 'Ensure project GitHub repository is publicly accessible.',
        actions: ['Deploy full-stack project with live URL and README'],
      },
    ],
  },
  {
    id: 'pack_academic_attendance',
    title: 'Academic & Attendance Pack',
    subtitle: 'Attendance Shortage + CGPA + Backlog Clearance',
    icon: 'GraduationCap',
    color: '#8B5CF6',
    defaultInteractionType: 'Academic Review',
    defaultBlocks: [
      {
        category: 'academics',
        subcategory: 'academics_attendance',
        status: 'critical',
        observations: ['Attendance critically low (< 75%), at debarment risk'],
        remark: 'Urgent attendance warning issued to student.',
        actions: ['Maintain 90%+ attendance in next 30 days', 'Submit medical certificate with HOD endorsement'],
      },
      {
        category: 'academics',
        subcategory: 'academics_cgpa',
        status: 'needs_attention',
        observations: ['Target minimum 7.5 SGPA in upcoming semester exams'],
        remark: 'Reviewing subject performance for upcoming mid-terms.',
        actions: ['Attend mandatory remedial makeup sessions'],
      },
    ],
  },
  {
    id: 'pack_360_comprehensive',
    title: '360° Comprehensive Review',
    subtitle: 'Placement + Academics + Skills + Well-being',
    icon: 'Compass',
    color: '#F59E0B',
    defaultInteractionType: 'General Mentoring',
    defaultBlocks: [
      {
        category: 'placement',
        subcategory: 'placement_strategy',
        status: 'needs_attention',
        observations: ['Targeting Product / Tier-1 companies (10+ LPA)'],
        remark: 'Strategic alignment for placement drive season.',
        actions: ['Create target list of 10 Dream and 10 Core companies'],
      },
      {
        category: 'academics',
        subcategory: 'academics_attendance',
        status: 'good',
        observations: ['Attendance improved above 80% this month'],
        remark: 'Good academic standing.',
        actions: [],
      },
      {
        category: 'skills',
        subcategory: 'skills_dsa',
        status: 'needs_attention',
        observations: ['Solve 2 LeetCode Medium problems daily'],
        remark: 'Focus on coding consistency.',
        actions: ['Solve 2 LeetCode Medium problems daily'],
      },
    ],
  },
  {
    id: 'pack_quick_walkin',
    title: 'Quick 30s Walk-In',
    subtitle: 'Fast single-topic corridor or desk check-in',
    icon: 'Zap',
    color: '#06B6D4',
    defaultInteractionType: 'General Mentoring',
    defaultBlocks: [
      {
        category: 'placement',
        subcategory: 'placement_drive',
        status: 'good',
        observations: ['Applied for eligible drive — preparing for OA'],
        remark: 'Brief check-in regarding recent drive application.',
        actions: ['Review company job description & previous questions'],
      },
    ],
  },
];
