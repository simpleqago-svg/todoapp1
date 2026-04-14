const request = require("supertest");
const { openDb, initDb, get } = require("../src/db");
const { createApp } = require("../src/server");

describe("Tasks API", () => {
  test("create -> list -> get -> patch -> delete", async () => {
    const db = openDb(":memory:");
    await initDb(db);
    const app = createApp(db);

    // empty
    const empty = await request(app).get("/tasks");
    expect(empty.statusCode).toBe(200);
    expect(empty.body).toEqual([]);

    // create
    const created = await request(app)
      .post("/tasks")
      .send({ title: "first", status: "todo" })
      .set("Content-Type", "application/json");
    expect(created.statusCode).toBe(201);
    expect(created.body).toEqual(
      expect.objectContaining({
        id: expect.any(Number),
        title: "first",
        status: "todo",
        createdAt: expect.any(String)
      })
    );
    const id = created.body.id;

    // list has it
    const list = await request(app).get("/tasks");
    expect(list.statusCode).toBe(200);
    expect(list.body.length).toBe(1);
    expect(list.body[0].id).toBe(id);

    // get by id
    const byId = await request(app).get(`/tasks/${id}`);
    expect(byId.statusCode).toBe(200);
    expect(byId.body.id).toBe(id);

    // patch title + status
    const patched = await request(app)
      .patch(`/tasks/${id}`)
      .send({ title: "renamed", status: "done" })
      .set("Content-Type", "application/json");
    expect(patched.statusCode).toBe(200);
    expect(patched.body.title).toBe("renamed");
    expect(patched.body.status).toBe("done");

    // delete
    const del = await request(app).delete(`/tasks/${id}`);
    expect(del.statusCode).toBe(204);

    // 404 after delete
    const missing = await request(app).get(`/tasks/${id}`);
    expect(missing.statusCode).toBe(404);

    // db really empty
    const anyRow = await get(db, "SELECT id FROM tasks LIMIT 1");
    expect(anyRow).toBeNull();
  });

  test("validation errors", async () => {
    const db = openDb(":memory:");
    await initDb(db);
    const app = createApp(db);

    const badCreate = await request(app)
      .post("/tasks")
      .send({ title: "", status: "todo" })
      .set("Content-Type", "application/json");
    expect(badCreate.statusCode).toBe(400);

    const badStatus = await request(app)
      .post("/tasks")
      .send({ title: "x", status: "nope" })
      .set("Content-Type", "application/json");
    expect(badStatus.statusCode).toBe(400);

    const badId = await request(app).get("/tasks/abc");
    expect(badId.statusCode).toBe(400);
  });
});

