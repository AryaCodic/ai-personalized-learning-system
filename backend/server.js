const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const { GoogleGenAI } = require('@google/genai');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '10kb' }));

// Request logger for Render logs
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// 1. Neon PostgreSQL Connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

// 2. Gemini API Connection
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Simple in-memory rate limiter (per IP, 1-minute window)
const rateLimitMap = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 15;

function recommendRateLimit(req, res, next) {
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now - entry.startTime > WINDOW_MS) {
    rateLimitMap.set(ip, { startTime: now, count: 1 });
    return next();
  }

  if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({
      error: 'Too many recommendation requests. Please wait a moment and try again.',
    });
  }

  entry.count += 1;
  next();
}

// Test Route
app.get('/', (req, res) => {
  res.json({ status: 'API is running!' });
});

// Get All Courses from Neon DB
app.get('/api/courses', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM courses ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    console.error('DB Error:', err);
    res.status(500).json({ error: 'Database fetch failed' });
  }
});

// AI Course Recommendation Route
app.post('/api/recommend', recommendRateLimit, async (req, res) => {
  const rawGoal = req.body?.userGoal;

  if (typeof rawGoal !== 'string' || !rawGoal.trim()) {
    return res.status(400).json({ error: 'Please provide a valid learning goal.' });
  }

  const userGoal = rawGoal.trim();
  if (userGoal.length > 300) {
    return res.status(400).json({ error: 'Learning goal must be 300 characters or fewer.' });
  }

  try {
    const dbResult = await pool.query('SELECT * FROM courses');
    const courses = dbResult.rows;

    const prompt = `
You are an AI course recommendation assistant.
User Goal: "${userGoal}"

Available Courses:
${JSON.stringify(courses, null, 2)}

Recommend the top 2-3 most relevant courses from the list above.
For each course, briefly explain why it fits the user's goal. Return the response in clean Markdown.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
    });

    res.json({
      goal: userGoal,
      recommendation: response.text,
    });
  } catch (err) {
    console.error('AI Error:', err);
    res.status(500).json({ error: 'Recommendation failed' });
  }
});

// Fallback error handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload.' });
  }
  res.status(500).json({ error: 'Internal server error.' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
