import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB-jhKPJ9iKM8RYUcqlPU5U4MVxfAH0NAA",
  authDomain: "academicplanner-d6ad5.firebaseapp.com",
  projectId: "academicplanner-d6ad5",
  storageBucket: "academicplanner-d6ad5.firebasestorage.app",
  messagingSenderId: "17145484831",
  appId: "1:17145484831:web:1ec40447bc8050251fa72a",
  measurementId: "G-W0K4DLHQP3"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
