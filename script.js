const API = "http://localhost:3000/todos";

const taskList = document.getElementById("taskList");
const form = document.getElementById("todoForm");
const submitBtn = document.getElementById("submitBtn");
const cancelEdit = document.getElementById("cancelEdit");
const search = document.getElementById("search");
const refreshBtn = document.getElementById("refreshBtn");

let editId = null;
let lastQuery = "";

// --- Load tasks (supports ?q=)
async function loadTasks(q = "") {
  try {
    const url = q ? `${API}?q=${encodeURIComponent(q)}` : API;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed to fetch tasks");
    const data = await res.json();
    renderTasks(data);
  } catch (err) {
    taskList.innerHTML = `<div class="task"><div class="left"><strong>Error:</strong> ${err.message}</div></div>`;
  }
}

// --- Render tasks
function renderTasks(tasks) {
  if (!tasks || tasks.length === 0) {
    taskList.innerHTML = `<div class="task"><div class="left"><em>No tasks found.</em></div></div>`;
    return;
  }

  taskList.innerHTML = "";
  tasks.forEach(t => {
    const el = document.createElement("div");
    el.className = "task" + (t.completed ? " completed" : "");
    el.innerHTML = `
      <div class="left">
        <h3>${escapeHtml(t.title)}</h3>
        <div class="meta">
          <div>${escapeHtml(t.description || "")}</div>
          <div><strong>Category:</strong> ${escapeHtml(t.category || "N/A")}</div>
          <div><strong>Due:</strong> ${t.dueDate || "No date"}</div>
        </div>
      </div>
      <div class="right">
        <div>
          <button data-action="toggle" data-id="${t.id}">${t.completed ? "Undo" : "Complete"}</button>
          <button data-action="edit" data-id="${t.id}">Edit</button>
          <button data-action="delete" data-id="${t.id}" style="color:#b91c1c">Delete</button>
        </div>
        ${t.completed ? '<span class="complete-badge">Completed</span>' : ''}
      </div>
    `;
    taskList.appendChild(el);
  });
}

// small helper to avoid XSS from task text
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

// --- Form submit (create or save edit)
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    title: form.querySelector("#title").value.trim(),
    description: form.querySelector("#description").value.trim(),
    category: form.querySelector("#category").value,
    dueDate: form.querySelector("#dueDate").value || null,
    completed: false
  };
  if (!payload.title) return alert("Title is required");

  try {
    if (editId === null) {
      // create
      const res = await fetch(API, {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("Failed to create");
    } else {
      // update
      const res = await fetch(`${API}/${editId}`, {
        method: "PATCH",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("Failed to update");
      editId = null;
      cancelEdit.classList.add("hidden");
      submitBtn.textContent = "Add Task";
    }
    form.reset();
    loadTasks(lastQuery);
  } catch (err) {
    alert(err.message);
  }
});

// --- Handle task list button clicks (event delegation)
taskList.addEventListener("click", async (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  if (!action || !id) return;

  if (action === "toggle") {
    // get current state quickly then patch toggled value
    try {
      const getRes = await fetch(`${API}/${id}`);
      const task = await getRes.json();
      await fetch(`${API}/${id}`, {
        method: "PATCH",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ completed: !task.completed })
      });
      loadTasks(lastQuery);
    } catch (err) { alert(err.message) }
  }

  if (action === "edit") {
    try {
      const res = await fetch(`${API}/${id}`);
      const t = await res.json();
      form.querySelector("#title").value = t.title || "";
      form.querySelector("#description").value = t.description || "";
      form.querySelector("#category").value = t.category || "personal";
      form.querySelector("#dueDate").value = t.dueDate || "";
      editId = id;
      submitBtn.textContent = "Save Changes";
      cancelEdit.classList.remove("hidden");
      window.scrollTo({top:0,behavior:"smooth"});
    } catch (err) { alert(err.message) }
  }

  if (action === "delete") {
    if (!confirm("Delete this task?")) return;
    try {
      await fetch(`${API}/${id}`, {method:"DELETE"});
      loadTasks(lastQuery);
    } catch (err) { alert(err.message) }
  }
});

// cancel edit
cancelEdit.addEventListener("click", () => {
  editId = null;
  form.reset();
  cancelEdit.classList.add("hidden");
  submitBtn.textContent = "Add Task";
});

// search (debounced)
let to = null;
search.addEventListener("input", (e) => {
  clearTimeout(to);
  to = setTimeout(() => {
    lastQuery = e.target.value.trim();
    loadTasks(lastQuery);
  }, 300);
});

// refresh
refreshBtn.addEventListener("click", () => loadTasks(lastQuery));

// initial load
loadTasks();
