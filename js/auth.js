// Login / signup logic for index.html
import { auth, db } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc,
  setDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const tabLogin = document.getElementById("tab-login");
const tabSignup = document.getElementById("tab-signup");
const message = document.getElementById("auth-message");

// --- Tab switching -----------------------------------------------------------
tabLogin.addEventListener("click", () => {
  tabLogin.classList.add("active");
  tabSignup.classList.remove("active");
  loginForm.classList.remove("hidden");
  signupForm.classList.add("hidden");
  message.textContent = "";
});

tabSignup.addEventListener("click", () => {
  tabSignup.classList.add("active");
  tabLogin.classList.remove("active");
  signupForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
  message.textContent = "";
});

function showError(err) {
  message.classList.add("error");
  message.textContent = err?.message?.replace("Firebase:", "").trim() || "Something went wrong.";
}

// --- Sign up -----------------------------------------------------------------
signupForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  message.textContent = "";
  message.classList.remove("error");

  const name = document.getElementById("signup-name").value.trim();
  const email = document.getElementById("signup-email").value.trim();
  const password = document.getElementById("signup-password").value;
  const role = document.getElementById("signup-role").value;

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });

    // Store the role and profile in Firestore.
    await setDoc(doc(db, "users", cred.user.uid), {
      displayName: name,
      email,
      role, // "lecturer" or "student"
      createdAt: serverTimestamp(),
    });

    window.location.href = "dashboard.html";
  } catch (err) {
    showError(err);
  }
});

// --- Log in ------------------------------------------------------------------
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  message.textContent = "";
  message.classList.remove("error");

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    window.location.href = "dashboard.html";
  } catch (err) {
    showError(err);
  }
});

// If already signed in, skip straight to the dashboard.
onAuthStateChanged(auth, (user) => {
  if (user) window.location.href = "dashboard.html";
});
