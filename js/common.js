// Shared helpers used by every page: auth guard, page chrome, formatting,
// toasts, and Firestore/Storage utilities.
import { auth, db, storage } from "./firebase-config.js";
import {
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  orderBy,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  ref,
  uploadBytes,
  getDownloadURL,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

export { auth, db, storage };

/* ------------------------------------------------------------------ *
 * Formatting                                                          *
 * ------------------------------------------------------------------ */

/** Escape a value for safe interpolation into innerHTML. */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

/** Firestore Timestamp (or date-ish value) -> "12 Aug 2026". */
export function fmtDate(value) {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Relative time, e.g. "2h ago". Falls back to a date for anything older. */
export function fmtRelative(value) {
  const d = toDate(value);
  if (!d) return "—";
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  if (mins < 10080) return `${Math.round(mins / 1440)}d ago`;
  return fmtDate(value);
}

function toDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** A due date is "overdue" once the day has fully passed. */
export function isOverdue(dueDate) {
  if (!dueDate) return false;
  const due = new Date(`${dueDate}T23:59:59`);
  return !Number.isNaN(due.getTime()) && due.getTime() < Date.now();
}

export function initials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
}

export function fmtBytes(bytes) {
  if (!bytes && bytes !== 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

/* ------------------------------------------------------------------ *
 * Toast                                                               *
 * ------------------------------------------------------------------ */

export function toast(message) {
  const node = document.getElementById("toast");
  if (!node) return;
  node.textContent = message;
  node.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => node.classList.remove("show"), 2600);
}

/** Write a message into a form's inline status line. */
export function setMessage(el, text, kind = "") {
  if (!el) return;
  el.textContent = text;
  el.classList.remove("error", "success");
  if (kind) el.classList.add(kind);
}

/** Turn a Firebase error into something a human can read. */
export function friendlyError(err) {
  const code = err?.code || "";
  const map = {
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/invalid-email": "That email address doesn't look right.",
    "auth/user-not-found": "No account found with that email.",
    "auth/wrong-password": "Incorrect email or password.",
    "auth/email-already-in-use": "An account with that email already exists.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Please try again shortly.",
    "auth/network-request-failed": "Network problem — check your connection.",
    "permission-denied": "You don't have permission to do that.",
    "storage/unauthorized": "File uploads aren't enabled for this account yet.",
    "storage/retry-limit-exceeded": "Upload timed out. Please try again.",
  };
  if (map[code]) return map[code];
  return String(err?.message || "Something went wrong.")
    .replace(/^Firebase:\s*/, "")
    .replace(/\s*\(auth\/[^)]+\)\.?$/, "");
}

/* ------------------------------------------------------------------ *
 * Auth guard + page chrome                                            *
 * ------------------------------------------------------------------ */

/**
 * Gate a page behind sign-in and (optionally) a role.
 * Resolves with { user, profile } once the visitor is allowed to be here;
 * otherwise redirects and never resolves.
 */
export function requireAuth(requiredRole) {
  return new Promise((resolve) => {
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        window.location.replace("login.html");
        return;
      }

      let profile;
      try {
        const snap = await getDoc(doc(db, "users", user.uid));
        profile = snap.exists() ? snap.data() : null;
      } catch (err) {
        console.error("Failed to load profile", err);
      }

      if (!profile) {
        // Signed in but no profile document — nothing sensible to show.
        await signOut(auth);
        window.location.replace("login.html?error=profile");
        return;
      }

      if (requiredRole && profile.role !== requiredRole) {
        window.location.replace(homeFor(profile.role));
        return;
      }

      paintChrome(user, profile);
      resolve({ user, profile });
    });
  });
}

export function homeFor(role) {
  return role === "lecturer" ? "lecturer-dashboard.html" : "student-dashboard.html";
}

/** Fill in the user chip, wire logout, highlight the active nav link. */
function paintChrome(user, profile) {
  const name = profile.displayName || user.email;

  document.querySelectorAll("[data-user-name]").forEach((el) => {
    el.textContent = name;
  });
  document.querySelectorAll("[data-user-role]").forEach((el) => {
    el.textContent = profile.role === "lecturer" ? "Lecturer" : "Student";
  });
  document.querySelectorAll("[data-user-initials]").forEach((el) => {
    el.textContent = initials(name);
  });

  document.querySelectorAll("[data-logout]").forEach((el) => {
    el.addEventListener("click", async (e) => {
      e.preventDefault();
      await signOut(auth);
      window.location.replace("login.html");
    });
  });

  const here = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".sidebar-nav a").forEach((link) => {
    const target = link.getAttribute("href");
    link.classList.toggle("active", target === here);
  });

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
}

/* ------------------------------------------------------------------ *
 * Data helpers                                                        *
 * ------------------------------------------------------------------ */

/** Read a whole collection, newest first. */
export async function fetchAll(name, field = "createdAt") {
  const snap = await getDocs(query(collection(db, name), orderBy(field, "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Upload a file to Storage and return metadata to save alongside the doc. */
export async function uploadFile(pathPrefix, file) {
  const safeName = file.name.replace(/[^\w.\-]+/g, "_");
  const path = `${pathPrefix}/${Date.now()}_${safeName}`;
  await uploadBytes(ref(storage, path), file);
  return {
    fileUrl: await getDownloadURL(ref(storage, path)),
    fileName: file.name,
    fileSize: file.size,
    filePath: path,
  };
}

/** Download a text note as a .txt file, no server round-trip needed. */
export function downloadText(filename, content) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.replace(/[^\w.\- ]+/g, "_") || "notes.txt";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Wire a drag & drop upload area to a hidden file input. */
export function initDropzone({ area, input, preview, nameEl, metaEl }) {
  if (!area || !input) return;

  const show = (file) => {
    if (!file) return;
    if (nameEl) nameEl.textContent = file.name;
    if (metaEl) metaEl.textContent = `${file.type || "Document"} · ${fmtBytes(file.size)}`;
    if (preview) preview.style.display = "block";
    area.classList.add("active");
  };

  area.addEventListener("click", (e) => {
    if (!e.target.closest("button, a")) input.click();
  });
  area.addEventListener("dragover", (e) => {
    e.preventDefault();
    area.classList.add("active");
  });
  area.addEventListener("dragleave", () => area.classList.remove("active"));
  area.addEventListener("drop", (e) => {
    e.preventDefault();
    area.classList.remove("active");
    if (e.dataTransfer.files.length) {
      input.files = e.dataTransfer.files;
      show(e.dataTransfer.files[0]);
    }
  });
  input.addEventListener("change", () => show(input.files[0]));
}
