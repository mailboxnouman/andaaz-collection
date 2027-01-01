// Replace these placeholders with the Firebase Web App config from Project settings.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-storage.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-functions.js";
export const firebaseConfig = {
    apiKey: "AIzaSyDh8i1VxZy6FntXoewK5RTwyHEbG7lFCtw",
    authDomain: "andaaz-collection.firebaseapp.com",
    projectId: "andaaz-collection",
    storageBucket: "andaaz-collection.firebasestorage.app",
    messagingSenderId: "876415965013",
    appId: "1:876415965013:web:f3923544525d4241a301dc",
    measurementId: "G-GTL51YXTK7"
  };
export const configured = !config.apiKey.startsWith("YOUR_");
const app = initializeApp(config);
export const auth = getAuth(app), db = getFirestore(app), storage = getStorage(app), functions = getFunctions(app, "asia-south1");
