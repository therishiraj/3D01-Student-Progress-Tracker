import { createContext, useContext, useState, useEffect } from 'react';
import { initializeApp, deleteApp } from 'firebase/app';
import { auth, db, googleProvider, firebaseConfig } from '../config/firebase';
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithPopup,
  getAuth,
  setPersistence,
  browserLocalPersistence,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setPersistence(auth, browserLocalPersistence).catch(err => console.warn('Auth persistence config:', err));

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (!userDoc.exists()) {
            await signOut(auth);
            setUser(null);
            setUserProfile(null);
            setLoading(false);
            return;
          }

          const profile = { id: userDoc.id, ...userDoc.data() };

          if (profile.isActive === false || profile.isVerified === false) {
            await signOut(auth);
            setUser(null);
            setUserProfile(null);
            setLoading(false);
            return;
          }

          setUser(firebaseUser);
          setUserProfile(profile);
        } catch (err) {
          console.warn('Error fetching Firestore user profile:', err);
          setUser(null);
          setUserProfile(null);
        }
      } else {
        setUser(null);
        setUserProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  async function login(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const userDoc = await getDoc(doc(db, 'users', cred.user.uid));
    let profile = userDoc.exists() ? { id: userDoc.id, ...userDoc.data() } : null;

    if (!profile) {
      throw new Error('User profile not found. Please contact your system administrator.');
    }



    if (!profile.isActive) {
      throw new Error('Your account is deactivated. Contact administrator.');
    }

    if (profile.isVerified === false) {
      throw new Error('Your account is pending verification by your HOD or Admin (HOS). Please request approval to gain access.');
    }

    setUserProfile(profile);
    await setDoc(doc(db, 'users', cred.user.uid), { lastLogin: serverTimestamp() }, { merge: true });
    const { addAuditLog } = await import('../services/hybridService');
    addAuditLog({
      userId: profile.id,
      userName: profile.name,
      userRole: profile.role,
      departmentId: profile.departmentId,
      action: 'login',
      targetCollection: 'users',
      targetId: profile.id,
      targetLabel: `${profile.name} signed in`,
    }).catch(err => console.warn('Audit log failed:', err));
    return profile;
  }

  async function loginWithGoogle() {
    const res = await signInWithPopup(auth, googleProvider);
    const userDoc = await getDoc(doc(db, 'users', res.user.uid));

    if (!userDoc.exists()) {
      // Google sign-in only works for accounts an Admin/HOD has already provisioned
      // (or that self-registered via email/password first). We deliberately do NOT
      // guess a department here — that produced orphaned, wrongly-scoped accounts before.
      await signOut(auth);
      throw new Error('No SPRS account found for this Google email. Please use the Register tab, or ask your HOD/Admin to create your account first.');
    }

    const profile = { id: userDoc.id, ...userDoc.data() };
    if (profile.isActive === false || profile.isVerified === false) {
      await signOut(auth);
      throw new Error('Your account is pending verification by your HOD or Admin (HOS).');
    }
    setUserProfile(profile);
    return res.user;
  }

  async function resetPassword(email) {
    const { sendPasswordResetEmail } = await import('firebase/auth');
    await sendPasswordResetEmail(auth, email);
  }

  async function registerAccount(email, password, name, designation, departmentId, departmentName, requestedRole = 'mentor', uidCode = '', school = 'School of Computing and Artificial Intelligence') {
    if (!departmentId) {
      throw new Error('A department must be selected to register.');
    }
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const profile = {
      id: cred.user.uid,
      email,
      name,
      uidCode: uidCode || `LPU-UID-${Math.floor(1000 + Math.random() * 9000)}`,
      designation: designation || 'Faculty Member',
      role: requestedRole,
      isAlsoMentor: requestedRole === 'hod',
      isVerified: false, // Default unverified — requires HOD or Admin approval
      isActive: true,
      departmentId,
      departmentName: departmentName || '',
      school: school || 'School of Computing and Artificial Intelligence',
      university: 'Lovely Professional University (LPU)',
      assignedStudents: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', cred.user.uid), profile);
    return profile;
  }

  async function updateUserRole(userId, newRole, isAlsoMentor = false) {
    await setDoc(doc(db, 'users', userId), {
      role: newRole,
      isAlsoMentor: newRole === 'hod' ? isAlsoMentor : true,
      updatedAt: serverTimestamp(),
    }, { merge: true });
    if (userProfile && userProfile.id === userId) {
      setUserProfile(prev => ({ ...prev, role: newRole, isAlsoMentor }));
    }
  }

  async function toggleVerifyUser(userId, isVerified) {
    await setDoc(doc(db, 'users', userId), {
      isVerified,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }

  async function logout() {
    try {
      await signOut(auth);
    } catch (e) {}
    setUser(null);
    setUserProfile(null);
  }

  async function createUser(email, password, profileData) {
    // Create the new Auth account on an isolated secondary app instance so
    // the admin/HOD performing this action is NOT signed out of their own session
    // (the Firebase JS SDK signs in whichever user was just created on a given app).
    const secondaryApp = initializeApp(firebaseConfig, `Secondary-${Date.now()}`);
    const secondaryAuth = getAuth(secondaryApp);
    let uid;
    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
      uid = cred.user.uid;
      await signOut(secondaryAuth);
    } finally {
      await deleteApp(secondaryApp);
    }

    await setDoc(doc(db, 'users', uid), {
      ...profileData,
      isActive: true,
      assignedStudents: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true });

    return uid;
  }

  const isHOS = userProfile?.role === 'admin' || userProfile?.role === 'school_admin';
  const isAdmin = isHOS;
  
  const isHOD = userProfile?.role === 'hod';
  const isMentor = userProfile?.role === 'mentor';
  const isStudent = userProfile?.role === 'student';

  const isAlsoMentor = isHOD && userProfile?.isAlsoMentor === true;
  const canActAsMentor = isMentor || isAlsoMentor;
  const departmentId = userProfile?.departmentId;

  async function refreshUserProfile() {
    if (user?.uid) {
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          setUserProfile({ id: userDoc.id, ...userDoc.data() });
        }
      } catch (err) {
        console.warn('Failed to refresh user profile:', err);
      }
    }
  }

  const value = {
    user, userProfile, loading, refreshUserProfile, setUserProfile,
    login, loginWithGoogle, resetPassword, registerAccount, updateUserRole, toggleVerifyUser, logout, createUser,
    isHOS, isAdmin, isHOD, isMentor, isStudent, isAlsoMentor, canActAsMentor,
    departmentId,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
