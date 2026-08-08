# SPRS — Student Progress Record System
## Complete Implementation Plan (Refined)

**One Student • One Record • Complete Progress**

---

## 1. System Identity

| Item | Value |
|------|-------|
| **Name** | Student Progress Record System (SPRS) |
| **Tagline** | One Student • One Record • Complete Progress |
| **Purpose** | Digitize the existing mentor-student process without changing how mentors work |
| **Frontend** | React 19 + Vite 8 + Vanilla CSS |
| **Backend** | Firebase (Firestore + Storage + Auth) — serverless |
| **Routing** | React Router v7 |
| **Dependencies** | `react-router-dom`, `firebase` — only 2 new packages |

---

## 2. Multi-Tenant Architecture

Each **department** is an isolated tenant. No department can see another department's data.

```mermaid
graph TD
    U["🏛 University<br>Super Admin"] --> D1["📚 CSE Department"]
    U --> D2["📚 ECE Department"]
    U --> D3["📚 MBA Department"]
    
    D1 --> HOD1["👤 HOD - CSE<br>(can also be a Mentor)"]
    D2 --> HOD2["👤 HOD - ECE"]
    D3 --> HOD3["👤 HOD - MBA"]
    
    HOD1 --> M1["👨‍🏫 Faculty Mentor 1"]
    HOD1 --> M2["👨‍🏫 Faculty Mentor 2"]
    HOD1 --> M3["👨‍🏫 Faculty Mentor 3"]
    
    HOD2 --> M4["👨‍🏫 Faculty Mentor 4"]
    HOD2 --> M5["👨‍🏫 Faculty Mentor 5"]
    
    M1 --> S1["🎓 Student A"]
    M1 --> S2["🎓 Student B"]
    M1 --> S3["🎓 Student C"]
    M2 --> S4["🎓 Student D"]
    M2 --> S5["🎓 Student E"]
    M3 --> S6["🎓 Student F"]
    
    HOD1 -.->|"HOD as Mentor"| S7["🎓 Student G"]
    HOD1 -.->|"HOD as Mentor"| S8["🎓 Student H"]
```

> [!IMPORTANT]
> **HOD can also be a Mentor.** When an HOD is assigned students, they get all mentor capabilities (create meetings, review resumes, track placement) in addition to their HOD monitoring powers. The system handles this via an `isAlsoMentor` flag on the user record.

**Hierarchy (top → down):**
```
University (Super Admin)
    └── Department
            └── HOD (manages the department)
                    ├── Faculty Mentor 1 → [Student A, Student B, Student C]
                    ├── Faculty Mentor 2 → [Student D, Student E]
                    ├── Faculty Mentor 3 → [Student F]
                    └── HOD as Mentor   → [Student G, Student H]  ← optional
```

**Isolation Rules:**
- Every Firestore document has a `departmentId` field
- Every query filters by `departmentId`
- Firestore security rules enforce tenant isolation at the database level
- Super Admin can query across all departments
- HOD can see **all data** within their department (all mentors, all students)
- HOD who is also a mentor can **create meetings / review resumes** for their own assigned students
- Faculty Mentor can see **only their assigned students**
- Student (future) can see only their own profile
- **No department can access another department's data**

---

## 3. RBAC — Role-Based Access Control

### 3.1 Role Hierarchy

```
Super Admin (University Level)
    ↓ creates departments, creates HOD accounts
HOD (Department Head)
    ↓ manages mentors, assigns students, monitors everything in department
    ↓ can ALSO act as a mentor for their own assigned students
Faculty Mentor (under HOD)
    ↓ owns meeting records, reviews resumes, tracks placement
    ↓ multiple students assigned to each mentor
Student (Read-Only, Future Phase)
    ↓ only views their own data
```

**Key Rule:** HOD is **above** all Faculty Mentors. HOD assigns which students go to which mentor. HOD monitors all mentors' activity. But HOD can optionally also be a mentor themselves with their own set of assigned students.

### 3.2 Permission Matrix

| Action | Super Admin | HOD (monitoring) | HOD (as mentor) | Faculty Mentor | Student |
|--------|:-----------:|:----------------:|:---------------:|:--------------:|:-------:|
| **University Settings** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Create Department** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Create HOD Account** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Create Mentor Account** | ✅ | ✅ | — | ❌ | ❌ |
| **Add Students** | ✅ | ✅ | — | ❌ | ❌ |
| **Assign Mentor ↔ Student** | ✅ | ✅ | — | ❌ | ❌ |
| **Create Meeting Record** | ❌ | ❌ | ✅ (own students) | ✅ (own students) | ❌ |
| **Edit Meeting Record** | ❌ | ❌ | ✅ (own) | ✅ (own) | ❌ |
| **View Meeting Records** | ✅ (all depts) | ✅ (all in dept) | ✅ (own students) | ✅ (own students) | ✅ (own) |
| **Upload Resume Photos** | ❌ | ❌ | ✅ (own students) | ✅ (own students) | ❌ |
| **Review Resume** | ❌ | ❌ | ✅ (own students) | ✅ (own students) | ❌ |
| **Add Placement Record** | ❌ | ❌ | ✅ (own students) | ✅ (own students) | ❌ |
| **View Placement Data** | ✅ (all depts) | ✅ (all in dept) | ✅ (own students) | ✅ (own students) | ✅ (own) |
| **Upload Documents** | ❌ | ❌ | ✅ (own students) | ✅ (own students) | ❌ |
| **View Documents** | ✅ (all depts) | ✅ (all in dept) | ✅ (own students) | ✅ (own students) | ✅ (own) |
| **View Reports** | ✅ (all depts) | ✅ (dept-wide) | ✅ (own report) | ✅ (own report) | ❌ |
| **View Audit Logs** | ✅ | ✅ (dept) | ❌ | ❌ | ❌ |
| **Export Data (Excel)** | ✅ | ✅ (dept) | ✅ (own) | ✅ (own) | ❌ |
| **Manage Settings** | ✅ | ✅ (dept) | ❌ | ❌ | ❌ |
| **Monitor All Mentors** | ✅ (all depts) | ✅ (dept) | ❌ | ❌ | ❌ |
| **View Mentor Activity** | ✅ (all depts) | ✅ (dept) | ❌ | ❌ | ❌ |
| **Reassign Students** | ✅ | ✅ | ❌ | ❌ | ❌ |

> [!NOTE]
> **HOD dual role:** When an HOD has `isAlsoMentor: true` and has students assigned, they see BOTH the HOD Dashboard (department monitoring) AND a "My Students" section (mentor capabilities). The system shows the HOD a combined view — department-wide monitoring at the top, and their own assigned students below.

### 3.3 Firestore Security Rules (Enforced Server-Side)

```javascript
// Every read/write validates:
// 1. User is authenticated
// 2. User's role permits the action
// 3. User's departmentId matches the document's departmentId
// 4. For mentors: document's mentorId matches the user's uid
// 5. For HOD-as-mentor: HOD can create/edit if they are the assigned mentor
```

**Helper functions:**
```
function isAuthenticated() { return request.auth != null; }
function getUserRole() { return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role; }
function getUserDepartment() { return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.departmentId; }
function isAdmin() { return getUserRole() == 'admin'; }
function isHOD() { return getUserRole() == 'hod'; }
function isMentor() { return getUserRole() == 'mentor'; }
function isHODAlsoMentor() { 
  return isHOD() && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.isAlsoMentor == true;
}
function canActAsMentor() { return isMentor() || isHODAlsoMentor(); }
```

**Example rule for meetings:**
```
match /meetings/{meetingId} {
  // Mentor OR HOD-as-mentor can create meetings for their own students
  allow create: if isAuthenticated() && canActAsMentor()
                && request.resource.data.mentorId == request.auth.uid
                && request.resource.data.departmentId == getUserDepartment();
  
  // Admin sees all, HOD sees entire department, Mentor sees own students only
  allow read: if isAuthenticated() && (
    isAdmin() ||
    (isHOD() && resource.data.departmentId == getUserDepartment()) ||
    (isMentor() && resource.data.mentorId == request.auth.uid)
  );
  
  // Only the mentor who created it can edit
  allow update: if isAuthenticated() && canActAsMentor()
                && resource.data.mentorId == request.auth.uid;
  
  allow delete: if false; // Nothing gets deleted — ever
}
```

---

## 4. Complete Firestore Database Schema

### 4.1 Collection: `universities`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `name` | string | "Lovely Professional University" |
| `shortName` | string | "LPU" |
| `logo` | string | Storage URL |
| `address` | string | Full address |
| `website` | string | URL |
| `createdAt` | timestamp | Auto |
| `updatedAt` | timestamp | Auto |

### 4.2 Collection: `departments`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `universityId` | string | FK → universities |
| `name` | string | "Computer Science & Engineering" |
| `shortName` | string | "CSE" |
| `hodId` | string | FK → users |
| `hodName` | string | Denormalized for display |
| `studentCount` | number | Auto-updated counter |
| `mentorCount` | number | Auto-updated counter |
| `isActive` | boolean | Soft delete |
| `createdAt` | timestamp | Auto |
| `updatedAt` | timestamp | Auto |

### 4.3 Collection: `users`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string | Firebase Auth UID |
| `email` | string | Login email |
| `name` | string | Full name |
| `role` | string | `admin` \| `hod` \| `mentor` |
| `isAlsoMentor` | boolean | **If `role=hod` and this is `true`, HOD also acts as a mentor with assigned students.** For `role=mentor` this is ignored. |
| `departmentId` | string | FK → departments |
| `departmentName` | string | Denormalized |
| `phone` | string | Contact number |
| `designation` | string | "Professor" / "Associate Professor" / "Assistant Professor" |
| `qualification` | string | "PhD in Computer Science" |
| `specialization` | string | "Machine Learning" |
| `photoURL` | string | Storage URL |
| `assignedStudents` | number | Counter — for mentors AND for HODs who are also mentors |
| `isActive` | boolean | Soft delete |
| `lastLogin` | timestamp | Tracked |
| `createdAt` | timestamp | Auto |
| `updatedAt` | timestamp | Auto |

> [!NOTE]
> **HOD as Mentor behavior:** When `role == 'hod'` and `isAlsoMentor == true`:
> - The HOD appears in the mentor assignment dropdown (HOD can assign students to themselves)
> - The HOD's dashboard shows BOTH department monitoring cards AND a "My Students" mentor section
> - The HOD can create meetings, review resumes, track placement for their own assigned students
> - The HOD still retains full department-wide read access to all other mentors' data

### 4.4 Collection: `students`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `departmentId` | string | FK → departments (tenant key) |
| `mentorId` | string | FK → users |
| `mentorName` | string | Denormalized |
| **Personal** | | |
| `name` | string | Full name |
| `registrationNo` | string | University reg number |
| `rollNo` | string | Class roll number |
| `email` | string | Student email |
| `phone` | string | Student phone |
| `parentName` | string | Father/Mother name |
| `parentContact` | string | Parent phone |
| `address` | string | Home address |
| `bloodGroup` | string | Dropdown |
| `hosteller` | boolean | Hostel or Day Scholar |
| `scholarship` | string | If any |
| `photoURL` | string | Storage URL |
| **Academic** | | |
| `program` | string | "B.Tech" / "M.Tech" / "MBA" |
| `batch` | string | "2023-2027" |
| `semester` | number | Current semester (1-8) |
| `section` | string | "A" / "B" / "C" |
| `cgpa` | number | Current CGPA |
| `sgpa` | number | Latest semester GPA |
| `attendance` | number | % attendance |
| `backlogs` | number | Active backlogs count |
| **Placement** | | |
| `placementStatus` | string | `not_started` \| `preparing` \| `ready` \| `placed` \| `higher_studies` |
| `dreamCompany` | string | Target company |
| `preferredDomain` | string | "Web Dev" / "ML" / "Data Science" |
| `expectedPackage` | string | "8-12 LPA" |
| `companiesEligible` | number | Counter |
| `companiesApplied` | number | Counter |
| `offersReceived` | number | Counter |
| `placedCompany` | string | Final placed company |
| `placedPackage` | string | Offered package |
| **Progress** | | |
| `totalMeetings` | number | Counter |
| `lastMeetingDate` | timestamp | Latest meeting |
| `nextMeetingDate` | timestamp | Scheduled |
| `pendingTasks` | number | Counter |
| `resumeStatus` | string | `not_reviewed` \| `reviewed` \| `needs_update` \| `approved` |
| `resumeVersion` | number | Latest version |
| `overallRemarks` | string | General mentor remarks |
| **Meta** | | |
| `isActive` | boolean | Soft delete |
| `createdAt` | timestamp | Auto |
| `updatedAt` | timestamp | Auto |

### 4.5 Collection: `meetings`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `departmentId` | string | Tenant key |
| `studentId` | string | FK → students |
| `studentName` | string | Denormalized |
| `studentRegistrationNo` | string | Denormalized |
| `mentorId` | string | FK → users |
| `mentorName` | string | Denormalized |
| `meetingNumber` | number | Sequential per student |
| `meetingDate` | timestamp | When meeting happened |
| `meetingType` | string | Dropdown (see 4.5.1) |
| `duration` | number | Minutes (optional) |
| `summary` | string | 2-3 line summary |
| `rootCause` | string | Primary issue (see 4.5.2) |
| `resumeReviewed` | boolean | Was resume reviewed? |
| `resumeStatus` | string | If reviewed: status |
| `placementDiscussed` | boolean | Was placement discussed? |
| `attachments` | array\<string\> | Storage URLs (CV photos) |
| `nextReviewDate` | timestamp | Next meeting date |
| `createdAt` | timestamp | Auto (audit) |
| `updatedAt` | timestamp | Auto |

#### 4.5.1 Meeting Types (Dropdown Options)

```
General Mentoring
Placement Review
Resume Review
Academic Review
Mock Interview
Internship Discussion
Career Guidance
Counselling
Follow-up Review
Parent Meeting
Emergency
```

#### 4.5.2 Root Cause Options (Single Select)

```
Communication
Coding / DSA
Technical Knowledge
Aptitude
Resume Quality
English / Language
Confidence
Attendance
Time Management
Internship Gap
Project Quality
Career Confusion
Financial Issue
Medical Issue
Family Issue
Mental Stress
No Practice
Other
```

### 4.6 Collection: `actionItems`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `departmentId` | string | Tenant key |
| `meetingId` | string | FK → meetings |
| `studentId` | string | FK → students |
| `mentorId` | string | FK → users |
| `task` | string | "Update Resume" / "Practice SQL" |
| `deadline` | timestamp | Due date |
| `priority` | string | `low` \| `medium` \| `high` |
| `status` | string | `pending` \| `in_progress` \| `completed` \| `not_done` |
| `mentorReview` | string | Mentor's review note |
| `reviewedAt` | timestamp | When mentor reviewed |
| `createdAt` | timestamp | Auto |
| `completedAt` | timestamp | When marked complete |

### 4.7 Collection: `placements`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `departmentId` | string | Tenant key |
| `studentId` | string | FK → students |
| `studentName` | string | Denormalized |
| `mentorId` | string | FK → users |
| `company` | string | Company name |
| `driveDate` | timestamp | When the drive happened |
| `eligible` | boolean | Was student eligible? |
| `applied` | boolean | Did student apply? |
| `notAppliedReason` | string | If not applied, why |
| `rounds` | array\<object\> | Each round's details (see below) |
| `finalResult` | string | `pending` \| `offered` \| `rejected` \| `not_applied` |
| `rejectionStage` | string | Which round failed |
| `rejectionReason` | string | Why failed (dropdown) |
| `mentorAdvice` | string | Mentor's guidance |
| `package` | string | If offered, CTC |
| `offerDate` | timestamp | When offer received |
| `offerAccepted` | boolean | Did student accept? |
| `evidenceURL` | string | Storage URL (email screenshot) |
| `createdAt` | timestamp | Auto |
| `updatedAt` | timestamp | Auto |

**Rounds sub-array structure:**
```json
{
  "roundName": "OA | Coding | Technical 1 | Technical 2 | HR | Managerial | Group Discussion",
  "status": "pass | fail | pending | na",
  "date": "timestamp",
  "feedback": "string (optional)",
  "reason": "string (if failed)"
}
```

### 4.8 Collection: `resumeVersions`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `departmentId` | string | Tenant key |
| `studentId` | string | FK → students |
| `mentorId` | string | FK → users |
| `version` | number | 1, 2, 3... sequential |
| `photos` | array\<string\> | Storage URLs (phone photos of marked CV) |
| `status` | string | `not_reviewed` \| `reviewed` \| `needs_update` \| `approved` \| `final` |
| `mentorRemarks` | string | Overall review |
| `sectionRemarks` | array\<object\> | Per-section feedback (see below) |
| `uploadedBy` | string | Who uploaded |
| `createdAt` | timestamp | Auto |

**Section remarks sub-array:**
```json
{
  "section": "Projects | Skills | Objective | Experience | Education | Formatting | Grammar",
  "remark": "string",
  "rating": "good | needs_work | poor"
}
```

### 4.9 Collection: `documents`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `departmentId` | string | Tenant key |
| `studentId` | string | FK → students |
| `mentorId` | string | FK → users (uploader) |
| `type` | string | `resume` \| `certificate` \| `internship` \| `offer_letter` \| `meeting_photo` \| `recommendation` \| `transcript` \| `medical` \| `nptel` \| `coursera` \| `hackathon` \| `other` |
| `title` | string | Document title |
| `description` | string | Optional notes |
| `fileURL` | string | Firebase Storage URL |
| `fileName` | string | Original filename |
| `fileSize` | number | Bytes |
| `fileType` | string | MIME type |
| `isVerified` | boolean | Mentor verified? |
| `verifiedBy` | string | FK → users |
| `verifiedAt` | timestamp | When verified |
| `createdAt` | timestamp | Auto |

### 4.10 Collection: `timeline`

Auto-generated from other collections. Every significant event creates a timeline entry.

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `departmentId` | string | Tenant key |
| `studentId` | string | FK → students |
| `eventType` | string | `admission` \| `mentor_assigned` \| `meeting` \| `resume_upload` \| `resume_reviewed` \| `resume_approved` \| `placement_applied` \| `placement_rejected` \| `placement_offered` \| `task_completed` \| `document_uploaded` \| `milestone` |
| `eventTitle` | string | "Meeting #5 — Resume Review" |
| `eventDescription` | string | Short auto-generated description |
| `eventIcon` | string | Emoji or icon identifier |
| `eventColor` | string | CSS color for timeline dot |
| `referenceCollection` | string | "meetings" / "placements" etc. |
| `referenceId` | string | ID of the source document |
| `createdBy` | string | FK → users |
| `createdAt` | timestamp | Auto |

### 4.11 Collection: `auditLogs`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `departmentId` | string | Tenant key |
| `userId` | string | Who performed action |
| `userName` | string | Denormalized |
| `userRole` | string | Role at time of action |
| `action` | string | `created` \| `updated` \| `deleted` \| `uploaded` \| `reviewed` \| `approved` \| `login` \| `logout` |
| `targetCollection` | string | Which collection |
| `targetId` | string | Which document |
| `targetLabel` | string | Human-readable (e.g., "Meeting #5 for Rahul Sharma") |
| `details` | string | What changed |
| `ipAddress` | string | Optional |
| `createdAt` | timestamp | Auto |

### 4.12 Collection: `notifications`

| Field | Type | Description |
|-------|------|-------------|
| `id` | string (auto) | Document ID |
| `departmentId` | string | Tenant key |
| `userId` | string | Recipient |
| `type` | string | `meeting_tomorrow` \| `resume_pending` \| `follow_up_due` \| `student_missed_meeting` \| `task_overdue` \| `new_assignment` |
| `title` | string | "Meeting Tomorrow — Rahul Sharma" |
| `message` | string | Detail |
| `referenceCollection` | string | Link to source |
| `referenceId` | string | Source document ID |
| `isRead` | boolean | Read status |
| `createdAt` | timestamp | Auto |

---

## 5. Firebase Storage Structure

```
/universities/{universityId}/
  └── logo.png

/departments/{departmentId}/
  └── students/{studentId}/
      ├── profile/
      │   └── photo.jpg                    ← Student photo
      ├── resumes/
      │   ├── v1/
      │   │   ├── page1.jpg                ← Phone photo of marked CV page 1
      │   │   ├── page2.jpg                ← Phone photo of marked CV page 2
      │   │   └── page3.jpg                ← Additional pages
      │   ├── v2/
      │   │   ├── page1.jpg
      │   │   └── page2.jpg
      │   └── v3/
      │       └── page1.jpg
      ├── certificates/
      │   ├── nptel_python.pdf
      │   ├── coursera_ml.pdf
      │   └── hackathon_winner.jpg
      ├── meetings/
      │   ├── meeting_001_photo1.jpg       ← Meeting evidence
      │   └── meeting_002_photo1.jpg
      ├── internship/
      │   ├── offer_letter.pdf
      │   └── completion_certificate.pdf
      ├── placement/
      │   ├── tcs_offer.pdf
      │   └── interview_email.jpg
      └── other/
          └── recommendation_letter.pdf
```

**Upload Rules:**
- Max file size: 5MB per file
- Allowed types: `.jpg`, `.jpeg`, `.png`, `.pdf`, `.doc`, `.docx`
- Files are auto-named with timestamps to avoid conflicts
- Mentor's `uid` is stored as metadata for audit

---

## 6. Complete File Structure

```
src/
├── main.jsx
├── App.jsx
├── index.css                           ← Complete design system
│
├── config/
│   ├── firebase.js                     ← Firebase init (Firestore + Storage + Auth)
│   └── constants.js                    ← All dropdowns, statuses, meeting types, root causes
│
├── contexts/
│   ├── AuthContext.jsx                 ← Auth state + user role + department
│   └── AppContext.jsx                  ← Global app state (sidebar open, theme, etc.)
│
├── hooks/
│   ├── useAuth.js                      ← Login, logout, current user
│   ├── useFirestore.js                 ← Generic CRUD: add, update, query, realtime listen
│   ├── useStorage.js                   ← Upload file, get URL, delete file
│   ├── useStudents.js                  ← Student-specific queries (with tenant filter)
│   ├── useMeetings.js                  ← Meeting-specific queries
│   ├── usePlacements.js               ← Placement-specific queries
│   ├── useTimeline.js                  ← Timeline auto-generation
│   ├── useNotifications.js            ← Notification queries
│   └── useAuditLog.js                 ← Auto-log every mutation
│
├── services/
│   ├── studentService.js              ← Business logic: add student, update counters
│   ├── meetingService.js              ← Create meeting + auto-create timeline + update student
│   ├── placementService.js            ← Add placement + update student counters
│   ├── resumeService.js               ← Upload version + update student status
│   ├── documentService.js             ← Upload + categorize documents
│   ├── reportService.js               ← Aggregate queries for reports
│   └── exportService.js               ← Generate Excel/CSV exports
│
├── components/
│   ├── layout/
│   │   ├── Layout.jsx                 ← Shell: sidebar + topbar + content
│   │   ├── Sidebar.jsx                ← Navigation (role-aware)
│   │   ├── Topbar.jsx                 ← Search + notifications + user menu
│   │   └── MobileNav.jsx             ← Bottom nav for mobile
│   │
│   ├── ui/
│   │   ├── Card.jsx                   ← Dashboard stat card
│   │   ├── GlassCard.jsx             ← Glassmorphism variant
│   │   ├── Modal.jsx                  ← Reusable modal with backdrop
│   │   ├── ConfirmDialog.jsx          ← Confirm action dialog
│   │   ├── Badge.jsx                  ← Status badges (colored)
│   │   ├── Avatar.jsx                 ← User/student avatar
│   │   ├── Timeline.jsx              ← Vertical timeline component
│   │   ├── FileUpload.jsx            ← Drag-drop + camera upload
│   │   ├── ImageGallery.jsx          ← View uploaded photos in lightbox
│   │   ├── SearchBar.jsx             ← Global student search
│   │   ├── FilterBar.jsx             ← List filters (batch, semester, status)
│   │   ├── DataTable.jsx             ← Sortable, filterable table
│   │   ├── EmptyState.jsx            ← Illustration for empty lists
│   │   ├── LoadingSpinner.jsx        ← Full-page and inline loading
│   │   ├── Tabs.jsx                   ← Tab navigation component
│   │   ├── Dropdown.jsx              ← Custom styled dropdown
│   │   ├── DatePicker.jsx            ← Date input component
│   │   ├── ProgressBar.jsx           ← Progress indicator
│   │   ├── StarRating.jsx            ← Root cause frequency display
│   │   ├── Toast.jsx                 ← Success/error notifications
│   │   └── Pagination.jsx            ← List pagination
│   │
│   ├── common/
│   │   ├── ProtectedRoute.jsx        ← Role-based route guard
│   │   ├── TenantGuard.jsx           ← Ensures departmentId match
│   │   ├── NotificationBell.jsx      ← Topbar notification dropdown
│   │   └── BreadcrumbTrail.jsx       ← Page breadcrumbs
│   │
│   └── features/
│       ├── StudentSummaryCard.jsx     ← Compact student card for lists
│       ├── MeetingCard.jsx            ← Meeting summary card
│       ├── PlacementRow.jsx           ← Single company placement row
│       ├── ResumeVersionCard.jsx      ← Resume version with photos
│       ├── ActionItemRow.jsx          ← Task with checkbox
│       ├── RootCauseSummary.jsx       ← Frequency chart of root causes
│       ├── QuickMeetingForm.jsx       ← Inline quick meeting form
│       └── StudentQuickSearch.jsx     ← Autocomplete student search
│
├── pages/
│   ├── auth/
│   │   └── LoginPage.jsx
│   │
│   ├── dashboard/
│   │   ├── DashboardPage.jsx          ← Route handler (renders role-specific)
│   │   ├── AdminDashboard.jsx
│   │   ├── HODDashboard.jsx
│   │   └── MentorDashboard.jsx
│   │
│   ├── students/
│   │   ├── StudentListPage.jsx
│   │   ├── StudentProfilePage.jsx     ← The BIG page — all tabs
│   │   ├── AddStudentPage.jsx
│   │   └── EditStudentPage.jsx
│   │
│   ├── meetings/
│   │   ├── MeetingListPage.jsx
│   │   ├── NewMeetingPage.jsx         ← 30-second form
│   │   └── MeetingDetailPage.jsx
│   │
│   ├── placement/
│   │   ├── PlacementListPage.jsx      ← All students' placement overview
│   │   ├── StudentPlacementPage.jsx   ← One student's company-wise tracker
│   │   └── AddPlacementPage.jsx
│   │
│   ├── resume/
│   │   ├── ResumeListPage.jsx         ← All students' resume status
│   │   ├── ResumeTimelinePage.jsx     ← One student's version history
│   │   └── ResumeReviewPage.jsx       ← Upload + review form
│   │
│   ├── documents/
│   │   └── DocumentsPage.jsx          ← Upload + categorized document list
│   │
│   ├── reports/
│   │   ├── ReportsPage.jsx            ← Report selector
│   │   ├── MentorReportPage.jsx
│   │   ├── HODReportPage.jsx
│   │   └── PlacementReportPage.jsx
│   │
│   ├── settings/
│   │   ├── SettingsPage.jsx           ← Route handler
│   │   ├── DepartmentSettings.jsx
│   │   ├── UserManagement.jsx         ← Add/edit mentors, HODs
│   │   ├── MentorAssignment.jsx       ← Assign students to mentors
│   │   └── AuditLogPage.jsx
│   │
│   └── errors/
│       ├── NotFoundPage.jsx
│       └── UnauthorizedPage.jsx
│
└── utils/
    ├── helpers.js                      ← Date formatting, score calc, name initials
    ├── validators.js                   ← Form validation functions
    └── exportUtils.js                  ← Excel/CSV generation utilities
```

---

## 7. Page-by-Page Detailed Specifications

### 7.1 Login Page

**URL:** `/login`

**Layout:** Full-screen, centered card. University branding at top.

**Fields:**
| Field | Type | Validation |
|-------|------|------------|
| Email | text input | Required, valid email |
| Password | password input | Required, min 6 chars |

**Behavior:**
1. User enters credentials → Firebase Auth `signInWithEmailAndPassword`
2. On success → fetch user document from `users` collection
3. Extract `role` and `departmentId`
4. Store in AuthContext
5. Redirect to Dashboard based on role
6. On failure → show error toast ("Invalid credentials")
7. Log `login` action to auditLogs

**Design:**
- Dark gradient background (indigo → purple)
- Frosted glass login card
- SPRS logo + tagline above form
- Subtle floating animation on the card
- "Remember me" checkbox
- Loading spinner on submit button

---

### 7.2 Dashboard Page

**URL:** `/dashboard`

Renders a different dashboard based on `user.role`:

---

#### 7.2.1 Mentor Dashboard

**What mentors see immediately upon login.**

**KPI Cards (Top Row):**

| Card | Value | Click Action |
|------|-------|-------------|
| 👥 Assigned Students | Count | → Student List (filtered to mine) |
| 📅 Today's Meetings | Count | → Meeting List (today) |
| ⏳ Pending Records | Count of meetings without records | → Meeting List (pending) |
| 📄 Pending Resume Reviews | Count | → Resume List (pending) |
| ⚠️ Students Needing Follow-up | Count (overdue tasks) | → Student List (needs attention) |
| ✅ Placed Students | Count | → Student List (placed) |

**Section: Today's Schedule**
- List of students with meetings today
- Each row: Student Photo, Name, Reg No, Meeting Type, Time
- Quick action button: "Start Meeting" → opens NewMeetingPage

**Section: Recent Activity**
- Last 10 actions: "You reviewed Rahul's resume", "Meeting with Priya completed"
- Timestamp for each

**Section: Pending Action Items**
- Tasks that are overdue across all students
- Each: Student Name, Task, Deadline (red if overdue), Status

---

#### 7.2.2 HOD Dashboard

**What HOD sees — department-wide overview.**

**KPI Cards (Top Row):**

| Card | Value | Click Action |
|------|-------|-------------|
| 🎓 Total Students | Count | → Student List |
| 📊 Meetings Completed | % this month | → Meeting List |
| 📄 Resume Pending | Count not reviewed | → Resume List |
| 🎯 Placement Ready | Count | → Placement List |
| 💼 Offers Received | Count | → Placement List (offered) |
| ⚠️ Students At Risk | Count (no meeting in 30+ days) | → Student List (at risk) |

**Section: Mentor Activity**
- Table: Mentor Name | Students | Meetings This Month | Pending Reviews | Last Active
- Color-coded: Green (active), Yellow (moderate), Red (inactive)
- Click mentor → filter to their students

**Section: Students Without Recent Meeting**
- Students who haven't met mentor in 30+ days
- Shows: Student, Mentor, Last Meeting Date, Days Since

**Section: Placement Overview**
- Pie chart or bar: Not Started / Preparing / Ready / Placed
- Top rejection reasons across department

---

#### 7.2.3 Admin Dashboard

**University-wide overview.**

**KPI Cards:**
| Card | Value |
|------|-------|
| 🏛 Departments | Count |
| 👨‍🏫 Mentors | Count |
| 🎓 Students | Count |
| 📅 Meetings This Month | Count |
| 💼 Placement Rate | % |

**Section: Department-wise Summary**
- Table: Department | Students | Meetings % | Placement % | Resume Reviewed %
- Click department → HOD Dashboard view for that dept

**Section: Recent System Activity**
- Audit log stream (last 20 entries)

---

### 7.3 Student List Page

**URL:** `/students`

**Visible to:** Admin (all), HOD (department), Mentor (assigned only)

**Top Bar:**
- Search input (by name, reg no, roll no)
- Filters: Batch | Semester | Section | Placement Status | Resume Status | Mentor
- Sort: Name | CGPA | Attendance | Last Meeting
- View toggle: Grid (cards) / Table (list)
- Button: "+ Add Student" (HOD/Admin only)

**Student Card (Grid View):**
```
┌─────────────────────────────────┐
│  [Photo]  Rahul Sharma          │
│           12345678              │
│           Sem 7 • Sec A         │
│  ─────────────────────────────  │
│  CGPA: 8.45    Attendance: 87%  │
│  Placement: 🟢 Ready            │
│  Resume: 📄 V4 - Approved       │
│  Mentor: Dr. Sharma             │
│  Last Meeting: 15 Jul           │
│  Tasks: 3 pending               │
│  ─────────────────────────────  │
│  [View Profile]  [New Meeting]  │
└─────────────────────────────────┘
```

**Table View:**
| Photo | Name | Reg No | Sem | CGPA | Attendance | Placement | Resume | Mentor | Last Meeting | Actions |
|-------|------|--------|-----|------|------------|-----------|--------|--------|-------------|---------|

**Empty State:** Illustration + "No students found. Add your first student."

---

### 7.4 Student Profile Page (THE MOST IMPORTANT PAGE)

**URL:** `/students/:studentId`

**Visible to:** Admin (all), HOD (department), Mentor (assigned only)

This is the **ONE PAGE** where everything about a student is accessible. It has a header + tab navigation.

**Header Section:**
```
┌──────────────────────────────────────────────────────┐
│  [Photo]   Rahul Sharma                              │
│            Reg: 12345678 • Roll: CSE-42              │
│            B.Tech CSE • Batch 2023-27 • Sem 7 • Sec A│
│  ─────────────────────────────────────────────────── │
│  CGPA        Attendance    Placement     Resume      │
│  8.45        87%           🟢 Ready      📄 V4 Approved│
│  ─────────────────────────────────────────────────── │
│  Mentor: Dr. Sharma  │  Last Meeting: 15 Jul         │
│  Next Meeting: 15 Aug │  Pending Tasks: 3             │
│  ─────────────────────────────────────────────────── │
│  [ + New Meeting ]  [ + Add Placement ]  [ Upload ]  │
└──────────────────────────────────────────────────────┘
```

**Tabs:**

#### Tab 1: Overview
- Student summary card (above)
- Root Cause Summary: frequency chart showing recurring issues
  - Communication ★★★★★ (5 meetings)
  - Coding ★★★ (3 meetings)
  - Resume ★★ (2 meetings)
- Quick Stats: Companies Applied, Offers, Resume Versions, Total Meetings
- Recent Activity feed (last 5 events)

#### Tab 2: Meetings
- Chronological list of all meetings
- Each meeting card shows:
  - Meeting #, Date, Type, Duration
  - Summary (2-3 lines)
  - Root Cause badge
  - Action Items (with completion status)
  - Attached photos (thumbnails, click to expand)
  - Timestamp: "Recorded by Dr. Sharma at 11:32 AM"
- Button: "+ New Meeting"
- Filter by: Meeting Type | Date Range

#### Tab 3: Placement
- Company-wise placement tracker table:
  
  | Company | Applied | OA | Technical | HR | Result |
  |---------|---------|-----|-----------|-----|--------|
  | TCS | ✅ | ✅ Pass | ✅ Pass | ❌ Fail | Rejected |
  | Infosys | ✅ | ✅ Pass | ❌ Fail | — | Rejected |
  | Accenture | ❌ | — | — | — | Not Applied |

- Click any company row → expands to show:
  - Round-by-round detail
  - Rejection reason
  - Mentor advice
  - Evidence (email screenshot)
- Summary stats: Eligible: 32 | Applied: 21 | OA Passed: 12 | Offers: 1
- Failure Analytics: Most failed at Technical (7), then OA (5), then HR (3)
- Button: "+ Add Company"

#### Tab 4: Resume
- Resume version timeline (vertical):
  ```
  Resume V1 — 10 Jan 2026
    📷 3 Photos attached
    Status: Needs Update
    Remarks: "Improve projects section, remove MS Office"
    ↓
  Resume V2 — 15 Feb 2026
    📷 2 Photos attached
    Status: Reviewed
    Remarks: "Better, but formatting needs work"
    ↓
  Resume V3 — 20 Mar 2026
    📷 2 Photos attached
    Status: Approved ✅
    Remarks: "Good to go for placement"
    ↓
  Final Resume — 10 Apr 2026
    Status: Placed Resume
  ```
- Click any version → shows full-size photos in gallery
- Button: "+ Upload New Version"

#### Tab 5: Tasks (Action Items)
- All action items from all meetings, in one list
- Each item: Task | Meeting # | Deadline | Status (checkbox) | Mentor Review
- Filter: All | Pending | Completed | Overdue
- Overdue items highlighted in red
- Mentor can mark completed/not done from here

#### Tab 6: Documents
- Categorized document grid:
  - 📄 Resume (3 files)
  - 📜 Certificates (5 files)
  - 💼 Internship (2 files)
  - 📋 Offer Letters (1 file)
  - 📷 Meeting Photos (12 files)
  - 📁 Other (2 files)
- Click category → expands to show files with thumbnails
- Upload button in each category
- Each file: thumbnail, name, upload date, uploaded by, verified badge

#### Tab 7: Timeline
- **The story of the student.** Chronological vertical timeline:
  ```
  🟢 Aug 2023 — Admission
  🔵 Sep 2023 — Mentor Assigned: Dr. Sharma
  📅 Oct 2023 — Meeting #1: General Mentoring
  📄 Oct 2023 — Resume V1 Uploaded
  📝 Oct 2023 — Resume Reviewed: Needs Improvement
  📅 Nov 2023 — Meeting #2: Resume Review
  📄 Nov 2023 — Resume V2 Uploaded
  ✅ Nov 2023 — Resume Approved
  📅 Dec 2023 — Meeting #3: Placement Review
  💼 Jan 2024 — Applied to TCS
  ❌ Jan 2024 — TCS: Rejected in Technical Round
  📅 Feb 2024 — Meeting #4: Follow-up
  ✅ Feb 2024 — Task Completed: DSA Practice
  💼 Mar 2024 — Applied to Infosys
  🎉 Mar 2024 — Infosys: OFFER RECEIVED! 🎉
  ```
- Each event is color-coded by type
- Click any event → navigates to the full detail (meeting, placement, etc.)
- Auto-generated from all other collections

---

### 7.5 New Meeting Page (30-Second Rule)

**URL:** `/students/:studentId/meetings/new`

**Design:** Clean, minimal form. Maximum 5 required fields.

**Pre-filled (auto):**
- Meeting Date: Today
- Mentor: Current user
- Student: From URL param (shows name + photo)
- Meeting Number: Auto-incremented

**Fields:**

| # | Field | Type | Required | Notes |
|---|-------|------|----------|-------|
| 1 | Meeting Type | Dropdown | ✅ | 11 options (see 4.5.1) |
| 2 | Summary | Textarea | ✅ | Placeholder: "2-3 lines about what was discussed" |
| 3 | Root Cause | Dropdown | ✅ | 18 options (see 4.5.2), "None" option available |
| 4 | Resume Reviewed? | Toggle | ❌ | If yes → shows resume status dropdown |
| 5 | Placement Discussed? | Toggle | ❌ | Informational flag |
| 6 | Next Meeting Date | Date picker | ❌ | Suggested: 30 days from today |
| 7 | Upload Photos | File upload | ❌ | Multiple, drag-drop or camera |
| 8 | Action Items | Quick-add list | ❌ | Text + deadline for each |

**Action Items Quick-Add:**
```
┌─────────────────────────────────────────┐
│  Task: [__Update Resume__________]      │
│  Deadline: [__20 Jul__]  Priority: [▼]  │
│  [+ Add Another Task]                   │
│                                         │
│  ☐ Update Resume — Due: 20 Jul          │
│  ☐ Practice SQL — Due: 25 Jul           │
│  ☐ Apply for TCS — Due: 30 Jul          │
└─────────────────────────────────────────┘
```

**On Save:**
1. Create `meetings` document
2. Create `actionItems` documents (one per task)
3. Create `timeline` entry: "Meeting #N — {meetingType}"
4. Update `students` document: `totalMeetings++`, `lastMeetingDate`, `nextMeetingDate`
5. If resume reviewed → create/update `resumeVersions`
6. Create `auditLog` entry
7. Show success toast
8. Redirect to MeetingDetailPage

---

### 7.6 Meeting List Page

**URL:** `/meetings`

**Visible to:** Admin (all), HOD (department), Mentor (own students)

**Filters:**
- Student (search/dropdown)
- Meeting Type
- Date Range (from → to)
- Root Cause
- Has Attachments (yes/no)

**List view:** Cards or table, each showing:
- Student name + photo
- Meeting #, Date, Type
- Summary (truncated)
- Root Cause badge
- Action items count (completed/total)
- Attachment count
- Click → MeetingDetailPage

---

### 7.7 Meeting Detail Page

**URL:** `/meetings/:meetingId`

**Full meeting record with:**
- Header: Student info + Meeting # + Date + Type + Duration
- Summary section
- Root Cause badge
- Resume review status (if applicable)
- Photo gallery (full-size view of uploaded CV photos)
- Action Items list with status checkboxes
- Next meeting date
- Audit info: "Recorded by Dr. Sharma on 15 Jul 2026 at 11:32 AM"
- Edit button (mentor only, own meetings only)

---

### 7.8 Placement List Page

**URL:** `/placement`

**Visible to:** Admin (all), HOD (department), Mentor (own students)

**View Options:**

**View 1: Student-wise** (default)
| Student | Eligible | Applied | OA Passed | Technical | HR | Offers | Status |
|---------|----------|---------|-----------|-----------|-----|--------|--------|
| Rahul | 32 | 21 | 12 | 6 | 3 | 1 | Placed |
| Priya | 28 | 15 | 8 | 4 | 2 | 0 | Preparing |

Click student → StudentPlacementPage

**View 2: Company-wise**
| Company | Eligible Students | Applied | OA Passed | Selected | Offered |
|---------|------------------|---------|-----------|----------|---------|

**View 3: Summary Stats**
- Total Eligible: 420
- Applied: 310
- Not Applied: 110
- OA Cleared: 180
- Technical Cleared: 95
- HR Cleared: 60
- Offers: 45
- Rejection breakdown by round (bar chart)
- Top rejection reasons (frequency table)

**Filters:** Batch | Semester | Mentor | Status | Company

---

### 7.9 Resume List Page

**URL:** `/resume`

**Visible to:** HOD (department), Mentor (own students)

**Table:**
| Student | Latest Version | Status | Last Reviewed | Mentor | Action |
|---------|---------------|--------|---------------|--------|--------|
| Rahul | V4 | ✅ Approved | 15 Jul | Dr. Sharma | View |
| Priya | V2 | 🟡 Needs Update | 10 Jul | Dr. Gupta | Review |
| Amit | V1 | 🔴 Not Reviewed | — | Dr. Sharma | Review |

**Filters:** Status (All | Not Reviewed | Needs Update | Approved) | Mentor

---

### 7.10 Documents Page

**URL:** `/students/:studentId/documents` (also embedded as tab in StudentProfile)

**Layout:** Category grid with upload zones

**Categories with counts:**
```
📄 Resume          (3)    📜 Certificates    (5)
💼 Internship      (2)    📋 Offer Letters   (1)
📷 Meeting Photos  (12)   🎓 NPTEL/Coursera  (3)
🏆 Hackathon       (1)    📁 Other           (2)
```

Click category → expands file list with:
- Thumbnail (for images) or file icon (for PDFs)
- File name, size, upload date
- Uploaded by (mentor name)
- Verified badge (✅ if mentor verified)
- Download button

**Upload:** Drag-drop zone or "+ Upload" button. Select category before upload.

---

### 7.11 Reports Page

**URL:** `/reports`

**Visible to:** Admin (all), HOD (department), Mentor (own report)

#### Mentor Report
- My Students count
- Meetings conducted (this month / total)
- Pending meetings
- Resume review status for each student
- Placement status for each student
- Pending action items
- **Export as Excel** button

#### HOD Report
- Department-wide students count
- Meeting Completion % (target: 100%)
- Resume Review % (how many reviewed)
- Placement Ready % 
- Offers Received
- Students Without Meeting (30+ days)
- Mentor Activity comparison table
- Root Cause distribution across department
- Failure round distribution across department
- **Export as Excel** button

#### Placement Report
- Company-wise success/failure table
- Round-wise rejection breakdown
- Top 10 rejection reasons
- Student-wise placement journey summary
- **Export as Excel** button

---

### 7.12 Settings Page

**URL:** `/settings`

**Visible to:** Admin (full), HOD (department settings)

#### Department Settings (HOD)
- Edit department name, short name
- Academic session management

#### User Management (HOD/Admin)
- Add Mentor: Name, Email, Phone, Designation
  - Creates Firebase Auth account + user document
- Edit Mentor details
- Deactivate Mentor (soft delete)
- List all mentors with their student counts

#### Mentor-Student Assignment (HOD/Admin)
- Left panel: Mentors with current student count
- Right panel: Unassigned students
- Drag-drop or select to assign
- Bulk assign option
- View current assignments

#### Add Students (HOD/Admin)
- Single student form (all fields from 4.4)
- **Bulk Import:** Upload CSV/Excel with student data
  - Template download available
  - Preview before import
  - Validation report

#### Audit Logs (HOD/Admin)
- Filterable log: User | Action | Target | Date
- Shows who did what, when
- Cannot be deleted

---

## 8. Data Flow & Integration Points

### 8.1 How Data Connects

```mermaid
graph LR
    M["New Meeting Created"] --> T["Timeline Entry Auto-Created"]
    M --> AI["Action Items Created"]
    M --> SU["Student Record Updated<br>(lastMeeting, nextMeeting, totalMeetings)"]
    M --> AL["Audit Log Entry"]
    
    RV["Resume Uploaded"] --> T
    RV --> SD["Student resumeStatus Updated"]
    RV --> AL
    
    P["Placement Added"] --> T
    P --> SC["Student Counters Updated<br>(companiesApplied, offersReceived)"]
    P --> AL
    
    AI2["Task Completed"] --> T
    AI2 --> SP["Student pendingTasks Updated"]
    AI2 --> AL
    
    D["Document Uploaded"] --> T
    D --> AL
```

### 8.2 The Meeting → Everything Chain

When a mentor saves a meeting, **6 things happen automatically:**

1. **`meetings` collection** → new document created
2. **`actionItems` collection** → one document per task
3. **`timeline` collection** → new event: "Meeting #N — {type}"
4. **`students` document** → update `totalMeetings`, `lastMeetingDate`, `nextMeetingDate`, `pendingTasks`
5. **`auditLogs` collection** → "Dr. Sharma created Meeting #5 for Rahul Sharma"
6. **`notifications` collection** → if HOD has alerts enabled

### 8.3 HOD Data Visibility

HOD never enters data. HOD only **monitors**.

```
HOD Dashboard
  ├── Real-time student count (query students where departmentId == myDept)
  ├── Meeting completion % (query meetings this month / expected meetings)
  ├── Resume pending (query students where resumeStatus != 'approved')
  ├── Placement ready (query students where placementStatus == 'ready')
  ├── Students at risk (query students where lastMeetingDate < 30 days ago)
  └── Mentor activity (query meetings grouped by mentorId this month)
```

Every number is a **live query** — no manual aggregation needed.

### 8.4 Root Cause Intelligence

No AI needed. Just counting.

```
For each student:
  → Query all meetings where studentId == this student
  → Count rootCause values
  → Display as frequency: Communication (5), Coding (3), Resume (2)

For department (HOD):
  → Query all meetings where departmentId == myDept
  → Count rootCause values across all students
  → Shows department-wide pattern: "45% of issues are Communication"
```

---

## 9. UI Design System (index.css)

### 9.1 Color Palette

```css
/* Primary */
--primary-50: #EEF2FF;    --primary-100: #E0E7FF;
--primary-200: #C7D2FE;   --primary-300: #A5B4FC;
--primary-400: #818CF8;   --primary-500: #6366F1;  /* Main */
--primary-600: #4F46E5;   --primary-700: #4338CA;
--primary-800: #3730A3;   --primary-900: #312E81;

/* Success (Placement, Approved, Completed) */
--success-500: #10B981;   --success-600: #059669;

/* Warning (Pending, Needs Update) */
--warning-500: #F59E0B;   --warning-600: #D97706;

/* Danger (Rejected, Failed, Overdue) */
--danger-500: #EF4444;    --danger-600: #DC2626;

/* Neutral */
--gray-50: #F9FAFB;  --gray-100: #F3F4F6;  --gray-200: #E5E7EB;
--gray-300: #D1D5DB;  --gray-400: #9CA3AF;  --gray-500: #6B7280;
--gray-600: #4B5563;  --gray-700: #374151;  --gray-800: #1F2937;
--gray-900: #111827;

/* Sidebar */
--sidebar-bg: linear-gradient(180deg, #1E1B4B 0%, #312E81 50%, #3730A3 100%);
--sidebar-text: #C7D2FE;
--sidebar-active: #FFFFFF;
--sidebar-hover: rgba(255, 255, 255, 0.1);
```

### 9.2 Typography

```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');

--font-family: 'Inter', -apple-system, sans-serif;
--font-size-xs: 0.75rem;   /* 12px - captions */
--font-size-sm: 0.875rem;  /* 14px - body small */
--font-size-base: 1rem;    /* 16px - body */
--font-size-lg: 1.125rem;  /* 18px - subheading */
--font-size-xl: 1.25rem;   /* 20px - heading */
--font-size-2xl: 1.5rem;   /* 24px - page title */
--font-size-3xl: 1.875rem; /* 30px - dashboard numbers */
--font-size-4xl: 2.25rem;  /* 36px - hero numbers */
```

### 9.3 Spacing & Layout

```css
--sidebar-width: 260px;
--sidebar-collapsed: 72px;
--topbar-height: 64px;
--content-max-width: 1280px;
--card-radius: 12px;
--card-shadow: 0 1px 3px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06);
--card-shadow-hover: 0 10px 15px rgba(0,0,0,0.1), 0 4px 6px rgba(0,0,0,0.05);
```

### 9.4 Glassmorphism Cards (Dashboard KPIs)

```css
.glass-card {
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: var(--card-radius);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
}
```

### 9.5 Animations

```css
/* Card hover lift */
.card { transition: transform 0.2s ease, box-shadow 0.2s ease; }
.card:hover { transform: translateY(-2px); box-shadow: var(--card-shadow-hover); }

/* Page entrance */
@keyframes fadeSlideUp {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}
.page-enter { animation: fadeSlideUp 0.3s ease-out; }

/* Sidebar item hover */
.sidebar-item { transition: background 0.15s ease, padding-left 0.15s ease; }
.sidebar-item:hover { background: var(--sidebar-hover); padding-left: 2px; }

/* Badge pulse for alerts */
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
.badge-alert { animation: pulse 2s infinite; }

/* Skeleton loading */
@keyframes shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
.skeleton {
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
}
```

### 9.6 Responsive Breakpoints

```css
/* Mobile: < 768px → Single column, bottom nav, sidebar hidden */
/* Tablet: 768px - 1024px → Collapsed sidebar, 2 columns */
/* Desktop: > 1024px → Full sidebar, 3-4 column grid */
```

---

## 10. React Router Configuration

```jsx
<Routes>
  {/* Public */}
  <Route path="/login" element={<LoginPage />} />

  {/* Protected - requires authentication */}
  <Route element={<ProtectedRoute />}>
    <Route element={<Layout />}>

      {/* Dashboard - role-aware */}
      <Route path="/" element={<Navigate to="/dashboard" />} />
      <Route path="/dashboard" element={<DashboardPage />} />

      {/* Students */}
      <Route path="/students" element={<StudentListPage />} />
      <Route path="/students/add" element={<AddStudentPage />} />         {/* HOD/Admin */}
      <Route path="/students/:id" element={<StudentProfilePage />} />
      <Route path="/students/:id/edit" element={<EditStudentPage />} />    {/* HOD/Admin */}

      {/* Meetings */}
      <Route path="/meetings" element={<MeetingListPage />} />
      <Route path="/meetings/new/:studentId" element={<NewMeetingPage />} />  {/* Mentor */}
      <Route path="/meetings/:id" element={<MeetingDetailPage />} />

      {/* Placement */}
      <Route path="/placement" element={<PlacementListPage />} />
      <Route path="/placement/:studentId" element={<StudentPlacementPage />} />
      <Route path="/placement/add/:studentId" element={<AddPlacementPage />} />  {/* Mentor */}

      {/* Resume */}
      <Route path="/resume" element={<ResumeListPage />} />
      <Route path="/resume/:studentId" element={<ResumeTimelinePage />} />
      <Route path="/resume/review/:studentId" element={<ResumeReviewPage />} />  {/* Mentor */}

      {/* Documents */}
      <Route path="/documents/:studentId" element={<DocumentsPage />} />

      {/* Reports */}
      <Route path="/reports" element={<ReportsPage />} />
      <Route path="/reports/mentor" element={<MentorReportPage />} />
      <Route path="/reports/hod" element={<HODReportPage />} />
      <Route path="/reports/placement" element={<PlacementReportPage />} />

      {/* Settings - HOD/Admin */}
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/settings/users" element={<UserManagement />} />
      <Route path="/settings/assignments" element={<MentorAssignment />} />
      <Route path="/settings/audit" element={<AuditLogPage />} />

      {/* Error */}
      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route path="*" element={<NotFoundPage />} />

    </Route>
  </Route>
</Routes>
```

---

## 11. Build Phases (Execution Order)

### Phase 1: Foundation (Auth + Layout + Students)
**Must complete first — everything depends on this.**

| # | Task | Files |
|---|------|-------|
| 1.1 | Install dependencies (`react-router-dom`, `firebase`) | package.json |
| 1.2 | Firebase config + init | config/firebase.js |
| 1.3 | Constants file (all dropdowns, statuses) | config/constants.js |
| 1.4 | Complete CSS design system | index.css |
| 1.5 | Auth context + useAuth hook | contexts/AuthContext.jsx, hooks/useAuth.js |
| 1.6 | Firestore hook (generic CRUD) | hooks/useFirestore.js |
| 1.7 | Storage hook (file upload) | hooks/useStorage.js |
| 1.8 | Audit log hook | hooks/useAuditLog.js |
| 1.9 | Login page | pages/auth/LoginPage.jsx |
| 1.10 | Layout shell (sidebar + topbar) | components/layout/* |
| 1.11 | ProtectedRoute + TenantGuard | components/common/* |
| 1.12 | UI components (Card, Badge, Modal, Toast, etc.) | components/ui/* |
| 1.13 | App.jsx with full router | App.jsx |
| 1.14 | Student service (CRUD + counters) | services/studentService.js |
| 1.15 | Student List page (grid + table + filters) | pages/students/StudentListPage.jsx |
| 1.16 | Add/Edit Student page | pages/students/AddStudentPage.jsx |
| 1.17 | Student Profile page (header + tabs shell) | pages/students/StudentProfilePage.jsx |
| 1.18 | Settings: User Management + Department | pages/settings/* |
| 1.19 | Settings: Mentor Assignment | pages/settings/MentorAssignment.jsx |

**Deliverable:** Working auth, student CRUD, sidebar navigation, role-based access.

---

### Phase 2: Core Mentoring (Meetings + Resume + Actions)
**The heart of the system.**

| # | Task | Files |
|---|------|-------|
| 2.1 | Meeting service (create + auto-timeline + update student) | services/meetingService.js |
| 2.2 | Timeline hook + service | hooks/useTimeline.js |
| 2.3 | New Meeting page (30-second form) | pages/meetings/NewMeetingPage.jsx |
| 2.4 | Meeting Detail page | pages/meetings/MeetingDetailPage.jsx |
| 2.5 | Meeting List page (filters + search) | pages/meetings/MeetingListPage.jsx |
| 2.6 | Action Item components (checkbox, status) | components/features/ActionItemRow.jsx |
| 2.7 | File Upload component (drag-drop + camera) | components/ui/FileUpload.jsx |
| 2.8 | Image Gallery component (lightbox) | components/ui/ImageGallery.jsx |
| 2.9 | Resume service (versions + photos) | services/resumeService.js |
| 2.10 | Resume Review page (upload + status) | pages/resume/ResumeReviewPage.jsx |
| 2.11 | Resume Timeline page (version history) | pages/resume/ResumeTimelinePage.jsx |
| 2.12 | Resume List page (department overview) | pages/resume/ResumeListPage.jsx |
| 2.13 | Student Profile: Meetings tab | (within StudentProfilePage) |
| 2.14 | Student Profile: Resume tab | (within StudentProfilePage) |
| 2.15 | Student Profile: Tasks tab | (within StudentProfilePage) |
| 2.16 | Timeline component (UI) | components/ui/Timeline.jsx |
| 2.17 | Student Profile: Timeline tab | (within StudentProfilePage) |

**Deliverable:** Complete meeting flow, resume versioning, action items, timeline.

---

### Phase 3: Student Progress (Placement + Documents)
**Builds on Phase 2 data.**

| # | Task | Files |
|---|------|-------|
| 3.1 | Placement service (add + update counters) | services/placementService.js |
| 3.2 | Add Placement page (company form with rounds) | pages/placement/AddPlacementPage.jsx |
| 3.3 | Student Placement page (company-wise tracker) | pages/placement/StudentPlacementPage.jsx |
| 3.4 | Placement List page (department overview) | pages/placement/PlacementListPage.jsx |
| 3.5 | Student Profile: Placement tab | (within StudentProfilePage) |
| 3.6 | Document service (upload + categorize) | services/documentService.js |
| 3.7 | Documents page (categorized grid) | pages/documents/DocumentsPage.jsx |
| 3.8 | Student Profile: Documents tab | (within StudentProfilePage) |
| 3.9 | Student Profile: Overview tab (root cause summary) | (within StudentProfilePage) |
| 3.10 | Root Cause Summary component | components/features/RootCauseSummary.jsx |

**Deliverable:** Full placement tracking, document repository, root cause analysis.

---

### Phase 4: Dashboards + Reports + Polish
**Aggregation layer on top of all data.**

| # | Task | Files |
|---|------|-------|
| 4.1 | Mentor Dashboard (KPIs + schedule + activity) | pages/dashboard/MentorDashboard.jsx |
| 4.2 | HOD Dashboard (dept overview + mentor activity) | pages/dashboard/HODDashboard.jsx |
| 4.3 | Admin Dashboard (university overview) | pages/dashboard/AdminDashboard.jsx |
| 4.4 | Report service (aggregation queries) | services/reportService.js |
| 4.5 | Mentor Report page | pages/reports/MentorReportPage.jsx |
| 4.6 | HOD Report page | pages/reports/HODReportPage.jsx |
| 4.7 | Placement Report page | pages/reports/PlacementReportPage.jsx |
| 4.8 | Export service (Excel/CSV) | services/exportService.js |
| 4.9 | Notification system | hooks/useNotifications.js + NotificationBell.jsx |
| 4.10 | Audit Log page | pages/settings/AuditLogPage.jsx |
| 4.11 | Search improvements (global search in topbar) | components/ui/SearchBar.jsx |
| 4.12 | Mobile responsive polish | index.css updates |
| 4.13 | Error pages (404, unauthorized) | pages/errors/* |
| 4.14 | Firestore security rules deployment | firestore.rules |
| 4.15 | Firebase Storage rules deployment | storage.rules |

**Deliverable:** Complete system with dashboards, reports, exports, notifications.

---

## 12. Verification Plan

### Build Verification
```bash
npm run build    # After each phase — must succeed
npm run lint     # Code quality check
```

### Manual Testing Checklist

| Test | Expected Result |
|------|----------------|
| Login as Admin → see Admin Dashboard | ✅ University-wide data |
| Login as HOD → see HOD Dashboard | ✅ Only department data visible |
| Login as Mentor → see Mentor Dashboard | ✅ Only assigned students |
| HOD tries to create meeting | ❌ Not allowed (no button visible) |
| Mentor tries to view other dept | ❌ Access denied |
| Create meeting in < 60 seconds | ✅ Fast, minimal fields |
| Upload 3 CV photos | ✅ Files appear in resume version |
| Add 3 action items to meeting | ✅ Appear in student's Tasks tab |
| Mark task as completed | ✅ Updates student's pendingTasks counter |
| Add placement company with rounds | ✅ Appears in placement tracker |
| View student timeline | ✅ All events in chronological order |
| HOD views mentor activity | ✅ All mentors' meeting counts visible |
| Export report as Excel | ✅ Downloads .xlsx file |
| View audit log | ✅ Shows all mutations with timestamps |
| Mobile: sidebar collapses to bottom nav | ✅ Responsive layout |
| Create student, assign mentor | ✅ Student appears in mentor's list |
| Resume version chain: V1 → V2 → V3 → Approved | ✅ Full history preserved |
