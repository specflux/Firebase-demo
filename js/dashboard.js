// Dashboard logic: routes to lecturer or student view based on the user's role.
import { auth, db, storage } from "./firebase-config.js";
import {
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc,
  getDoc,
  addDoc,
  getDocs,
  collection,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  ref,
  uploadBytes,
  getDownloadURL,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const userInfo = document.getElementById("user-info");
const dashMessage = document.getElementById("dash-message");
const lecturerView = document.getElementById("lecturer-view");
const studentView = document.getElementById("student-view");

let currentUser = null;
let currentProfile = null;

// --- Helpers -----------------------------------------------------------------
function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function flash(text, isError = false) {
  dashMessage.textContent = text;
  dashMessage.classList.toggle("error", isError);
  if (text) setTimeout(() => (dashMessage.textContent = ""), 4000);
}

function fmtDate(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString();
}

// Trigger a browser download of a text note as a .txt file.
function downloadText(filename, content) {
  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// --- Auth gate ---------------------------------------------------------------
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }
  currentUser = user;

  const snap = await getDoc(doc(db, "users", user.uid));
  if (!snap.exists()) {
    flash("No profile found for this account.", true);
    return;
  }
  currentProfile = snap.data();
  userInfo.textContent = `${currentProfile.displayName || user.email} (${currentProfile.role})`;

  if (currentProfile.role === "lecturer") {
    lecturerView.classList.remove("hidden");
    initLecturer();
  } else {
    studentView.classList.remove("hidden");
    initStudent();
  }
});

document.getElementById("logout-btn").addEventListener("click", () => signOut(auth));

// ============================================================================
//  LECTURER
// ============================================================================
function initLecturer() {
  const materialForm = document.getElementById("material-form");
  const assignmentForm = document.getElementById("assignment-form");

  materialForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("material-title").value.trim();
    const description = document.getElementById("material-desc").value.trim();
    const content = document.getElementById("material-content").value.trim();
    const fileInput = document.getElementById("material-file");
    const file = fileInput.files[0];

    if (!content && !file) {
      flash("Add some notes or attach a file.", true);
      return;
    }

    try {
      let fileData = {};
      if (file) fileData = await uploadFile(`materials/${currentUser.uid}`, file);

      await addDoc(collection(db, "materials"), {
        title,
        description,
        content,
        ...fileData,
        createdBy: currentUser.uid,
        createdByName: currentProfile.displayName || currentUser.email,
        createdAt: serverTimestamp(),
      });

      materialForm.reset();
      flash("Material uploaded.");
      loadLecturerMaterials();
    } catch (err) {
      flash(err.message, true);
    }
  });

  assignmentForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("assignment-title").value.trim();
    const description = document.getElementById("assignment-desc").value.trim();
    const dueDate = document.getElementById("assignment-due").value;

    try {
      await addDoc(collection(db, "assignments"), {
        title,
        description,
        dueDate,
        createdBy: currentUser.uid,
        createdByName: currentProfile.displayName || currentUser.email,
        createdAt: serverTimestamp(),
      });
      assignmentForm.reset();
      flash("Assignment created.");
      loadLecturerAssignments();
    } catch (err) {
      flash(err.message, true);
    }
  });

  loadLecturerMaterials();
  loadLecturerAssignments();
}

async function loadLecturerMaterials() {
  const container = document.getElementById("lecturer-materials");
  const materials = await fetchAll("materials");
  container.innerHTML = materials.length
    ? materials.map(materialCard).join("")
    : "<p class='empty'>No materials yet.</p>";
  wireMaterialDownloads(container, materials);
}

async function loadLecturerAssignments() {
  const container = document.getElementById("lecturer-assignments");
  const assignments = await fetchAll("assignments");
  if (!assignments.length) {
    container.innerHTML = "<p class='empty'>No assignments yet.</p>";
    return;
  }

  // Load submissions per assignment.
  const cards = [];
  for (const a of assignments) {
    const subsSnap = await getDocs(
      query(collection(db, "submissions"), where("assignmentId", "==", a.id))
    );
    const subs = subsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    cards.push(assignmentCardLecturer(a, subs));
  }
  container.innerHTML = cards.join("");
}

function assignmentCardLecturer(a, subs) {
  const subList = subs.length
    ? `<ul class="subs">${subs.map((s) => `
        <li>
          <strong>${esc(s.studentName)}</strong>
          <span class="muted">${fmtDate(s.submittedAt)}</span>
          ${s.content ? `<p>${esc(s.content)}</p>` : ""}
          ${s.fileUrl ? `<a href="${esc(s.fileUrl)}" target="_blank" rel="noopener">📎 ${esc(s.fileName)}</a>` : ""}
        </li>`).join("")}</ul>`
    : "<p class='empty'>No submissions yet.</p>";

  return `
    <div class="card">
      <h4>${esc(a.title)}</h4>
      ${a.dueDate ? `<p class="muted">Due: ${esc(a.dueDate)}</p>` : ""}
      <p>${esc(a.description)}</p>
      <details>
        <summary>${subs.length} submission(s)</summary>
        ${subList}
      </details>
    </div>`;
}

// ============================================================================
//  STUDENT
// ============================================================================
function initStudent() {
  loadStudentMaterials();
  loadStudentAssignments();
}

async function loadStudentMaterials() {
  const container = document.getElementById("student-materials");
  const materials = await fetchAll("materials");
  container.innerHTML = materials.length
    ? materials.map(materialCard).join("")
    : "<p class='empty'>No materials available yet.</p>";
  wireMaterialDownloads(container, materials);
}

async function loadStudentAssignments() {
  const container = document.getElementById("student-assignments");
  const assignments = await fetchAll("assignments");
  if (!assignments.length) {
    container.innerHTML = "<p class='empty'>No assignments yet.</p>";
    return;
  }

  // Which assignments has this student already submitted?
  const mySubsSnap = await getDocs(
    query(collection(db, "submissions"), where("studentId", "==", currentUser.uid))
  );
  const submittedIds = new Set(mySubsSnap.docs.map((d) => d.data().assignmentId));

  container.innerHTML = assignments
    .map((a) => assignmentCardStudent(a, submittedIds.has(a.id)))
    .join("");

  // Wire up submit forms.
  assignments.forEach((a) => {
    const form = document.getElementById(`submit-${a.id}`);
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = form.querySelector("textarea").value.trim();
      const file = form.querySelector("input[type=file]").files[0];
      if (!text && !file) {
        flash("Add an answer or attach a file before submitting.", true);
        return;
      }
      try {
        let fileData = {};
        if (file) fileData = await uploadFile(`submissions/${currentUser.uid}`, file);
        await addDoc(collection(db, "submissions"), {
          assignmentId: a.id,
          assignmentTitle: a.title,
          studentId: currentUser.uid,
          studentName: currentProfile.displayName || currentUser.email,
          content: text,
          ...fileData,
          submittedAt: serverTimestamp(),
        });
        flash("Submitted!");
        loadStudentAssignments();
      } catch (err) {
        flash(err.message, true);
      }
    });
  });
}

function assignmentCardStudent(a, alreadySubmitted) {
  const submitBlock = alreadySubmitted
    ? "<p class='badge'>✓ Submitted</p>"
    : `<form id="submit-${a.id}" class="form inline">
         <textarea rows="3" placeholder="Type your answer…"></textarea>
         <input type="file" />
         <button type="submit" class="btn primary">Submit</button>
       </form>`;

  return `
    <div class="card">
      <h4>${esc(a.title)}</h4>
      ${a.dueDate ? `<p class="muted">Due: ${esc(a.dueDate)}</p>` : ""}
      <p>${esc(a.description)}</p>
      ${submitBlock}
    </div>`;
}

// ============================================================================
//  SHARED
// ============================================================================
function materialCard(m) {
  const fileLink = m.fileUrl
    ? `<a href="${esc(m.fileUrl)}" target="_blank" rel="noopener" class="btn ghost sm">⬇ Download file</a>`
    : "";
  const noteBtn = m.content
    ? `<button class="btn ghost sm" data-download="${esc(m.id)}">⬇ Download notes</button>`
    : "";

  return `
    <div class="card">
      <h4>${esc(m.title)}</h4>
      ${m.description ? `<p class="muted">${esc(m.description)}</p>` : ""}
      ${m.content ? `<pre class="note">${esc(m.content)}</pre>` : ""}
      <p class="muted small">By ${esc(m.createdByName)} · ${fmtDate(m.createdAt)}</p>
      <div class="actions">${fileLink} ${noteBtn}</div>
    </div>`;
}

// Attach click handlers for the "Download notes" buttons.
function wireMaterialDownloads(container, materials) {
  container.querySelectorAll("[data-download]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = materials.find((x) => x.id === btn.dataset.download);
      if (m) downloadText(`${m.title || "notes"}.txt`, m.content);
    });
  });
}

// Fetch a whole collection, newest first.
async function fetchAll(name) {
  const snap = await getDocs(query(collection(db, name), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// Upload a file to Storage and return its metadata.
async function uploadFile(pathPrefix, file) {
  const safeName = file.name.replace(/[^\w.\-]/g, "_");
  const path = `${pathPrefix}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  const fileUrl = await getDownloadURL(storageRef);
  return { fileUrl, fileName: file.name, filePath: path };
}
