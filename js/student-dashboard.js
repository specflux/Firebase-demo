// Student → overview of what's available and what's still outstanding.
import {
  db,
  requireAuth,
  esc,
  fmtDate,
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

const { user } = await requireAuth("student");

const set = (id, value) => {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
};

const fill = (id, html) => {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
};

try {
  const [materials, assignments, subSnap] = await Promise.all([
    fetchAll("materials"),
    fetchAll("assignments"),
    getDocs(query(collection(db, "submissions"), where("studentId", "==", user.uid))),
  ]);

  const submittedIds = new Set(subSnap.docs.map((d) => d.data().assignmentId));
  const pending = assignments.filter((a) => !submittedIds.has(a.id));

  set("metric-materials", materials.length);
  set("metric-assignments", assignments.length);
  set("metric-submitted", submittedIds.size);
  set("metric-pending", pending.length);

  /* Upcoming deadlines — outstanding work, soonest due date first. */
  const upcoming = [...pending].sort((a, b) => {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  fill(
    "upcoming-assignments",
    upcoming.length
      ? upcoming
          .slice(0, 5)
          .map((a) => {
            const overdue = isOverdue(a.dueDate);
            return `<li>
              <span>${esc(a.title)}<br /><span class="meta-line">${esc(
                a.subject || "General"
              )}</span></span>
              <span class="status-pill ${overdue ? "danger" : "warning"}">
                ${overdue ? "Overdue" : a.dueDate ? `Due ${esc(a.dueDate)}` : "No due date"}
              </span>
            </li>`;
          })
          .join("")
      : `<li class="empty-state">Nothing outstanding — you're all caught up. 🎉</li>`
  );

  /* Latest materials */
  fill(
    "latest-materials",
    materials.length
      ? materials
          .slice(0, 5)
          .map(
            (m) => `<li>
              <span>${esc(m.title)}<br /><span class="meta-line">${esc(
                m.createdByName
              )}</span></span>
              <span class="meta-line">${fmtDate(m.createdAt)}</span>
            </li>`
          )
          .join("")
      : `<li class="empty-state">No materials published yet.</li>`
  );
} catch (err) {
  const msg = esc(friendlyError(err));
  ["upcoming-assignments", "latest-materials"].forEach((id) =>
    fill(id, `<li class="empty-state">${msg}</li>`)
  );
}
