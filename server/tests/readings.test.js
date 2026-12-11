const request = require("supertest");
const app = require("../server");
const pool = require("../db");

const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");

describe("Glucose Readings API", () => {
  const testEmail = `readingtest${Date.now()}@example.com`;

  let token;
  let readingId;

  // Use yesterday's date so the test never uses a future date
  const date = new Date();
  date.setDate(date.getDate() - 1);

  const readingDate = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

  // Create a test account before running tests
  before(async () => {
    await request(app)
      .post("/api/auth/register")
      .send({
        full_name: "Reading Test User",
        email: testEmail,
        password: "Test@12345",
      });

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: testEmail,
        password: "Test@12345",
      });

    token = response.body.token;

    assert.ok(token, "Login should return an authentication token");
  });

  // Remove test data after all tests finish
  after(async () => {
    await pool.query(
      "DELETE FROM users WHERE email = $1",
      [testEmail]
    );

    await pool.end();
  });

  test("should add a new glucose reading", async () => {
    const response = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${token}`)
      .send({
        reading_date: readingDate,
        slot: "Morning fasting",
        glucose_level: 110,
      });

    assert.equal(response.statusCode, 201);
    assert.equal(response.body.message, "Reading added successfully.");

    readingId = response.body.reading.id;
  });

  test("should fetch the user's readings", async () => {
    const response = await request(app)
      .get("/api/readings")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.statusCode, 200);
    assert.ok(response.body.readings.length > 0);

    assert.ok(
      response.body.readings.some(
        (reading) => reading.id === readingId
      )
    );
  });

  test("should reject a glucose value outside the allowed range", async () => {
    const response = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${token}`)
      .send({
        reading_date: readingDate,
        slot: "After breakfast",
        glucose_level: 30,
      });

    assert.equal(response.statusCode, 400);
    assert.equal(
      response.body.message,
      "Value must be between 40 and 600 mg/dl."
    );
  });

  test("should prevent duplicate readings for the same slot and date", async () => {
    const response = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${token}`)
      .send({
        reading_date: readingDate,
        slot: "Morning fasting",
        glucose_level: 120,
      });

    assert.equal(response.statusCode, 409);
    assert.equal(
      response.body.message,
      "You already have a Morning fasting reading for this date."
    );
  });

  test("should allow only four readings per day", async () => {
    const slots = [
      "After breakfast",
      "After lunch",
      "After dinner",
    ];

    for (const slot of slots) {
      const response = await request(app)
        .post("/api/readings")
        .set("Authorization", `Bearer ${token}`)
        .send({
          reading_date: readingDate,
          slot,
          glucose_level: 120,
        });

      assert.equal(response.statusCode, 201);
    }

    const fifthReading = await request(app)
      .post("/api/readings")
      .set("Authorization", `Bearer ${token}`)
      .send({
        reading_date: readingDate,
        slot: "Morning fasting",
        glucose_level: 130,
      });

    assert.equal(fifthReading.statusCode, 409);
    assert.equal(
      fifthReading.body.message,
      "You can add only 4 readings per day."
    );
  });

  test("should generate a daily report", async () => {
    const response = await request(app)
      .get(`/api/readings/reports/daily?date=${readingDate}`)
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.statusCode, 200);
    assert.equal(Number(response.body.report.total_readings), 4);
    assert.equal(response.body.readings.length, 4);
  });

  test("should update an existing reading", async () => {
    const response = await request(app)
      .put(`/api/readings/${readingId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        reading_date: readingDate,
        slot: "Morning fasting",
        glucose_level: 115,
      });

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.reading.glucose_level, 115);
  });

  test("should delete an existing reading", async () => {
    const response = await request(app)
      .delete(`/api/readings/${readingId}`)
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.statusCode, 200);
    assert.equal(
      response.body.message,
      "Reading deleted successfully!"
    );
  });
});