const bcrypt = require("bcrypt");
const pool = require("./db");

const seedDatabase = async () => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Create a demo user
    const hashedPassword = await bcrypt.hash("Demo@12345", 10);

    const userResult = await client.query(
      `INSERT INTO users (full_name, email, password)
       VALUES ($1, $2, $3)
       ON CONFLICT (email)
       DO UPDATE SET
         full_name = EXCLUDED.full_name,
         password = EXCLUDED.password
       RETURNING id`,
      ["Sweety Demo User", "demo@sweety.com", hashedPassword]
    );

    const userId = userResult.rows[0].id;

    // Add sample glucose readings
    await client.query(
      `INSERT INTO readings
       (user_id, reading_date, slot, glucose_level)
       VALUES
       ($1, CURRENT_DATE, 'Morning fasting', 105),
       ($1, CURRENT_DATE, 'After breakfast', 135),
       ($1, CURRENT_DATE, 'After lunch', 128),
       ($1, CURRENT_DATE, 'After dinner', 142),
       ($1, CURRENT_DATE - 2, 'Morning fasting', 110),
       ($1, CURRENT_DATE - 2, 'After breakfast', 132),
       ($1, (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '1 day')::DATE, 'Morning fasting', 115),
       ($1, (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '1 day')::DATE, 'After breakfast', 140)
       ON CONFLICT (user_id, reading_date, slot)
       DO UPDATE SET glucose_level = EXCLUDED.glucose_level`,
      [userId]
    );

    await client.query("COMMIT");

    console.log("Demo user and sample readings created successfully!");
    console.log("Email: demo@sweety.com");
    console.log("Password: Demo@12345");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
};

seedDatabase();