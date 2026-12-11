const express = require("express");
const router = express.Router();

const pool = require("../db");
const authenticateToken = require("../middleware/authMiddleware");

const validSlots = [
  "Morning fasting",
  "After breakfast",
  "After lunch",
  "After dinner",
];

// Check whether the date is valid and follows YYYY-MM-DD format
const isValidDate = (date) => {
  if (typeof date !== "string") return false;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === date
  );
};

// Check whether the selected date is in the future
const isFutureDate = async (date) => {
  const result = await pool.query(
    "SELECT $1::DATE > CURRENT_DATE AS is_future",
    [date]
  );

  return result.rows[0].is_future;
};

// Validate reading input
const validateReadingInput = (reading_date, slot, glucose_level) => {
  if (!reading_date || !slot || glucose_level === undefined || glucose_level === null || glucose_level === "") {
    return "Please enter a glucose value.";
  }

  if (!isValidDate(reading_date)) {
    return "Please enter a valid date.";
  }

  if (!validSlots.includes(slot)) {
    return "Please select a valid time slot.";
  }

  const value = Number(glucose_level);

  if (!Number.isInteger(value) || value < 40 || value > 600) {
    return "Value must be between 40 and 600 mg/dl.";
  }

  return null;
};

// GET all readings belonging to the logged-in user
router.get("/", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        user_id,
        reading_date::TEXT AS reading_date,
        slot,
        glucose_level,
        created_at
       FROM readings
       WHERE user_id = $1
       ORDER BY reading_date DESC, created_at DESC`,
      [req.userId]
    );

    res.status(200).json({
      message: "Readings fetched successfully.",
      totalReadings: result.rows.length,
      readings: result.rows,
    });
  } catch (error) {
    console.error("Get readings error:", error);

    res.status(500).json({
      message: "Unable to fetch readings.",
    });
  }
});

// ADD a new reading
router.post("/", authenticateToken, async (req, res) => {
  try {
    const { reading_date, slot, glucose_level } = req.body;

    const validationError = validateReadingInput(
      reading_date,
      slot,
      glucose_level
    );

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    if (await isFutureDate(reading_date)) {
      return res.status(400).json({
        message: "Date cannot be in the future.",
      });
    }

    // Check the daily reading limit first
    const dailyCount = await pool.query(
      `SELECT COUNT(*) AS total
       FROM readings
       WHERE user_id = $1 AND reading_date = $2`,
      [req.userId, reading_date]
    );

    if (Number(dailyCount.rows[0].total) >= 4) {
      return res.status(409).json({
        message: "You can add only 4 readings per day.",
      });
    }

    // Check whether this slot already has a reading
    const existingReading = await pool.query(
      `SELECT id
       FROM readings
       WHERE user_id = $1
       AND reading_date = $2
       AND slot = $3`,
      [req.userId, reading_date, slot]
    );

    if (existingReading.rows.length > 0) {
      return res.status(409).json({
        message: `You already have a ${slot} reading for this date.`,
      });
    }

    const result = await pool.query(
      `INSERT INTO readings
       (user_id, reading_date, slot, glucose_level)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.userId, reading_date, slot, Number(glucose_level)]
    );

    res.status(201).json({
      message: "Reading added successfully.",
      reading: result.rows[0],
    });
  } catch (error) {
    console.error("Add reading error:", error);

    res.status(500).json({
      message: "Unable to add reading.",
    });
  }
});

// DAILY REPORT
router.get("/reports/daily", authenticateToken, async (req, res) => {
  try {
    const { date } = req.query;

    if (!isValidDate(date)) {
      return res.status(400).json({
        message: "Please provide a valid date.",
      });
    }

    if (await isFutureDate(date)) {
      return res.status(400).json({
        message: "Date cannot be in the future.",
      });
    }

    const reportResult = await pool.query(
      `SELECT
        COUNT(*) AS total_readings,
        MIN(glucose_level) AS lowest_reading,
        MAX(glucose_level) AS highest_reading,
        ROUND(AVG(glucose_level), 1) AS average_reading
       FROM readings
       WHERE user_id = $1
       AND reading_date = $2`,
      [req.userId, date]
    );

    const readingsResult = await pool.query(
      `SELECT
        id,
        user_id,
        reading_date::TEXT AS reading_date,
        slot,
        glucose_level,
        created_at
       FROM readings
       WHERE user_id = $1
       AND reading_date = $2
       ORDER BY
         CASE slot
           WHEN 'Morning fasting' THEN 1
           WHEN 'After breakfast' THEN 2
           WHEN 'After lunch' THEN 3
           WHEN 'After dinner' THEN 4
         END`,
      [req.userId, date]
    );

    res.status(200).json({
      date,
      report: reportResult.rows[0],
      readings: readingsResult.rows,
    });
  } catch (error) {
    console.error("Daily report error:", error);

    res.status(500).json({
      message: "Unable to generate daily report.",
    });
  }
});

// MONTH-TO-DATE REPORT
router.get("/reports/month-to-date", authenticateToken, async (req, res) => {
  try {
    const { date } = req.query;

    if (!isValidDate(date)) {
      return res.status(400).json({
        message: "Please provide a valid date.",
      });
    }

    if (await isFutureDate(date)) {
      return res.status(400).json({
        message: "Date cannot be in the future.",
      });
    }

    const result = await pool.query(
      `SELECT
        COUNT(*) AS total_readings,
        MIN(glucose_level) AS lowest_reading,
        MAX(glucose_level) AS highest_reading,
        ROUND(AVG(glucose_level), 1) AS average_reading
       FROM readings
       WHERE user_id = $1
       AND reading_date >= DATE_TRUNC('month', $2::DATE)::DATE
       AND reading_date <= $2::DATE`,
      [req.userId, date]
    );

    const startDate = `${date.slice(0, 7)}-01`;

    res.status(200).json({
      reportType: "Month-to-date",
      startDate,
      endDate: date,
      report: result.rows[0],
    });
  } catch (error) {
    console.error("Month-to-date report error:", error);

    res.status(500).json({
      message: "Unable to generate month-to-date report.",
    });
  }
});

// PREVIOUS MONTH REPORT
router.get("/reports/previous-month", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        COUNT(*) AS total_readings,
        MIN(glucose_level) AS lowest_reading,
        MAX(glucose_level) AS highest_reading,
        ROUND(AVG(glucose_level), 1) AS average_reading
       FROM readings
       WHERE user_id = $1
       AND reading_date >=
         (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '1 month')::DATE
       AND reading_date <
         DATE_TRUNC('month', CURRENT_DATE)::DATE`,
      [req.userId]
    );

    res.status(200).json({
      reportType: "Previous month",
      report: result.rows[0],
    });
  } catch (error) {
    console.error("Previous month report error:", error);

    res.status(500).json({
      message: "Unable to generate previous month report.",
    });
  }
});

// EDIT an existing reading
router.put("/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { reading_date, slot, glucose_level } = req.body;

    const validationError = validateReadingInput(
      reading_date,
      slot,
      glucose_level
    );

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    if (await isFutureDate(reading_date)) {
      return res.status(400).json({
        message: "Date cannot be in the future.",
      });
    }

    // Check whether this reading belongs to the logged-in user
    const currentReading = await pool.query(
      `SELECT id
       FROM readings
       WHERE id = $1 AND user_id = $2`,
      [id, req.userId]
    );

    if (currentReading.rows.length === 0) {
      return res.status(404).json({
        message: "Reading not found.",
      });
    }

    // Check the daily limit, excluding the current reading
    const dailyCount = await pool.query(
      `SELECT COUNT(*) AS total
       FROM readings
       WHERE user_id = $1
       AND reading_date = $2
       AND id != $3`,
      [req.userId, reading_date, id]
    );

    if (Number(dailyCount.rows[0].total) >= 4) {
      return res.status(409).json({
        message: "You can add only 4 readings per day.",
      });
    }

    // Check for another reading in the same slot and date
    const existingReading = await pool.query(
      `SELECT id
       FROM readings
       WHERE user_id = $1
       AND reading_date = $2
       AND slot = $3
       AND id != $4`,
      [req.userId, reading_date, slot, id]
    );

    if (existingReading.rows.length > 0) {
      return res.status(409).json({
        message: `You already have a ${slot} reading for this date.`,
      });
    }

    const result = await pool.query(
      `UPDATE readings
       SET reading_date = $1,
           slot = $2,
           glucose_level = $3
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [reading_date, slot, Number(glucose_level), id, req.userId]
    );

    res.status(200).json({
      message: "Reading updated successfully.",
      reading: result.rows[0],
    });
  } catch (error) {
    console.error("Update reading error:", error);

    res.status(500).json({
      message: "Unable to update reading.",
    });
  }
});

// DELETE a reading
router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `DELETE FROM readings
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Reading not found.",
      });
    }

    res.status(200).json({
      message: "Reading deleted successfully!",
    });
  } catch (error) {
    console.error("Delete reading error:", error);

    res.status(500).json({
      message: "Unable to delete reading.",
    });
  }
});

module.exports = router;