import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import { getStorage } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js";

const firebaseConfig = {
  apiKey: "AIzaSyAmGFBDiMt_j80k7jlULhkNmG9i82rZKDI",
  authDomain: "elora-shop-f08bc.firebaseapp.com",
  projectId: "elora-shop-f08bc",
  storageBucket: "elora-shop-f08bc.firebasestorage.app",
  messagingSenderId: "296945267975",
  appId: "1:296945267975:web:5868b22bba9e9b534f81a2"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, "us-central1");
