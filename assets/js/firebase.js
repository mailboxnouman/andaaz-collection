// Replace these placeholders with the Firebase Web App config from Project settings.
import{initializeApp}from"https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js";
import{getAuth}from"https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";
import{getFirestore}from"https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";
import{getStorage}from"https://www.gstatic.com/firebasejs/12.1.0/firebase-storage.js";
import{getFunctions}from"https://www.gstatic.com/firebasejs/12.1.0/firebase-functions.js";
export const config={apiKey:"YOUR_API_KEY",authDomain:"YOUR_PROJECT.firebaseapp.com",projectId:"YOUR_PROJECT_ID",storageBucket:"YOUR_PROJECT.appspot.com",messagingSenderId:"YOUR_SENDER_ID",appId:"YOUR_APP_ID"};
export const configured=!config.apiKey.startsWith("YOUR_");
const app=initializeApp(config);
export const auth=getAuth(app),db=getFirestore(app),storage=getStorage(app),functions=getFunctions(app,"asia-south1");
