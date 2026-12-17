# AI Course Recommendation System

A full-stack AI-powered course recommendation web application built with **React (Vite)**, **Node.js (Express)**, **Neon PostgreSQL**, and the **Google Gemini API**, deployed on **Render**.

## Live Demo & API
- **Frontend:** `https://ng-frontend-55fd.onrender.com`
- **Backend API:** `https://ai-personalized-learning-system-1.onrender.com`

## Features
- **Goal-Based AI Recommendations:** Enter a custom learning goal or click a **Quick Goal Chip** (`Learn Python`, `Learn Machine Learning & Neural Networks`, `Full-stack Web with Node.js`, `Data Analysis with Pandas & SQL`) to get tailored course suggestions.
- **Markdown Rendering:** Structured AI responses rendered cleanly with `react-markdown`.
- **Copy & Clear Controls:** One-click **Copy** button with visual confirmation and a **Clear** button to reset the input, output, and error state.
- **Live Course Search & Filter:** Dynamic course catalog loaded from Neon PostgreSQL with real-time keyword filtering.
- **Responsive UI:** Optimized for both mobile and desktop viewports.

## Backend Hardening & Security
- **Input Validation:** Enforces non-empty string goals trimmed and capped at **300 characters** on `POST /api/recommend`.
- **Payload Size Limit:** JSON request body capped at **10kb** (`express.json({ limit: '10kb' })`).
- **Rate Limiting:** Per-IP rate limiting (**15 requests per minute**) on `/api/recommend` to prevent abuse.
- **Logging & Error Handling:** Request duration logging for server diagnostics and centralized JSON/error responses without leaking stack traces.

## Tech Stack
- **Frontend:** React, Vite, `react-markdown`
- **Backend:** Node.js, Express, `cors`, `dotenv`, `pg`, `@google/genai`
- **Database:** Neon (Serverless PostgreSQL)
- **Hosting:** Render
