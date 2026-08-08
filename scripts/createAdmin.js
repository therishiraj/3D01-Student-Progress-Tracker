// Node.js CLI script to create the initial verified Super Admin account in Firebase
// Usage: node scripts/createAdmin.js <email> <password> "<fullName>" [departmentId] [uidCode] [school]

import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function loadEnv() {
  try {
    const envPath = resolve(__dirname, '../.env');
    const envContent = readFileSync(envPath, 'utf8');
    const env = {};
    envContent.split('\n').forEach(line => {
      const parts = line.split('=');
      if (parts.length >= 2) {
        env[parts[0].trim()] = parts.slice(1).join('=').trim();
      }
    });
    return env;
  } catch (e) {
    return process.env;
  }
}

const env = loadEnv();

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

const args = process.argv.slice(2);
const email = args[0];
const password = args[1];
const name = args[2] || 'Hitesh Jangid';
const departmentId = args[3] || 'dept_aiml';
const uidCode = args[4] || '35146';
const school = args[5] || 'School of Computing and Artificial Intelligence';

if (!email || !password) {
  console.log('\n❌ Usage: node scripts/createAdmin.js <email> <password> "<fullName>" [departmentId] [uidCode] [school]\n');
  process.exit(1);
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function bootstrapAdmin() {
  console.log(`\n🚀 Creating/Updating Super Admin account for ${email}...`);
  let uid;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    uid = cred.user.uid;
  } catch (err) {
    if (err.code === 'auth/email-already-in-use') {
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        uid = cred.user.uid;
        console.log(`ℹ️ Existing Firebase Auth account found for ${email}. Overwriting profile data...`);
      } catch (loginErr) {
        console.error(`❌ Account exists in Auth but login failed:`, loginErr.message);
        process.exit(1);
      }
    } else {
      console.error('\n❌ Failed to create Super Admin:', err.message || err);
      process.exit(1);
    }
  }

  const adminProfile = {
    id: uid,
    uidCode,
    email: email.toLowerCase(),
    name,
    role: 'admin',
    isAlsoMentor: true,
    isVerified: true, // Super Admin pre-verified
    isActive: true,
    departmentId,
    departmentName: 'Artificial Intelligence & Machine Learning',
    school,
    university: 'Lovely Professional University (LPU)',
    designation: 'University System Administrator',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await setDoc(doc(db, 'users', uid), adminProfile);
  console.log(`\n✅ SUCCESS! Verified Super Admin created/updated successfully.`);
  console.log(`   Staff UID: ${uidCode}`);
  console.log(`   Email: ${email}`);
  console.log(`   Name: ${name}`);
  console.log(`   University: Lovely Professional University (LPU)`);
  console.log(`   School: ${school}`);
  console.log(`   Department: Artificial Intelligence & Machine Learning`);
  console.log(`   Role: admin (Verified)\n`);
  process.exit(0);
}

bootstrapAdmin();
