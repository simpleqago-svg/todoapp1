const express = require("express");
const path = require("node:path");
const { openDb, initDb, run, get, all } = require("./db");

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

function isValidStatus(status) {
  return status === "todo" || status === "done";
}

function createApp(db) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(process.cwd(), "public")));

  app.get("/tasks", async (req, res) => {
    try {
      const tasks = await all(
        db,
        "SELECT id, title, status, createdAt FROM tasks ORDER BY id DESC"
      );
      res.json(tasks);
    } catch (err) {
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  app.post("/tasks", async (req, res) => {
    try {
      const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
      const statusRaw = req.body?.status;
      const status = statusRaw == null ? "todo" : statusRaw;

      if (!title) {
        return res.status(400).json({ error: "title is required" });
      }
      if (!isValidStatus(status)) {
        return res.status(400).json({ error: "status must be 'todo' or 'done'" });
      }

      const createdAt = new Date().toISOString();
      const result = await run(
        db,
        "INSERT INTO tasks (title, status, createdAt) VALUES (?, ?, ?)",
        [title, status, createdAt]
      );

      const task = await get(
        db,
        "SELECT id, title, status, createdAt FROM tasks WHERE id = ?",
        [result.lastID]
      );

      res.status(201).json(task);
    } catch (err) {
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  app.get("/tasks/:id", async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "id must be a positive integer" });
      }

      const task = await get(
        db,
        "SELECT id, title, status, createdAt FROM tasks WHERE id = ?",
        [id]
      );
      if (!task) return res.status(404).json({ error: "Not Found" });
      res.json(task);
    } catch (err) {
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  app.patch("/tasks/:id", async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "id must be a positive integer" });
      }

      const existing = await get(db, "SELECT id FROM tasks WHERE id = ?", [id]);
      if (!existing) return res.status(404).json({ error: "Not Found" });

      const hasTitle = Object.prototype.hasOwnProperty.call(req.body ?? {}, "title");
      const hasStatus = Object.prototype.hasOwnProperty.call(req.body ?? {}, "status");
      if (!hasTitle && !hasStatus) {
        return res.status(400).json({ error: "provide 'title' and/or 'status'" });
      }

      const updates = [];
      const params = [];

      if (hasTitle) {
        const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
        if (!title) return res.status(400).json({ error: "title must be a non-empty string" });
        updates.push("title = ?");
        params.push(title);
      }

      if (hasStatus) {
        const status = req.body.status;
        if (!isValidStatus(status)) {
          return res.status(400).json({ error: "status must be 'todo' or 'done'" });
        }
        updates.push("status = ?");
        params.push(status);
      }

      params.push(id);
      await run(db, `UPDATE tasks SET ${updates.join(", ")} WHERE id = ?`, params);

      const task = await get(
        db,
        "SELECT id, title, status, createdAt FROM tasks WHERE id = ?",
        [id]
      );
      res.json(task);
    } catch (err) {
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  app.delete("/tasks/:id", async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "id must be a positive integer" });
      }

      const existing = await get(db, "SELECT id FROM tasks WHERE id = ?", [id]);
      if (!existing) return res.status(404).json({ error: "Not Found" });

      await run(db, "DELETE FROM tasks WHERE id = ?", [id]);
      res.status(204).send();
    } catch (err) {
      res.status(500).json({ error: "Internal Server Error" });
    }
  });
  return app;
}

async function main() {
  const db = openDb();
  await initDb(db);

  const app = createApp(db);
  app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Tasks API listening on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  main().catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exitCode = 1;
  });
}

module.exports = { createApp };

