import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyBdpajRNa9PMVMfdlsJN27yoViCUYDSryA",
  authDomain: "freemarket-b1374.firebaseapp.com",
  databaseURL: "https://freemarket-b1374-default-rtdb.firebaseio.com",
  projectId: "freemarket-b1374",
  storageBucket: "freemarket-b1374.firebasestorage.app",
  messagingSenderId: "26950588787",
  appId: "1:26950588787:web:7e3e577b826cb1e395cd06",
  measurementId: "G-QCQ8TK9KRL"
};

// Prevenção do erro de "Duplicate App" em Hot Reload
let app;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

// Inicializando os módulos que o restante do aplicativo utiliza!
export const auth = getAuth(app);
export const db = getFirestore(app);
export const rtdb = getDatabase(app);