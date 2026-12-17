const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const twilio = require('twilio');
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

// 3. Auth & OTP Helpers (Neon PostgreSQL + Nodemailer + Twilio + Unique User ID & Password)
const OTP_SECRET = process.env.OTP_SECRET || 'corsathi_otp_secret_change_me';
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_OTP_ATTEMPTS = 5;

function normalizeContact(raw = '') {
  const trimmed = String(raw).trim();
  if (/^\+?\d[\d\s-]{6,15}$/.test(trimmed)) {
    return trimmed.replace(/[^\d+]/g, '');
  }
  return trimmed.toLowerCase();
}

function isPhoneNumber(contact = '') {
  return /^\+?\d{8,15}$/.test(contact);
}

function isEmail(contact = '') {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
}

function hashOtp(code, contact) {
  return crypto
    .createHmac('sha256', OTP_SECRET)
    .update(`${contact}:${code}`)
    .digest('hex');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHex] = storedHash.split(':');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

async function generateUniqueUserId(nameOrContact = '') {
  const prefix =
    String(nameOrContact)
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 3)
      .toUpperCase()
      .padEnd(3, 'X') || 'USR';

  let candidate = '';
  let exists = true;

  while (exists) {
    const num = crypto.randomInt(100000, 999999);
    candidate = `CS-${prefix}-${num}`;
    const check = await pool.query(
      'SELECT 1 FROM users WHERE user_id = $1 LIMIT 1',
      [candidate]
    );
    exists = check.rowCount > 0;
  }

  return candidate;
}

const mailTransporter =
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      })
    : null;

const twilioClient =
  process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
    ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
    : null;

async function deliverOtp(contact, otpCode) {
  if (isEmail(contact)) {
    if (!mailTransporter) {
      throw new Error('SMTP email service is not configured on the server.');
    }
    await mailTransporter.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to: contact,
      subject: 'Your CorSathi Verification OTP',
      text: `Your CorSathi OTP is ${otpCode}. It is valid for 5 minutes.`,
      html: `<p>Your <strong>CorSathi</strong> verification OTP is <strong style="font-size:18px;">${otpCode}</strong>.</p><p>This code will expire in 5 minutes.</p>`,
    });
    return 'email';
  }

  if (isPhoneNumber(contact)) {
    const formattedPhone = contact.startsWith('+') ? contact : `+91${contact}`;
    if (!twilioClient || !process.env.TWILIO_FROM_NUMBER) {
      throw new Error('SMS OTP service (Twilio) is not configured on the server.');
    }
    await twilioClient.messages.create({
      body: `Your CorSathi OTP is ${otpCode}. Valid for 5 minutes.`,
      from: process.env.TWILIO_FROM_NUMBER,
      to: formattedPhone,
    });
    return 'sms';
  }

  throw new Error('Please enter a valid email address or mobile number.');
}

// Send OTP to Email or Mobile Number
app.post('/api/auth/send-otp', async (req, res) => {
  try {
    const contact = normalizeContact(req.body?.contact || '');
    if (!isEmail(contact) && !isPhoneNumber(contact)) {
      return res.status(400).json({
        error: 'Please enter a valid email address or mobile number.',
      });
    }

    const now = Date.now();
    const existingOtp = await pool.query(
      'SELECT last_sent_at FROM otp_codes WHERE contact = $1',
      [contact]
    );

    if (
      existingOtp.rowCount > 0 &&
      now - Number(existingOtp.rows[0].last_sent_at) < 25 * 1000
    ) {
      return res.status(429).json({
        error: 'Please wait a few seconds before requesting another OTP.',
      });
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const channel = await deliverOtp(contact, otpCode);
    const codeHash = hashOtp(otpCode, contact);
    const expiresAt = now + OTP_TTL_MS;

    await pool.query(
      `INSERT INTO otp_codes (contact, code_hash, expires_at, attempts, last_sent_at)
       VALUES ($1, $2, $3, 0, $4)
       ON CONFLICT (contact)
       DO UPDATE SET
         code_hash = EXCLUDED.code_hash,
         expires_at = EXCLUDED.expires_at,
         attempts = 0,
         last_sent_at = EXCLUDED.last_sent_at`,
      [contact, codeHash, expiresAt, now]
    );

    return res.json({
      message: `OTP sent via ${channel} to ${contact}.`,
      expiresInSeconds: OTP_TTL_MS / 1000,
    });
  } catch (err) {
    console.error('OTP Send Error:', err);
    return res.status(500).json({
      error: err.message || 'Failed to send OTP.',
    });
  }
});

// Verify OTP
app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const contact = normalizeContact(req.body?.contact || '');
    const code = String(req.body?.otp || '').trim();

    const otpRes = await pool.query(
      'SELECT code_hash, expires_at, attempts FROM otp_codes WHERE contact = $1',
      [contact]
    );

    if (otpRes.rowCount === 0) {
      return res.status(400).json({ error: 'No active OTP found. Please send a new OTP.' });
    }

    const record = otpRes.rows[0];
    if (Date.now() > Number(record.expires_at)) {
      await pool.query('DELETE FROM otp_codes WHERE contact = $1', [contact]);
      return res.status(400).json({ error: 'OTP has expired. Please send a new OTP.' });
    }

    if (Number(record.attempts) >= MAX_OTP_ATTEMPTS) {
      await pool.query('DELETE FROM otp_codes WHERE contact = $1', [contact]);
      return res.status(429).json({ error: 'Too many wrong attempts. Request a new OTP.' });
    }

    await pool.query(
      'UPDATE otp_codes SET attempts = attempts + 1 WHERE contact = $1',
      [contact]
    );

    const incomingHash = hashOtp(code, contact);
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(incomingHash, 'hex'),
      Buffer.from(record.code_hash, 'hex')
    );

    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid OTP.' });
    }

    await pool.query('DELETE FROM otp_codes WHERE contact = $1', [contact]);

    const userRes = await pool.query(
      'SELECT user_id, name, contact FROM users WHERE contact = $1',
      [contact]
    );

    let user;
    if (userRes.rowCount === 0) {
      const userId = await generateUniqueUserId(contact);
      const defaultName = contact.split('@')[0] || 'Learner';
      const insertRes = await pool.query(
        `INSERT INTO users (user_id, name, contact, verified)
         VALUES ($1, $2, $3, TRUE)
         RETURNING user_id, name, contact`,
        [userId, defaultName, contact]
      );
      user = insertRes.rows[0];
    } else {
      const updRes = await pool.query(
        `UPDATE users SET verified = TRUE WHERE contact = $1
         RETURNING user_id, name, contact`,
        [contact]
      );
      user = updRes.rows[0];
    }

    return res.json({
      verified: true,
      user: {
        userId: user.user_id,
        name: user.name,
        contact: user.contact,
      },
    });
  } catch (err) {
    console.error('OTP Verify Error:', err);
    return res.status(500).json({ error: 'OTP verification failed.' });
  }
});

// Sign In / Register with Unique User ID + Unique Password
app.post('/api/auth/register', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const contact = normalizeContact(req.body?.contact || '');
    const password = String(req.body?.password || '').trim();

    if (!name) {
      return res.status(400).json({ error: 'Name is required.' });
    }
    if (!isEmail(contact) && !isPhoneNumber(contact)) {
      return res.status(400).json({ error: 'Valid email or mobile number is required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await pool.query(
      'SELECT user_id, verified FROM users WHERE contact = $1',
      [contact]
    );
    const userId =
      existing.rowCount > 0
        ? existing.rows[0].user_id
        : await generateUniqueUserId(name);
    const verified = existing.rowCount > 0 ? existing.rows[0].verified : false;
    const passwordHash = hashPassword(password);

    const saved = await pool.query(
      `INSERT INTO users (user_id, name, contact, password_hash, verified)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (contact)
       DO UPDATE SET
         name = EXCLUDED.name,
         password_hash = EXCLUDED.password_hash
       RETURNING user_id, name, contact`,
      [userId, name, contact, passwordHash, verified]
    );

    const row = saved.rows[0];
    return res.status(201).json({
      user: {
        userId: row.user_id,
        name: row.name,
        contact: row.contact,
      },
    });
  } catch (err) {
    console.error('Register Error:', err);
    return res.status(500).json({ error: 'Registration failed.' });
  }
});

// Log In with Email/Phone/UserID + Unique Password
app.post('/api/auth/login', async (req, res) => {
  try {
    const identifier = normalizeContact(req.body?.identifier || '');
    const password = String(req.body?.password || '').trim();

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Identifier and password are required.' });
    }

    const result = await pool.query(
      `SELECT user_id, name, contact, password_hash
       FROM users
       WHERE contact = $1 OR UPPER(user_id) = UPPER($1)
       LIMIT 1`,
      [identifier]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid credentials or unique password.' });
    }

    const user = result.rows[0];
    if (!user.password_hash || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials or unique password.' });
    }

    return res.json({
      user: {
        userId: user.user_id,
        name: user.name,
        contact: user.contact,
      },
    });
  } catch (err) {
    console.error('Login Error:', err);
    return res.status(500).json({ error: 'Login failed.' });
  }
});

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
