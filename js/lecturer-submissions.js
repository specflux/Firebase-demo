// Lecturer → every submission, grouped under its assignment.
import {
  db,
  requireAuth,
  esc,
  fmtRelative,
  fmtBytes,
  friendlyError,
  fetchAll,
} from "./common.js";
import {
  collection,
  getDocs,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const listEl = document.getElementById("submissions-list");

await requireAuth("lecturer");

let assignments = [];
let submissions = [];

try {
  assignments = await fetchAll("assignments");
  const snap = await getDocs(collection(db, "submissions"));
  submissions = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
} catch (err) {
  listEl.innerHTML = `<div class="empty-state">${esc(friendlyError(err))}</div>`;
  throw err;
}

/* ---------------- Metrics ---------------- */
const byAssignment = new Map(assignments.map((a) => [a.id, a]));
const lateCount = submissions.filter((s) => {
  const a = byAssignment.get(s.assignmentId);
  if (!a?.dueDate || !s.submittedAt?.toDate) return false;
  return s.submittedAt.toDate() > new Date(`${a.dueDate}T23:59:59`);
}).length;

document.getElementById("metric-total").textContent = submissions.length;
document.getElementById("metric-assignments").textContent = assignments.length;
document.getElementById("metric-students").textContent = new Set(
  submissions.map((s) => s.studentId)
).size;
document.getElementById("metric-late").textContent = lateCount;

/* ---------------- Render ---------------- */
if (!assignments.length) {
  listEl.innerHTML = `<div class="empty-state">No assignments yet. Create one to start collecting work.</div>`;
} else {
  listEl.innerHTML = assignments.map(section).join("");
}

function section(a) {
  const mine = submissions
    .filter((s) => s.assignmentId === a.id)
    .sort((x, y) => (y.submittedAt?.seconds || 0) - (x.submittedAt?.seconds || 0));

  const body = mine.length
    ? mine.map((s) => row(s, a)).join("")
    : `<div class="empty-state">No submissions for this assignment yet.</div>`;

  return `
    <section class="card" style="margin-bottom: 18px;">
      <div class="page-header">
        <h3>${esc(a.title)}</h3>
        <span class="status-pill ${mine.length ? "success" : "warning"}">
          ${mine.length} submission${mine.length === 1 ? "" : "s"}
        </span>
      </div>
      <div class="breadcrumbs" style="margin-bottom: 10px;">
        ${esc(a.subject || "General")} • Due ${a.dueDate ? esc(a.dueDate) : "—"}
      </div>
      ${body}
    </section>`;
}

function row(s, a) {
  const late =
    a.dueDate && s.submittedAt?.toDate && s.submittedAt.toDate() > new Date(`${a.dueDate}T23:59:59`);

  return `
    <div class="submission-item">
      <div style="display:flex; justify-content:space-between; gap:12px; align-items:center;">
        <strong>${esc(s.studentName)}</strong>
        <span class="status-pill ${late ? "danger" : "success"}">
          ${late ? "Late" : "On time"} • ${fmtRelative(s.submittedAt)}
        </span>
      </div>
      ${s.content ? `<pre class="note-body">${esc(s.content)}</pre>` : ""}
      ${
        s.fileUrl
          ? `<div class="quick-actions">
               <a class="btn btn-secondary" href="${esc(s.fileUrl)}" target="_blank" rel="noopener">
                 📎 ${esc(s.fileName)}${s.fileSize ? ` (${fmtBytes(s.fileSize)})` : ""}
               </a>
             </div>`
          : ""
      }
    </div>`;
}
