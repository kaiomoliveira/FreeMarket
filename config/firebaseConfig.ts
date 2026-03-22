import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBdpajRNa9PMVMfdlsJN27yoViCUYDSryA",
  authDomain: "freemarket-b1374.firebaseapp.com",
  projectId: "freemarket-b1374",
  storageBucket: "freemarket-b1374.firebasestorage.app",
  messagingSenderId: "26950588787",
  appId: "1:26950588787:web:7e3e577b826cb1e395cd06",
  measurementId: "G-QCQ8TK9KRL",
  BaseUrl: 'https://freemarket-b1374-default-rtdb.firebaseio.com/'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);