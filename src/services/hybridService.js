import { db } from '../config/firebase';
import {
  collection, doc, addDoc, setDoc, getDoc, getDocs, updateDoc,
  query, where, orderBy, limit, serverTimestamp, onSnapshot, increment, writeBatch
} from 'firebase/firestore';
import { BlobServiceClient } from '@azure/storage-blob';
import { azureStorageConfig } from '../config/azure';

// ═══════════════════════════════════════════════
// AZURE BLOB STORAGE UPLOAD (Original High Quality)
// ═══════════════════════════════════════════════

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const DOC_TYPES = ['application/pdf'];
const ALLOWED_UPLOAD_TYPES = [...IMAGE_TYPES, ...VIDEO_TYPES, ...DOC_TYPES];

const MAX_IMAGE_DIMENSION = 1920; // longest side, px — plenty for CV photos/avatars, cuts upload size hard
const IMAGE_COMPRESS_QUALITY = 0.85;
const SKIP_COMPRESSION_UNDER_BYTES = 300 * 1024; // already small — recompressing only adds artifacts

// Checks the SAS token's expiry ("se=") param so we fail fast with a clear message
// instead of a confusing network error once the token has actually lapsed.
function assertSasTokenNotExpired(sasToken) {
  const params = new URLSearchParams(sasToken.replace(/^\?/, ''));
  const expiry = params.get('se');
  if (!expiry) return; // no expiry claim present — nothing to check
  const expiryDate = new Date(expiry);
  if (!isNaN(expiryDate.getTime()) && expiryDate.getTime() <= Date.now()) {
    throw new Error('File storage access has expired. Contact the system administrator to renew it.');
  }
}

// Downscales + recompresses images client-side before upload — smaller Azure storage
// footprint and faster loads everywhere the photo is later displayed.
function compressImageFile(file) {
  return new Promise((resolve) => {
    if (!IMAGE_TYPES.includes(file.type) || file.size <= SKIP_COMPRESSION_UNDER_BYTES) {
      resolve(file);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
        const scale = MAX_IMAGE_DIMENSION / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(objectUrl);
          if (!blob || blob.size >= file.size) {
            resolve(file); // compression didn't help — keep original
          } else {
            const compressedName = file.name.replace(/\.(png|webp)$/i, '.jpg');
            resolve(new File([blob], compressedName, { type: 'image/jpeg' }));
          }
        },
        'image/jpeg',
        IMAGE_COMPRESS_QUALITY
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file); // not a decodable image — upload as-is, let type validation catch it
    };
    img.src = objectUrl;
  });
}

export async function uploadFile(path, file) {
  if (!ALLOWED_UPLOAD_TYPES.includes(file.type)) {
    throw new Error('Only JPEG, PNG, WebP images, MP4/WebM/MOV video, and PDF files are supported.');
  }
  const maxBytes = VIDEO_TYPES.includes(file.type) ? 100 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`Files must be ${maxBytes / (1024 * 1024)} MB or smaller.`);
  }
  if (!azureStorageConfig.accountName || !azureStorageConfig.sasToken) {
    throw new Error('File storage is not configured. Contact the system administrator.');
  }
  assertSasTokenNotExpired(azureStorageConfig.sasToken);

  const uploadFile_ = IMAGE_TYPES.includes(file.type) ? await compressImageFile(file) : file;

  const timestamp = Date.now();
  const safeName = uploadFile_.name.replace(/[^a-zA-Z0-9.]/g, '_');
  const blobName = `${path}/${timestamp}_${safeName}`;

  try {
    const sasToken = azureStorageConfig.sasToken.startsWith('?')
      ? azureStorageConfig.sasToken
      : `?${azureStorageConfig.sasToken}`;

    const blobServiceClient = new BlobServiceClient(
      `https://${azureStorageConfig.accountName}.blob.core.windows.net${sasToken}`
    );
    const containerClient = blobServiceClient.getContainerClient(azureStorageConfig.containerName);

    try {
      // No `access: 'blob'` — this storage account has anonymous public access
      // disabled at the account level, so requesting a public container ACL here
      // throws PublicAccessNotPermitted and silently aborts container creation,
      // which was why every single upload has been failing (container never existed).
      await containerClient.createIfNotExists();
    } catch (e) {
      console.error('Container creation check failed:', e.code || e.message);
    }

    const blockBlobClient = containerClient.getBlockBlobClient(blobName);

    await blockBlobClient.uploadData(uploadFile_, {
      blobHTTPHeaders: { blobContentType: uploadFile_.type }
    });

    return {
      url: blockBlobClient.url,
      path: blobName,
      name: uploadFile_.name,
      size: uploadFile_.size,
      type: uploadFile_.type
    };
  } catch (err) {
    console.error('Azure Blob Storage upload failed:', err);
    throw new Error('Upload to storage failed. Check your connection and try again.');
  }
}

export async function uploadMultipleFiles(path, files) {
  const results = [];
  for (const file of files) {
    const result = await uploadFile(path, file);
    results.push(result);
  }
  return results;
}

// ═══════════════════════════════════════════════
// FIREBASE FIRESTORE REAL-TIME OPERATIONS
// ═══════════════════════════════════════════════

export async function addDocument(collectionName, data) {
  const docRef = await addDoc(collection(db, collectionName), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function setDocument(collectionName, docId, data) {
  await setDoc(doc(db, collectionName, docId), {
    ...data,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function getDocument(collectionName, docId) {
  const docSnap = await getDoc(doc(db, collectionName, docId));
  if (!docSnap.exists()) return null;
  return { id: docSnap.id, ...docSnap.data() };
}

export async function queryDocuments(collectionName, conditions = [], sortField = 'createdAt', sortDir = 'desc', maxResults = 500) {
  try {
    const constraints = conditions.map(c => where(c.field, c.op, c.value));
    if (sortField) constraints.push(orderBy(sortField, sortDir));
    if (maxResults) constraints.push(limit(maxResults));
    const q = query(collection(db, collectionName), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.warn(`Firestore query with orderBy (${sortField}) failed on '${collectionName}', falling back to in-memory sort:`, err);
    const constraints = conditions.map(c => where(c.field, c.op, c.value));
    if (maxResults) constraints.push(limit(maxResults));
    const q = query(collection(db, collectionName), ...constraints);
    const snap = await getDocs(q);
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (sortField) {
      const direction = sortDir === 'asc' ? 1 : -1;
      docs.sort((left, right) => {
        const leftValue = left[sortField]?.toMillis ? left[sortField].toMillis() : new Date(left[sortField] || 0).getTime();
        const rightValue = right[sortField]?.toMillis ? right[sortField].toMillis() : new Date(right[sortField] || 0).getTime();
        return (leftValue - rightValue) * direction;
      });
    }
    return docs;
  }
}

export async function updateDocument(collectionName, docId, data) {
  await updateDoc(doc(db, collectionName, docId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export function subscribeToQuery(collectionName, conditions = [], sortField = 'createdAt', sortDir = 'desc', callback) {
  const constraints = conditions.map(c => where(c.field, c.op, c.value));
  if (sortField) constraints.push(orderBy(sortField, sortDir));
  const q = query(collection(db, collectionName), ...constraints);
  return onSnapshot(q, (snap) => {
    const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    callback(data);
  });
}

// ═══════════════════════════════════════════════
// DOMAIN BUSINESS LOGIC (REAL-TIME ENGINE)
// ═══════════════════════════════════════════════

// Canonicalize legacy and current UI field names at the service boundary.
// Components can evolve without creating split student records in Firestore.
function normalizeStudentPayload(data) {
  return {
    ...data,
    parentName: data.parentName || data.fatherName || '',
    parentContact: data.parentContact || data.fatherPhone || '',
    fatherName: data.parentName || data.fatherName || '',
    fatherPhone: data.parentContact || data.fatherPhone || '',
    cgpa: Number(data.cgpa || 0),
    attendance: Number(data.attendance || 0),
  };
}

function normalizeAttachmentList(attachments = []) {
  return attachments.filter(Boolean).map((attachment, index) => {
    if (typeof attachment === 'string') return { url: attachment, name: `Interaction evidence ${index + 1}` };
    return { url: attachment.url || attachment.fileUrl, name: attachment.name || attachment.fileName || `Interaction evidence ${index + 1}`, type: attachment.type || attachment.fileType || '' };
  }).filter(attachment => attachment.url);
}

export async function addStudent(data, actingUser) {
  const studentData = normalizeStudentPayload(data);
  // Enrich student with HOD name if not already provided
  let hodName = studentData.hodName || '';
  if (!hodName && studentData.departmentId) {
    try {
      const deptUsers = await queryDocuments('users', [
        { field: 'departmentId', op: '==', value: studentData.departmentId },
        { field: 'role', op: '==', value: 'hod' },
        { field: 'isActive', op: '==', value: true },
      ], null, 'asc', 1);
      if (deptUsers.length > 0) hodName = deptUsers[0].name;
    } catch (e) {
      console.warn('Could not resolve HOD name for student:', e);
    }
  }

  if (!actingUser?.id) throw new Error('An authenticated actor is required to create a student.');

  const studentRef = doc(collection(db, 'students'));
  const timelineRef = doc(collection(db, 'timeline'));
  const auditRef = doc(collection(db, 'auditLogs'));
  const batch = writeBatch(db);

  batch.set(studentRef, {
    ...studentData,
    hodName,
    totalMeetings: 0,
    pendingTasks: 0,
    resumeVersion: 0,
    resumeStatus: 'not_reviewed',
    companiesEligible: 0,
    companiesApplied: 0,
    offersReceived: 0,
    placementStatus: 'not_started',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(timelineRef, {
    studentId: studentRef.id,
    departmentId: studentData.departmentId,
    eventType: 'admission',
    eventTitle: 'Student Added to SPRS',
    eventDescription: `${studentData.name} was added to the system`,
    eventIcon: '🎓',
    eventColor: '#10B981',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(auditRef, {
    userId: actingUser.id,
    userName: actingUser.name,
    userRole: actingUser.role,
    departmentId: studentData.departmentId,
    action: 'created',
    targetCollection: 'students',
    targetId: studentRef.id,
    targetLabel: `Student record for ${studentData.name}`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();

  return studentRef.id;
}

export async function getStudentsByDepartment(departmentId) {
  if (!departmentId) return [];
  const items = await queryDocuments('students', [
    { field: 'departmentId', op: '==', value: departmentId },
    { field: 'isActive', op: '==', value: true },
  ], null, 'asc');
  return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function getStudentsByMentor(mentorId) {
  if (!mentorId) return [];
  const items = await queryDocuments('students', [
    { field: 'mentorId', op: '==', value: mentorId },
    { field: 'isActive', op: '==', value: true },
  ], null, 'asc');
  return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function searchStudents(term, departmentId = null) {
  if (!term || !term.trim()) return [];
  const cleanTerm = term.trim().toLowerCase();

  let students = [];
  if (departmentId) {
    students = await getStudentsByDepartment(departmentId);
  } else {
    students = await queryDocuments('students', [
      { field: 'isActive', op: '==', value: true },
    ], 'name', 'asc');
  }

  return students.filter(s =>
    (s.name && s.name.toLowerCase().includes(cleanTerm)) ||
    (s.registrationNo && s.registrationNo.toLowerCase().includes(cleanTerm))
  ).slice(0, 8);
}


export async function createMeeting(data, actionItems = [], previousTaskUpdates = []) {
  return addInteraction(data, actionItems, previousTaskUpdates);
}

export async function addInteraction(data, actionItems = [], previousTaskUpdates = []) {
  const attachments = normalizeAttachmentList(data.attachments);
  
  // Extract all categories & subcategories from agendaBlocks for easy querying & indexing
  const agendaBlocks = data.agendaBlocks || [];
  const categoriesCovered = [...new Set(agendaBlocks.map(b => b.category).filter(Boolean))];
  const subcategoriesCovered = [...new Set(agendaBlocks.map(b => b.subcategory).filter(Boolean))];
  const observationsList = agendaBlocks.flatMap(b => b.observations || []);
  const allObservations = [...new Set([...(data.observations || []), ...observationsList])];
  const allAgendas = [...new Set([...(data.agendas || []), ...categoriesCovered])];

  const interactionData = {
    ...data,
    attachments,
    agendaBlocks,
    categoriesCovered,
    subcategoriesCovered,
    agendas: allAgendas,
    observations: allObservations,
    severityLevel: data.severityLevel || 'good',
    progressTrend: data.progressTrend || 'steady',
    interactionMode: data.interactionMode || 'in_person',
    interactionType: data.interactionType || data.meetingType || (categoriesCovered[0] ? `${categoriesCovered[0]} Discussion` : 'General Mentoring'),
    meetingType: data.interactionType || data.meetingType || (categoriesCovered[0] ? `${categoriesCovered[0]} Discussion` : 'General Mentoring'),
  };

  // 1. Create main interaction document in 'interactions'
  const interactionId = await addDocument('interactions', {
    ...interactionData,
    createdAt: serverTimestamp(),
  });

  // Mirror to meetings collection for existing query compatibility
  await setDoc(doc(db, 'meetings', interactionId), {
    ...interactionData,
    createdAt: serverTimestamp(),
  }, { merge: true });

  // 2. Process updates to previous open action items
  let resolvedPreviousCount = 0;
  if (Array.isArray(previousTaskUpdates) && previousTaskUpdates.length > 0) {
    for (const prevTask of previousTaskUpdates) {
      if (prevTask.id && prevTask.status === 'completed') {
        await updateActionItemStatus(prevTask.id, 'completed', data.studentId, {
          id: data.mentorId,
          name: data.mentorName,
          role: 'mentor'
        });
        resolvedPreviousCount++;
      }
    }
  }

  // 3. Smart Integration: New Action Items
  let pendingCount = 0;
  for (const item of actionItems) {
    if (item.task && item.task.trim()) {
      await addDocument('actionItems', {
        interactionId,
        meetingId: interactionId,
        studentId: data.studentId,
        mentorId: data.mentorId,
        departmentId: data.departmentId,
        task: item.task.trim(),
        category: item.category || 'General',
        deadline: item.deadline || null,
        priority: item.priority || 'medium',
        status: 'pending',
        assignedDate: new Date(),
      });
      pendingCount++;
    }
  }

  // 4. Evidence Attachments
  for (const attachment of attachments) {
    await addDocumentRecord({
      studentId: data.studentId,
      departmentId: data.departmentId,
      mentorId: data.mentorId,
      interactionId,
      title: attachment.name || 'Meeting Evidence',
      documentType: 'meeting_evidence',
      fileUrl: attachment.url,
      fileName: attachment.name,
      fileType: attachment.type,
      uploadedBy: data.mentorName,
    });
  }

  // 5. Smart Integration: Single Source of Truth Placement Company Record Update
  const placementBlock = agendaBlocks.find(b => b.category === 'placement' && (b.metrics?.company || b.companyName)) || null;
  const targetCompany = (placementBlock?.metrics?.company || placementBlock?.companyName || data.company || '').trim();
  
  if (targetCompany) {
    const compResult = placementBlock?.metrics?.companyResult || data.companyResult || data.result;
    const compRound = placementBlock?.metrics?.round || data.companyRound || data.round || 'Interview Round';
    const failReason = placementBlock?.metrics?.failureReason || data.failureReason || data.reason || null;
    const failCat = placementBlock?.metrics?.failureCategory || data.failureCategory || null;
    const offPkg = placementBlock?.metrics?.offeredPackage || data.offeredPackage || null;
    const mentorRemark = data.summary || placementBlock?.remark || placementBlock?.observation || '';

    await upsertStudentCompanyRecord(
      {
        studentId: data.studentId,
        studentName: data.studentName,
        studentRegistrationNo: data.studentRegistrationNo,
        departmentId: data.departmentId,
        mentorId: data.mentorId,
        mentorName: data.mentorName,
        company: targetCompany,
        driveDate: data.meetingDate || new Date().toISOString(),
        finalResult: compResult === 'offered' ? 'offered' : compResult === 'rejected' ? 'rejected' : 'in_progress',
        package: offPkg,
      },
      {
        roundName: compRound,
        result: compResult === 'offered' ? 'Cleared' : compResult === 'rejected' ? 'Not Cleared' : 'In Progress',
        remark: mentorRemark,
        failureCategory: failCat,
        failureReason: failReason,
        date: data.meetingDate || new Date().toISOString(),
      },
      { id: data.mentorId, name: data.mentorName, role: 'mentor' }
    );
  }

  // 6. Smart Integration: Resume Versioning
  const resumeBlock = agendaBlocks.find(b => b.category === 'placement' && (b.subcategory === 'placement_resume' || b.metrics?.resumeStatus)) || null;
  const isResumeReviewed = data.resumeReviewed || !!resumeBlock;
  const finalResumeStatus = resumeBlock?.metrics?.resumeStatus || data.resumeStatus;

  if (isResumeReviewed && finalResumeStatus) {
    const studentDoc = await getDocument('students', data.studentId);
    const nextVer = ((studentDoc?.resumeVersion) || 0) + 1;
    await addResumeVersion({
      departmentId: data.departmentId,
      studentId: data.studentId,
      mentorId: data.mentorId,
      version: nextVer,
      photos: attachments,
      status: finalResumeStatus,
      mentorRemarks: data.summary || resumeBlock?.remark || '',
      uploadedBy: data.mentorName,
    });
  }

  // 7. Student Document Updates
  const netTaskChange = pendingCount - resolvedPreviousCount;
  const hasCritical = data.severityLevel === 'critical' || agendaBlocks.some(b => b.status === 'critical');
  const hasWarning = data.severityLevel === 'needs_attention' || agendaBlocks.some(b => b.status === 'needs_attention');
  const calculatedRisk = hasCritical ? 'high' : hasWarning ? 'moderate' : 'low';

  const studentUpdate = {
    totalMeetings: increment(1),
    lastMeetingDate: data.meetingDate || serverTimestamp(),
    lastInteractionDate: data.meetingDate || serverTimestamp(),
    pendingTasks: increment(netTaskChange),
    riskLevel: calculatedRisk,
    severityLevel: data.severityLevel || 'good',
  };

  if (data.nextReviewDate || data.nextFollowUpDate) {
    studentUpdate.nextMeetingDate = data.nextReviewDate || data.nextFollowUpDate;
    studentUpdate.nextFollowUpDate = data.nextReviewDate || data.nextFollowUpDate;
  }
  if (data.interactionType || categoriesCovered[0]) {
    studentUpdate.currentFocusArea = data.interactionType || categoriesCovered[0];
  }
  if (finalResumeStatus) {
    studentUpdate.resumeStatus = finalResumeStatus;
  }

  await updateDoc(doc(db, 'students', data.studentId), studentUpdate);

  // 8. Auto Timeline Entry
  const categoryIconMap = {
    placement: '💼',
    academics: '📚',
    skills: '🧠',
    projects: '💻',
    internship: '🤝',
    wellbeing: '🌱',
  };

  const primaryCat = categoriesCovered[0] || 'placement';
  const displayTitle = `Case Sheet: ${interactionData.interactionType || 'Mentoring Consultation'}`;
  const topicsSummary = categoriesCovered.length > 0
    ? `Topics: ${categoriesCovered.map(c => c.charAt(0).toUpperCase() + c.slice(1)).join(' • ')}`
    : (data.summary?.substring(0, 100) || '');

  await addDocument('timeline', {
    studentId: data.studentId,
    departmentId: data.departmentId,
    eventType: 'interaction',
    eventTitle: displayTitle,
    eventDescription: data.summary ? `${data.summary.substring(0, 140)} (${topicsSummary})` : topicsSummary,
    eventIcon: categoryIconMap[primaryCat] || '💬',
    eventColor: hasCritical ? '#EF4444' : hasWarning ? '#F59E0B' : '#10B981',
    referenceCollection: 'interactions',
    referenceId: interactionId,
  });

  await addAuditLog({
    userId: data.mentorId,
    userName: data.mentorName,
    departmentId: data.departmentId,
    action: 'created',
    targetCollection: 'interactions',
    targetId: interactionId,
    targetLabel: `Case Sheet Consultation for ${data.studentName} (${categoriesCovered.join(', ') || 'General'})`,
  });

  return interactionId;
}

export async function getOpenActionItemsForStudent(studentId) {
  try {
    const items = await queryDocuments('actionItems', [
      { field: 'studentId', op: '==', value: studentId },
    ], 'assignedDate', 'desc');
    return items.filter(item => item.status === 'pending' || item.status === 'in_progress');
  } catch (err) {
    console.error('Error fetching open action items for student:', err);
    return [];
  }
}


export async function updateMeeting(meetingId, data, actingUser) {
  await updateDocument('meetings', meetingId, data);
  await addAuditLog({
    userId: actingUser?.id,
    userName: actingUser?.name,
    userRole: actingUser?.role,
    departmentId: data.departmentId,
    action: 'updated',
    targetCollection: 'meetings',
    targetId: meetingId,
    targetLabel: `Meeting record edited by ${actingUser?.name || 'mentor'}`,
  });
}

export async function getMeetingsByStudent(studentId, departmentId, mentorId) {
  return queryDocuments('meetings', [
    { field: 'studentId', op: '==', value: studentId },
    { field: 'departmentId', op: '==', value: departmentId },
    { field: 'mentorId', op: '==', value: mentorId },
  ], 'meetingDate', 'desc');
}

export async function getMeetingsByMentor(mentorId) {
  return queryDocuments('meetings', [
    { field: 'mentorId', op: '==', value: mentorId },
  ], 'meetingDate', 'desc');
}

export async function getMeetingsByDepartment(departmentId) {
  return queryDocuments('meetings', [
    { field: 'departmentId', op: '==', value: departmentId },
  ], 'meetingDate', 'desc');
}

export async function getActionItemsByStudent(studentId, departmentId, mentorId) {
  return queryDocuments('actionItems', [
    { field: 'studentId', op: '==', value: studentId },
    { field: 'departmentId', op: '==', value: departmentId },
    { field: 'mentorId', op: '==', value: mentorId },
  ], 'createdAt', 'desc');
}

export async function updateActionItemStatus(itemId, status, studentId, actingUser) {
  const current = await getDocument('actionItems', itemId);
  if (!current) return;
  await updateDocument('actionItems', itemId, {
    status,
    completedAt: status === 'completed' ? serverTimestamp() : null,
  });

  const wasPending = current.status !== 'completed' && current.status !== 'not_done';
  const isClosed = status === 'completed' || status === 'not_done';
  if (wasPending && isClosed) {
    await updateDoc(doc(db, 'students', studentId), {
      pendingTasks: increment(-1),
    });
  } else if (!wasPending && !isClosed) {
    await updateDoc(doc(db, 'students', studentId), {
      pendingTasks: increment(1),
    });
  }

  if (current.status !== status) {
    await addDocument('timeline', {
      studentId,
      departmentId: current.departmentId,
      eventType: 'action_status',
      eventTitle: `Action ${isClosed ? 'completed' : 'reopened'} — ${current.task}`,
      eventDescription: `Action status changed from ${current.status || 'pending'} to ${status}.`,
      eventIcon: isClosed ? '✅' : '🔄',
      eventColor: isClosed ? '#10B981' : '#3B82F6',
      referenceCollection: 'actionItems',
      referenceId: itemId,
    });
    await addAuditLog({
      userId: actingUser?.id,
      userName: actingUser?.name,
      userRole: actingUser?.role,
      departmentId: current.departmentId,
      action: 'updated',
      targetCollection: 'actionItems',
      targetId: itemId,
      targetLabel: `Action ${status} — ${current.task}`,
    });
  }
}

export async function addPlacement(data) {
  const placementData = { ...data, mentorAdvice: data.mentorAdvice || data.mentorObservation || '', mentorObservation: data.mentorObservation || data.mentorAdvice || '' };
  const id = await addDocument('placements', placementData);

  const update = {};
  if (placementData.applied) update.companiesApplied = increment(1);
  if (placementData.finalResult === 'offered') {
    update.offersReceived = increment(1);
    update.placementStatus = 'placed';
    update.placedCompany = placementData.company;
    update.placedPackage = placementData.package;
  }
  if (Object.keys(update).length > 0) {
    await updateDoc(doc(db, 'students', data.studentId), update);
  }

  let title = `Applied to ${data.company}`;
  let icon = '💼';
  let color = '#3B82F6';
  if (data.finalResult === 'offered') {
    title = `🎉 Offer from ${data.company}!`;
    icon = '🎉';
    color = '#10B981';
  } else if (data.finalResult === 'rejected') {
    title = `${data.company} — Rejected (${data.rejectionStage || ''})`;
    icon = '❌';
    color = '#EF4444';
  }

  await addDocument('timeline', {
    studentId: data.studentId,
    departmentId: data.departmentId,
    eventType: placementData.finalResult === 'offered' ? 'placement_offered' : placementData.finalResult === 'rejected' ? 'placement_rejected' : 'placement_applied',
    eventTitle: title,
    eventDescription: placementData.mentorAdvice || '',
    eventIcon: icon,
    eventColor: color,
    referenceCollection: 'placements',
    referenceId: id,
  });

  await addAuditLog({
    userId: data.mentorId,
    departmentId: data.departmentId,
    action: 'created',
    targetCollection: 'placements',
    targetId: id,
    targetLabel: `Placement record — ${data.company} for ${data.studentName}`,
  });

  return id;
}

export async function updatePlacement(placementId, data, actingUser) {
  const previous = await getDocument('placements', placementId);
  await updateDocument('placements', placementId, data);

  if (data.studentId) {
    const studentPlacements = await getPlacementsByStudent(data.studentId, data.departmentId);
    const offeredPlacements = studentPlacements.filter(p => p.finalResult === 'offered' || p.status === 'selected' || p.status === 'placed');
    const companyNames = [...new Set(offeredPlacements.map(p => p.company).filter(Boolean))];

    const studentUpdate = {
      selectedCount: companyNames.length,
      companiesSelectedIn: companyNames.join(', ') || 'None',
      drivesRegistered: studentPlacements.length,
      drivesParticipated: studentPlacements.filter(p => p.status !== 'registered').length,
    };

    if (companyNames.length > 0) {
      studentUpdate.placementStatus = 'placed';
      studentUpdate.placedCompany = companyNames[companyNames.length - 1];
    } else {
      studentUpdate.placementStatus = 'opted_in';
    }

    try {
      await updateDoc(doc(db, 'students', data.studentId), studentUpdate);
    } catch (err) {
      console.warn('Failed to update student document placement stats:', err);
    }
  }

  await addDocument('timeline', {
    studentId: data.studentId,
    departmentId: data.departmentId,
    eventType: data.finalResult === 'offered' ? 'placement_offered' : data.finalResult === 'rejected' ? 'placement_rejected' : 'placement_applied',
    eventTitle: `${data.company} — round update (${data.finalResult})`,
    eventDescription: data.mentorAdvice || '',
    eventIcon: '🔄',
    eventColor: '#3B82F6',
    referenceCollection: 'placements',
    referenceId: placementId,
  });

  await addAuditLog({
    userId: actingUser?.id,
    userName: actingUser?.name,
    userRole: actingUser?.role,
    departmentId: data.departmentId,
    action: 'updated',
    targetCollection: 'placements',
    targetId: placementId,
    targetLabel: `Placement round update — ${data.company} for ${data.studentName}`,
  });
}

export async function getPlacementsByStudent(studentId, departmentId, mentorId) {
  return queryDocuments('placements', [
    { field: 'studentId', op: '==', value: studentId },
    { field: 'departmentId', op: '==', value: departmentId },
    { field: 'mentorId', op: '==', value: mentorId },
  ], 'createdAt', 'desc');
}

export async function addResumeVersion(data) {
  const id = await addDocument('resumeVersions', data);

  await updateDoc(doc(db, 'students', data.studentId), {
    resumeVersion: data.version,
    resumeStatus: data.status,
  });

  await addDocument('timeline', {
    studentId: data.studentId,
    departmentId: data.departmentId,
    eventType: data.status === 'approved' ? 'resume_approved' : 'resume_upload',
    eventTitle: `Resume V${data.version} — ${data.status.replace(/_/g, ' ')}`,
    eventDescription: data.mentorRemarks?.substring(0, 100) || '',
    eventIcon: data.status === 'approved' ? '✅' : '📄',
    eventColor: data.status === 'approved' ? '#10B981' : '#6366F1',
    referenceCollection: 'resumeVersions',
    referenceId: id,
  });

  await addAuditLog({
    userId: data.mentorId,
    departmentId: data.departmentId,
    action: 'uploaded',
    targetCollection: 'resumeVersions',
    targetId: id,
    targetLabel: `Resume V${data.version} (${data.status}) for student ${data.studentId}`,
  });

  return id;
}

export async function getResumesByStudent(studentId, departmentId, mentorId) {
  return queryDocuments('resumeVersions', [
    { field: 'studentId', op: '==', value: studentId },
    { field: 'departmentId', op: '==', value: departmentId },
    { field: 'mentorId', op: '==', value: mentorId },
  ], 'version', 'asc');
}

export async function addDocumentRecord(data) {
  const id = await addDocument('documents', data);

  await addDocument('timeline', {
    studentId: data.studentId,
    departmentId: data.departmentId,
    eventType: 'document_uploaded',
    eventTitle: `Document — ${data.title}`,
    eventDescription: data.documentType || data.type || 'Document uploaded',
    eventIcon: '📎',
    eventColor: '#8B5CF6',
    referenceCollection: 'documents',
    referenceId: id,
  });

  await addAuditLog({
    userId: data.mentorId,
    departmentId: data.departmentId,
    action: 'uploaded',
    targetCollection: 'documents',
    targetId: id,
    targetLabel: `Document — ${data.title}`,
  });

  return id;
}

export async function getDocumentsByStudent(studentId, departmentId, mentorId) {
  return queryDocuments('documents', [
    { field: 'studentId', op: '==', value: studentId },
    { field: 'departmentId', op: '==', value: departmentId },
    { field: 'mentorId', op: '==', value: mentorId },
  ], 'createdAt', 'desc');
}

export async function getTimelineByStudent(studentId, departmentId) {
  return queryDocuments('timeline', [
    { field: 'studentId', op: '==', value: studentId },
    { field: 'departmentId', op: '==', value: departmentId },
  ], 'createdAt', 'desc');
}

export async function getMentorsByDepartment(departmentId) {
  if (!departmentId) return [];
  // Firestore can't OR two different field conditions in one query, so we
  // fetch active users in the department and filter client-side to include
  // both plain mentors and HODs who also mentor (isAlsoMentor: true).
  const items = await queryDocuments('users', [
    { field: 'departmentId', op: '==', value: departmentId },
    { field: 'isActive', op: '==', value: true },
  ], null, 'asc');
  return items
    .filter(u => u.role === 'mentor' || u.isAlsoMentor === true)
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function getUsersByDepartment(departmentId) {
  if (!departmentId) return [];
  const items = await queryDocuments('users', [
    { field: 'departmentId', op: '==', value: departmentId },
    { field: 'role', op: '==', value: 'mentor' },
  ], null, 'asc');
  return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function getDepartmentsBySchool(schoolName) {
  if (!schoolName) return [];
  return queryDocuments('departments', [
    { field: 'schoolName', op: '==', value: schoolName },
    { field: 'isActive', op: '==', value: true },
  ], null, 'asc', 100);
}

export async function getStudentsBySchool(schoolName) {
  if (!schoolName) return [];
  const students = await queryDocuments('students', [
    { field: 'schoolName', op: '==', value: schoolName },
    { field: 'isActive', op: '==', value: true },
  ], null, 'asc', 500);
  return students.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function getUsersBySchool(schoolName) {
  if (!schoolName) return [];
  return queryDocuments('users', [
    { field: 'school', op: '==', value: schoolName },
  ], null, 'asc', 500);
}

export async function getSchoolScopedDocuments(collectionName, schoolName, sortField = 'createdAt', sortDir = 'desc', maxResults = 500) {
  const departments = await getDepartmentsBySchool(schoolName);
  if (departments.length === 0) return [];
  const results = await Promise.all(departments.map(department => queryDocuments(
    collectionName,
    [{ field: 'departmentId', op: '==', value: department.id }],
    sortField,
    sortDir,
    maxResults,
  )));
  const direction = sortDir === 'asc' ? 1 : -1;
  return results.flat().sort((left, right) => {
    const leftValue = left[sortField]?.toMillis ? left[sortField].toMillis() : new Date(left[sortField] || 0).getTime();
    const rightValue = right[sortField]?.toMillis ? right[sortField].toMillis() : new Date(right[sortField] || 0).getTime();
    return (leftValue - rightValue) * direction;
  }).slice(0, maxResults);
}


export async function getDepartments() {
  try {
    const depts = await queryDocuments('departments', [{ field: 'isActive', op: '==', value: true }], null, 'asc');
    return depts.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  } catch (err) {
    console.warn('Error fetching departments from Firestore:', err);
    return [];
  }
}

export async function addDepartment(data) {
  const docId = data.id || `dept_${data.shortName?.toLowerCase() || Date.now()}`;
  await setDoc(doc(db, 'departments', docId), {
    ...data,
    schoolName: data.schoolName || 'School of Computing and Artificial Intelligence',
    universityName: 'Lovely Professional University (LPU)',
    studentCount: 0,
    mentorCount: 0,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }, { merge: true });
  return docId;
}

export async function updateDepartment(deptId, data) {
  return updateDocument('departments', deptId, data);
}

export async function deleteDepartment(deptId, deptName, actingUser) {
  await updateDocument('departments', deptId, { isActive: false });

  await addAuditLog({
    userId: actingUser?.id,
    userName: actingUser?.name,
    userRole: actingUser?.role,
    departmentId: deptId,
    action: 'deleted',
    targetCollection: 'departments',
    targetId: deptId,
    targetLabel: `Deleted department ${deptName || deptId}`,
  });
}


export async function updateStudent(studentId, data) {
  return updateDocument('students', studentId, normalizeStudentPayload(data));
}

export async function reassignMentor(studentId, studentName, departmentId, newMentorId, newMentorName, actingUser) {
  await updateDocument('students', studentId, {
    mentorId: newMentorId || '',
    mentorName: newMentorName || '',
  });

  await addDocument('timeline', {
    studentId,
    departmentId,
    eventType: 'mentor_assigned',
    eventTitle: newMentorName ? `Mentor Assigned — ${newMentorName}` : 'Mentor Unassigned',
    eventDescription: `${studentName}'s mentor was changed by ${actingUser?.name || 'admin'}`,
    eventIcon: '👤',
    eventColor: '#3B82F6',
  });

  await addAuditLog({
    userId: actingUser?.id,
    userName: actingUser?.name,
    userRole: actingUser?.role,
    departmentId,
    action: 'updated',
    targetCollection: 'students',
    targetId: studentId,
    targetLabel: `Reassigned mentor for ${studentName} to ${newMentorName || 'Unassigned'}`,
  });
}

export async function addAuditLog(data) {
  return addDocument('auditLogs', data);
}

// ═══════════════════════════════════════════════
// SCHOOL COMPANY MASTER REGISTRY OPERATIONS
// ═══════════════════════════════════════════════

export async function getCompaniesBySchool(schoolName) {
  if (!schoolName) return [];
  const companies = await queryDocuments('companies', [
    { field: 'schoolName', op: '==', value: schoolName },
  ], 'name', 'asc', 500);
  return companies;
}

export async function addCompany(companyData, actingUser) {
  const schoolName = companyData.schoolName || actingUser?.school || 'School of Computing and AI';
  const nameTrimmed = (companyData.name || '').trim();
  if (!nameTrimmed) throw new Error('Company name is required.');

  const existing = await queryDocuments('companies', [
    { field: 'schoolName', op: '==', value: schoolName },
  ], null, 'asc', 500);

  const duplicate = existing.find(c => (c.name || '').toLowerCase() === nameTrimmed.toLowerCase());
  if (duplicate) {
    return duplicate;
  }

  const rolesList = Array.isArray(companyData.roles)
    ? companyData.roles
    : (companyData.roles || 'Software Engineer, Full Stack Developer, Data Analyst')
        .split(',')
        .map(r => r.trim())
        .filter(Boolean);

  const defaultRounds = [
    'Eligible', 'Applied', 'Online Assessment', 'Group Discussion',
    'Technical Round 1', 'Technical Round 2', 'Managerial Round', 'HR Round', 'Offer'
  ];

  const roundsList = Array.isArray(companyData.rounds) && companyData.rounds.length > 0
    ? companyData.rounds
    : defaultRounds;

  const newDocId = await addDocument('companies', {
    name: nameTrimmed,
    schoolName,
    createdBy: actingUser?.id || '',
    createdByName: actingUser?.name || '',
    industry: companyData.industry || 'Technology / Corporate',
    website: companyData.website || '',
    roles: rolesList,
    rounds: roundsList,
    createdAt: new Date().toISOString()
  });

  await addAuditLog({
    userId: actingUser?.id,
    userName: actingUser?.name,
    userRole: actingUser?.role,
    departmentId: actingUser?.departmentId || '',
    action: 'created',
    targetCollection: 'companies',
    targetId: newDocId,
    targetLabel: `Added company ${nameTrimmed} (${rolesList.length} Roles, ${roundsList.length} Rounds) to School Registry`,
  });

  return { id: newDocId, name: nameTrimmed, schoolName, roles: rolesList, rounds: roundsList };
}

// EVENT-DRIVEN PLACEMENT ARCHITECTURE
export async function addPlacementEvent(data, eventData, actingUser) {
  const studentId = data.studentId;
  const companyName = (data.company || '').trim();
  if (!studentId || !companyName) throw new Error('Student ID and Company Name are required.');

  const nowIso = new Date().toISOString();

  // 1. Locate or create parent `placements` record
  let placementId = data.placementId || data.id;
  let parentRecord = null;

  if (placementId) {
    parentRecord = await getDocument('placements', placementId);
  }

  if (!parentRecord) {
    const existingList = await queryDocuments('placements', [
      { field: 'studentId', op: '==', value: studentId }
    ]);
    parentRecord = existingList.find(p => (p.company || '').trim().toLowerCase() === companyName.toLowerCase());
    if (parentRecord) placementId = parentRecord.id;
  }

  const stage = eventData?.stage || eventData?.roundName || data.stage || 'Applied';
  const result = eventData?.result || (data.finalResult === 'offered' ? 'Cleared' : data.finalResult === 'rejected' ? 'Not Cleared' : 'In Progress');
  const failureCategory = eventData?.failureCategory || data.failureCategory || null;
  const failureReason = eventData?.failureReason || data.rejectionReason || null;
  const remark = eventData?.remark || data.mentorAdvice || data.remarks || '';

  const isOffered = result === 'Cleared' && (stage.toLowerCase().includes('hr') || stage.toLowerCase().includes('offer')) || data.finalResult === 'offered';
  const isNotCleared = result === 'Not Cleared' || data.finalResult === 'rejected';

  // 2. Create/Update Current Placement State (`placements` collection)
  const currentPlacementState = {
    studentId,
    studentName: data.studentName || parentRecord?.studentName || '',
    studentRegistrationNo: data.studentRegistrationNo || parentRecord?.studentRegistrationNo || '',
    companyId: data.companyId || parentRecord?.companyId || '',
    company: companyName,
    driveId: data.driveId || parentRecord?.driveId || '',
    departmentId: data.departmentId || parentRecord?.departmentId || '',
    mentorId: data.mentorId || parentRecord?.mentorId || '',
    mentorName: data.mentorName || parentRecord?.mentorName || '',
    role: data.role || parentRecord?.role || 'Software Engineer',
    package: isOffered ? (data.package || parentRecord?.package || null) : (parentRecord?.package || null),
    currentStage: stage,
    currentStatus: isOffered ? 'closed' : isNotCleared ? 'closed' : 'active',
    offerStatus: isOffered ? 'Offered' : isNotCleared ? 'Rejected' : 'Pending',
    finalResult: isOffered ? 'offered' : isNotCleared ? 'rejected' : 'in_progress',
    rejectionStage: isNotCleared ? stage : null,
    rejectionReason: isNotCleared ? failureReason : null,
    failureCategory: isNotCleared ? failureCategory : null,
    mentorAdvice: remark,
    updatedAt: nowIso,
    updatedBy: actingUser?.name || 'Faculty Mentor',
  };

  if (placementId) {
    await updateDocument('placements', placementId, currentPlacementState);
  } else {
    currentPlacementState.createdAt = nowIso;
    placementId = await addDocument('placements', currentPlacementState);
  }

  // 3. Write Immutable Event to `placementEvents` collection (NEVER MODIFIED / NEVER DELETED)
  const eventDoc = {
    placementId,
    studentId,
    company: companyName,
    companyId: currentPlacementState.companyId,
    driveId: currentPlacementState.driveId,
    stage,
    result,
    failureCategory: isNotCleared ? failureCategory : null,
    failureReason: isNotCleared ? failureReason : null,
    remark,
    updatedBy: actingUser?.name || 'Faculty Mentor',
    timestamp: eventData?.timestamp || nowIso,
    createdAt: nowIso,
  };

  const eventId = await addDocument('placementEvents', eventDoc);

  // 4. Sync Student Profile placement statistics
  try {
    const allStudentPlacements = await getPlacementsByStudent(studentId, data.departmentId);
    const offeredPlacements = allStudentPlacements.filter(p => p.finalResult === 'offered' || p.offerStatus === 'Offered');
    const companyNames = [...new Set(offeredPlacements.map(p => p.company).filter(Boolean))];

    const studentUpdate = {
      selectedCount: companyNames.length,
      companiesSelectedIn: companyNames.join(', ') || 'None',
      drivesRegistered: allStudentPlacements.length,
      drivesParticipated: allStudentPlacements.filter(p => p.currentStatus !== 'registered').length,
      placementStatus: companyNames.length > 0 ? 'placed' : 'opted_in'
    };

    await updateDoc(doc(db, 'students', studentId), studentUpdate);
  } catch (err) {
    console.warn('Failed to update student profile stats:', err);
  }

  // 5. Timeline Event
  await addDocument('timeline', {
    studentId,
    departmentId: data.departmentId || '',
    eventType: isOffered ? 'placement_offered' : isNotCleared ? 'placement_rejected' : 'placement_applied',
    eventTitle: `${companyName} — ${stage} (${result})`,
    eventDescription: remark || '',
    eventIcon: isOffered ? '🎉' : isNotCleared ? '❌' : '🔄',
    eventColor: isOffered ? '#10B981' : isNotCleared ? '#EF4444' : '#3B82F6',
    referenceCollection: 'placementEvents',
    referenceId: eventId,
  });

  return { placementId, eventId, placement: { id: placementId, ...currentPlacementState }, event: eventDoc };
}

export async function getPlacementEvents(placementId) {
  if (!placementId) return [];
  return queryDocuments('placementEvents', [
    { field: 'placementId', op: '==', value: placementId }
  ], 'timestamp', 'asc');
}

export async function getPlacementMentorNotes(placementId) {
  if (!placementId) return [];
  return queryDocuments('placementMentorNotes', [
    { field: 'placementId', op: '==', value: placementId }
  ], 'timestamp', 'desc');
}

export async function addPlacementMentorNote(placementId, studentId, noteText, actingUser) {
  if (!placementId || !noteText.trim()) return null;
  const nowIso = new Date().toISOString();
  const noteDoc = {
    placementId,
    studentId: studentId || '',
    noteText: noteText.trim(),
    mentorId: actingUser?.id || '',
    mentorName: actingUser?.name || 'Faculty Mentor',
    timestamp: nowIso,
    createdAt: nowIso
  };
  return addDocument('placementMentorNotes', noteDoc);
}

export async function upsertStudentCompanyRecord(data, roundUpdate, actingUser) {
  return addPlacementEvent(data, roundUpdate, actingUser);
}

export async function getCompanyAnalyticsFull(companyName, userProfile) {
  const schoolName = userProfile.school || 'School of Computing and AI';
  const role = userProfile.role;
  const isHOS = role === 'admin' || role === 'school_admin';
  const isHOD = role === 'hod';
  
  let placementRecords = [];
  let studentRecords = [];
  let eventsList = [];

  if (isHOS) {
    [placementRecords, studentRecords, eventsList] = await Promise.all([
      getSchoolScopedDocuments('placements', schoolName, 'createdAt', 'desc', 500),
      getSchoolScopedDocuments('students', schoolName, 'createdAt', 'desc', 500),
      getSchoolScopedDocuments('placementEvents', schoolName, 'createdAt', 'desc', 1000),
    ]);
  } else if (isHOD) {
    const deptId = userProfile.departmentId;
    [placementRecords, studentRecords] = await Promise.all([
      queryDocuments('placements', [{ field: 'departmentId', op: '==', value: deptId }], 'createdAt', 'desc', 500),
      queryDocuments('students', [{ field: 'departmentId', op: '==', value: deptId }], 'createdAt', 'desc', 500),
    ]);
    eventsList = await queryDocuments('placementEvents', [], 'createdAt', 'desc', 1000);
  } else {
    const mentorId = userProfile.id;
    [placementRecords, studentRecords] = await Promise.all([
      queryDocuments('placements', [{ field: 'mentorId', op: '==', value: mentorId }], 'createdAt', 'desc', 500),
      queryDocuments('students', [{ field: 'mentorId', op: '==', value: mentorId }], 'createdAt', 'desc', 500),
    ]);
    eventsList = await queryDocuments('placementEvents', [], 'createdAt', 'desc', 1000);
  }

  const studentMap = {};
  studentRecords.forEach(s => { studentMap[s.id] = s; });

  const eventsByPlacement = {};
  eventsList.forEach(e => {
    if (!eventsByPlacement[e.placementId]) eventsByPlacement[e.placementId] = [];
    eventsByPlacement[e.placementId].push(e);
  });

  const targetName = (companyName || '').trim().toLowerCase();
  const matchedDrives = placementRecords.filter(p => {
    const driveName = (p.company || '').trim().toLowerCase();
    return driveName === targetName || (targetName && driveName.includes(targetName));
  }).map(d => ({
    ...d,
    studentDoc: studentMap[d.studentId] || {},
    events: eventsByPlacement[d.id] || []
  }));

  return { drives: matchedDrives, studentMap };
}

export async function getCompanies(schoolName = 'School of Computing and AI') {
  return getCompaniesBySchool(schoolName);
}

export async function createCompany(companyData, actingUser = {}) {
  return addCompany(companyData, actingUser);
}



