const listEl = document.getElementById("list");
const countPillEl = document.getElementById("countPill");
const refreshBtn = document.getElementById("refreshBtn");
const createForm = document.getElementById("createForm");
const titleInput = document.getElementById("titleInput");
const statusSelect = document.getElementById("statusSelect");
const errorBox = document.getElementById("errorBox");

function setError(message) {
  if (!message) {
    errorBox.hidden = true;
    errorBox.textContent = "";
    return;
  }
  errorBox.hidden = false;
  errorBox.textContent = message;
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function render(tasks) {
  countPillEl.textContent = String(tasks.length);
  listEl.innerHTML = "";

  if (tasks.length === 0) {
    const empty = document.createElement("div");
    empty.className = "row";
    empty.innerHTML = `<div class="rowTitle"><strong>Пока задач нет</strong><div class="rowMeta">Создайте первую задачу выше</div></div>`;
    listEl.appendChild(empty);
    return;
  }

  for (const t of tasks) {
    const row = document.createElement("div");
    row.className = "row";
    const statusClass = t.status === "done" ? "done" : "todo";
    row.innerHTML = `
      <div class="rowTitle">
        <strong>${escapeHtml(t.title)}</strong>
        <div class="rowMeta">#${t.id} • ${formatDate(t.createdAt)}</div>
      </div>
      <div class="rowActions">
        <button class="actionBtn" type="button" data-action="toggle" data-id="${t.id}" data-status="${t.status}">
          ${t.status === "done" ? "Сделать todo" : "Сделать done"}
        </button>
        <button class="actionBtn" type="button" data-action="rename" data-id="${t.id}" data-title="${escapeHtml(
          t.title
        )}">
          Переименовать
        </button>
        <button class="actionBtn danger" type="button" data-action="delete" data-id="${t.id}">
          Удалить
        </button>
        <div class="badge ${statusClass}">${t.status}</div>
      </div>
    `;
    listEl.appendChild(row);
  }
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function fetchTasks() {
  setError("");
  const res = await fetch("/tasks");
  if (!res.ok) throw new Error(`GET /tasks failed: ${res.status}`);
  return await res.json();
}

async function createTask(title, status) {
  setError("");
  const res = await fetch("/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, status })
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.error ? String(data.error) : `POST /tasks failed: ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

async function patchTask(id, patch) {
  setError("");
  const res = await fetch(`/tasks/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch)
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.error ? String(data.error) : `PATCH /tasks/${id} failed: ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

async function deleteTask(id) {
  setError("");
  const res = await fetch(`/tasks/${id}`, { method: "DELETE" });
  if (res.status === 204) return;
  const data = await res.json().catch(() => null);
  const msg = data?.error ? String(data.error) : `DELETE /tasks/${id} failed: ${res.status}`;
  throw new Error(msg);
}

async function refresh() {
  refreshBtn.disabled = true;
  try {
    const tasks = await fetchTasks();
    render(tasks);
  } catch (e) {
    setError(e?.message ?? "Ошибка загрузки");
  } finally {
    refreshBtn.disabled = false;
  }
}

refreshBtn.addEventListener("click", () => refresh());

listEl.addEventListener("click", async (e) => {
  const btn = e.target?.closest?.("button[data-action]");
  if (!btn) return;

  const id = Number(btn.dataset.id);
  const action = btn.dataset.action;

  try {
    btn.disabled = true;

    if (action === "toggle") {
      const current = btn.dataset.status;
      const next = current === "done" ? "todo" : "done";
      await patchTask(id, { status: next });
      await refresh();
      return;
    }

    if (action === "rename") {
      const currentTitle = btn.dataset.title ?? "";
      const nextTitle = window.prompt("Новое название задачи:", currentTitle);
      if (nextTitle == null) return;
      await patchTask(id, { title: nextTitle });
      await refresh();
      return;
    }

    if (action === "delete") {
      const ok = window.confirm("Удалить задачу? Это действие нельзя отменить.");
      if (!ok) return;
      await deleteTask(id);
      await refresh();
      return;
    }
  } catch (err) {
    setError(err?.message ?? "Ошибка");
  } finally {
    btn.disabled = false;
  }
});

createForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();
  const status = statusSelect.value;
  if (!title) return;

  const submitBtn = createForm.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  try {
    await createTask(title, status);
    titleInput.value = "";
    statusSelect.value = "todo";
    await refresh();
  } catch (err) {
    setError(err?.message ?? "Ошибка создания");
  } finally {
    submitBtn.disabled = false;
    titleInput.focus();
  }
});

refresh();

