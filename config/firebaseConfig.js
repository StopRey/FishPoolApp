import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// Firebase configuration
// TODO: Replace with your actual Firebase project configuration

const firebaseConfig = {
  apiKey: "AIzaSyAfIkQTSkSa0rEzxsr0Ewn8RnLmCRzke90",
  authDomain: "lab7-pmss.firebaseapp.com",
  projectId: "lab7-pmss",
  storageBucket: "lab7-pmss.firebasestorage.app",
  messagingSenderId: "1089736371686",
  appId: "1:1089736371686:web:3876f594b5dff2276afa27"
};

// Initialize Firebase
let app;
let db;

try {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  console.log('✅ Firebase initialized successfully');
} catch (error) {
  console.error('❌ Firebase initialization error:', error);
}

export { db };

