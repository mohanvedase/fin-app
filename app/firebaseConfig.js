import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  // Replace these with the actual strings from your Firebase Console
  apiKey:"AIzaSyD4EykvQp11jj6cFhL_RjxobAdhv30K8Es", 
  authDomain:"test-dashboard-3dafd.firebaseapp.com",
  projectId:"test-dashboard-3dafd",
  storageBucket:"test-dashboard-3dafd.appspot.com",
  messagingSenderId:"235220327350",
  appId:"1:235220327350:web:b0d038b07dc02efcebbf17",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);

export { db, auth, storage };