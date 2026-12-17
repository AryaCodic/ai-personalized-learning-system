// backend/server.js
require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const { GoogleGenAI } = require('@google/genai');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// 1. PostgreSQL Database Connection Setup
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

// 2. Gemini API Initialization (Key .env se aayegi)
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Health check route
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'ai-learning-backend' });
});

// 3. Recommendation + AI Summary Endpoint
app.post('/api/recommend', async (req, res) => {
  try {
    const { userInterest } = req.body;

    if (!userInterest || !userInterest.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide userInterest in request body.',
      });
    }

    // PostgreSQL se matching courses fetch karo
    const dbResult = await pool.query(
      `SELECT id, course_name, category, description
       FROM courses
       WHERE course_name ILIKE $1 OR category ILIKE $1 OR description ILIKE $1
       LIMIT 5`,
      [`%${userInterest.trim()}%`]
    );

    const matchedCourses = dbResult.rows;

    if (matchedCourses.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No matching courses found in database.',
      });
    }

    // Gemini se personalized learning summary generate karo
    const prompt = `User wants to learn: "${userInterest}".
Matched courses from database: ${JSON.stringify(matchedCourses)}.
Create a concise, practical learning path and explain in 3 short bullet points why these courses fit the user.`;

    const aiResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return res.status(200).json({
      success: true,
      courses: matchedCourses,
      aiSummary: aiResponse.text,
    });
  } catch (error) {
    console.error('Error in /api/recommend:', error);
    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
