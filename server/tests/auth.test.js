const request = require("supertest");
const app = require("../server");

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");

describe("Authentication API", () => {
  const testUser = {
    full_name: "Sweety Test User",
    email: `sweetytest${Date.now()}@example.com`,
    password: "Test@12345",
  };

  test("should register a new user", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(testUser);

    assert.equal(response.statusCode, 201);
    assert.equal(response.body.message, "Account created successfully!");
    assert.equal(response.body.user.email, testUser.email);
  });

  test("should login with correct credentials", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: testUser.email,
        password: testUser.password,
      });

    assert.equal(response.statusCode, 200);
    assert.ok(response.body.token);
    assert.equal(response.body.user.email, testUser.email);
  });

  test("should reject login with an incorrect password", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: testUser.email,
        password: "WrongPassword123",
      });

    assert.equal(response.statusCode, 401);
    assert.equal(response.body.message, "Invalid email or password.");
  });
});