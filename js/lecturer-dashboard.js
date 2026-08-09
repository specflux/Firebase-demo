// Lecturer → overview metrics and recent activity, all from live data.
import {
  db,
  requireAuth,
  esc,
  fmtDate,
  fmtRelative,
  isOverdue,
  friendlyError,
  fetchAll,
} from "./common.js";
import {
  collection,
  getDocs,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

await requireAuth("lecturer");

const set = (id, value) => {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
};

const fill = (id, html) => {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
};

try {
  const [materials, assignments, subSnap, studentSnap] = await Promise.all([
    fetchAll("materials"),
    fetchAll("assignments"),
    getDocs(collection(db, "submissions")),
    getDocs(query(collection(db, "users"), where("role", "==", "student"))),
  ]);

  const submissions = subSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.submittedAt?.seconds || 0) - (a.submittedAt?.seconds || 0));

  set("metric-materials", materials.length);
  set("metric-assignments", assignments.length);
  set("metric-submissions", submissions.length);
  set("metric-students", studentSnap.size);

  /* Recent submissions */
  fill(
    "recent-submissions",
    submissions.length
      ? submissions
          .slice(0, 5)
          .map(
            (s) => `<li>
              <span>${esc(s.studentName)}<br /><span class="meta-line">${esc(
                s.assignmentTitle || "Assignment"
              )}</span></span>
              <span class="meta-line">${fmtRelative(s.submittedAt)}</span>
            </li>`
          )
          .join("")
      : `<li class="empty-state">No submissions yet.</li>`
  );

  /* Assignments with submission counts */
  const counts = submissions.reduce((acc, s) => {
    acc[s.assignmentId] = (acc[s.assignmentId] || 0) + 1;
    return acc;
  }, {});

  fill(
    "recent-assignments",
    assignments.length
      ? assignments
          .slice(0, 5)
          .map((a) => {
            const n = counts[a.id] || 0;
            const closed = isOverdue(a.dueDate);
            return `<li>
              <span>${esc(a.title)}<br /><span class="meta-line">Due ${
                a.dueDate ? esc(a.dueDate) : "—"
              }</span></span>
              <span class="status-pill ${closed ? "danger" : n ? "success" : "warning"}">
                ${closed ? "Closed" : `${n} in`}
              </span>
            </li>`;
          })
          .join("")
      : `<li class="empty-state">No assignments yet.</li>`
  );

  /* Latest materials */
  fill(
    "recent-materials",
    materials.length
      ? materials
          .slice(0, 5)
          .map(
            (m) => `<li>
              <span>${esc(m.title)}<br /><span class="meta-line">${esc(
                m.subject || "General"
              )}</span></span>
              <span class="meta-line">${fmtDate(m.createdAt)}</span>
            </li>`
          )
          .join("")
      : `<li class="empty-state">No materials yet.</li>`
  );
} catch (err) {
  const msg = esc(friendlyError(err));
  ["recent-submissions", "recent-assignments", "recent-materials"].forEach((id) =>
    fill(id, `<li class="empty-state">${msg}</li>`)
  );
}
