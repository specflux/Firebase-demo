// Login / signup for login.html
import { auth, db, setMessage, friendlyError, homeFor } from "./common.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const tabLogin = document.getElementById("tab-login");
const tabSignup = document.getElementById("tab-signup");
const message = document.getElementById("auth-message");

// Someone who signs up/logs in here shouldn't bounce straight back out.
let submitting = false;

/* ---------------- Tabs ---------------- */
function showTab(which) {
  const login = which === "login";
  tabLogin.classList.toggle("active", login);
  tabSignup.classList.toggle("active", !login);
  loginForm.classList.toggle("hidden", !login);
  signupForm.classList.toggle("hidden", login);
  setMessage(message, "");
}

tabLogin.addEventListener("click", () => showTab("login"));
tabSignup.addEventListener("click", () => showTab("signup"));

// ?mode=signup opens straight on the signup tab (used by the homepage CTA).
const params = new URLSearchParams(window.location.search);
if (params.get("mode") === "signup") showTab("signup");
if (params.get("error") === "profile") {
  setMessage(message, "We couldn't find your profile. Please sign up again.", "error");
}

/* ---------------- Sign up ---------------- */
signupForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("signup-submit");

  const name = document.getElementById("signup-name").value.trim();
  const email = document.getElementById("signup-email").value.trim();
  const password = document.getElementById("signup-password").value;
  const role = signupForm.querySelector("input[name=role]:checked").value;

  if (!name) {
    setMessage(message, "Please enter your full name.", "error");
    return;
  }

  submitting = true;
  btn.disabled = true;
  setMessage(message, "Creating your account…");

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });

    // The role lives on the profile document — security rules read it from here.
    await setDoc(doc(db, "users", cred.user.uid), {
      displayName: name,
      email,
      role,
      createdAt: serverTimestamp(),
    });

    window.location.replace(homeFor(role));
  } catch (err) {
    submitting = false;
    btn.disabled = false;
    setMessage(message, friendlyError(err), "error");
  }
});

/* ---------------- Log in ---------------- */
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("login-submit");

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  submitting = true;
  btn.disabled = true;
  setMessage(message, "Signing you in…");

  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const snap = await getDoc(doc(db, "users", cred.user.uid));
    const role = snap.exists() ? snap.data().role : "student";
    window.location.replace(homeFor(role));
  } catch (err) {
    submitting = false;
    btn.disabled = false;
    setMessage(message, friendlyError(err), "error");
  }
});

/* ---------------- Already signed in? ---------------- */
onAuthStateChanged(auth, async (user) => {
  if (!user || submitting) return;
  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    if (snap.exists()) window.location.replace(homeFor(snap.data().role));
  } catch {
    /* stay on the login page and let them try again */
  }
});
