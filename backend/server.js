import express from "express";
import cors from "cors";
import crypto from "crypto";
import pg from "pg";
import nodemailer from "nodemailer";

const { Pool } = pg;

const app = express();
const PORT = process.env.PORT || 10000;

app.use(cors());
app.use(express.json());

// Neon PostgreSQL Pool
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    })
  : null;

// Optional Nodemailer SMTP Transporter (fallback if RESEND_API_KEY is not set)
const smtpPort = Number(process.env.SMTP_PORT || 587);
const mailTransporter =
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: smtpPort,
        secure: smtpPort === 465,
        family: 4,
        connectionTimeout: 10000,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS.replace(/\s+/g, ""),
        },
      })
    : null;

const AUTH_SECRET =
  process.env.AUTH_SECRET || process.env.JWT_SECRET || "corsathi_dev_secret_key";

// In-memory OTP store (works alongside DB if needed)
const otpStore = new Map();
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function normalizeIdentifier(value = "") {
  const trimmed = String(value || "").trim();
  if (/^\+?\d[\d\s-]{6,15}$/.test(trimmed)) {
    return trimmed.replace(/[^\d+]/g, "");
  }
  return trimmed.toLowerCase();
}

function hashOtp(contact, otp) {
  return crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(`${normalizeIdentifier(contact)}:${String(otp).trim()}`)
    .digest("hex");
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function generateUserId(nameOrContact = "USR") {
  const tag = String(nameOrContact || "USR")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, "X");
  const randomDigits = crypto.randomInt(100000, 999999);
  return `CS-${tag}-${randomDigits}`;
}

async function callGeminiModel(model, promptText) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: "You are CorSa, the AI tutor inside CorSathi. Answer ANY question directly, accurately, and clearly (concepts, code, math, career, study plans, doubts). Do NOT return a 'Recommended Path for:' template or dump unrelated course lists unless explicitly asked.",
          },
        ],
      },
      contents: [{ role: "user", parts: [{ text: promptText }] }],
    }),
  });

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p?.text || "")
    .join("")
    .trim();

  return { ok: res.ok && Boolean(text), status: res.status, text, data };
}

async function generateCorSaAnswer(promptText) {
  if (process.env.GEMINI_API_KEY) {
    const primary = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const candidates = Array.from(
      new Set([primary, "gemini-3.5-flash-lite", "gemini-3.8-flash"])
    );

    for (const model of candidates) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const result = await callGeminiModel(model, promptText);
          if (result.ok) {
            return result.text;
          }

          console.error(
            "Gemini API error:",
            model,
            result.status,
            result.data?.error || result.data
          );

          const retryable = [429, 500, 502, 503, 504].includes(result.status);
          if (!retryable) break;

          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        } catch (err) {
          console.error("Gemini fetch exception:", model, err?.message || err);
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        }
      }
    }
  }

  if (process.env.OPENAI_API_KEY) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content:
                "You are CorSa, the AI tutor inside CorSathi. Answer ANY question directly, accurately, and clearly. Do NOT use a 'Recommended Path for:' template or dump course lists unless asked.",
            },
            { role: "user", content: promptText },
          ],
        }),
      });

      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (res.ok && text) {
        return text;
      }
      console.error("OpenAI API error:", res.status, data?.error || data);
    } catch (err) {
      console.error("OpenAI fetch exception:", err?.message || err);
    }
  }

  const questionMatch = promptText.match(/Question:\s*(.+)$/is);
  const cleanQuestion = (questionMatch?.[1] || promptText).trim();
  return [
    `**CorSa (Offline Tutor Mode)**`,
    ``,
    `Question: **${cleanQuestion}**`,
    ``,
    `Direct guidance:`,
    `1. Break the problem into its core definition, inputs/constraints, and expected output.`,
    `2. Test a minimal example first, then verify edge cases.`,
    `3. Primary Gemini model is temporarily busy (503); please retry in a moment.`,
  ].join("\n");
}

async function ensureTables() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      user_id VARCHAR(50) UNIQUE NOT NULL,
      name VARCHAR(150) NOT NULL,
      contact VARCHAR(255) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS otp_verifications (
      contact VARCHAR(255) PRIMARY KEY,
      otp_hash TEXT NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);
}

async function sendOtpEmail(toEmail, otpCode) {
  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from:
          process.env.RESEND_FROM ||
          process.env.MAIL_FROM ||
          "CorSathi <onboarding@resend.dev>",
        to: [toEmail],
        subject: "Your CorSathi Verification OTP",
        html: `<p>Your CorSathi verification OTP is <strong>${otpCode}</strong>. This code will expire in 5 minutes.</p>`,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.message || "Resend API failed to send OTP.");
    }
    return data;
  }

  if (!mailTransporter) {
    throw new Error("Mail transporter is not configured.");
  }

  return mailTransporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: toEmail,
    subject: "Your CorSathi Verification OTP",
    text: `Your CorSathi verification OTP is ${otpCode}. This code will expire in 5 minutes.`,
  });
}

async function sendOtpSms(toPhone, otpCode) {
  if (
    !process.env.TWILIO_ACCOUNT_SID ||
    !process.env.TWILIO_AUTH_TOKEN ||
    !process.env.TWILIO_FROM_NUMBER
  ) {
    throw new Error("SMS OTP provider is not configured on server.");
  }

  const formattedPhone = toPhone.startsWith("+") ? toPhone : `+91${toPhone}`;
  const url = `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`;
  const auth = Buffer.from(
    `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
  ).toString("base64");

  const body = new URLSearchParams({
    To: formattedPhone,
    From: process.env.TWILIO_FROM_NUMBER,
    Body: `Your CorSathi verification OTP is ${otpCode}. Valid for 5 minutes.`,
  });

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || "Failed to send SMS OTP.");
  }
  return data;
}

async function verifyOAuthProfile(provider, tokenOrAccessToken) {
  if (provider === "google") {
    const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenOrAccessToken}` },
    });
    if (!res.ok) {
      throw new Error("Invalid Google token.");
    }
    const payload = await res.json();
    if (!payload?.email) {
      throw new Error("Google account email not found.");
    }
    return {
      email: String(payload.email).toLowerCase(),
      name: payload.name || payload.email.split("@")[0] || "Google Learner",
    };
  }

  if (provider === "facebook") {
    const res = await fetch(
      `https://graph.facebook.com/me?fields=id,name,email&access_token=${encodeURIComponent(
        tokenOrAccessToken
      )}`
    );
    if (!res.ok) {
      throw new Error("Invalid Facebook token.");
    }
    const payload = await res.json();
    const contact = String(
      payload?.email || `fb_${payload?.id || ""}`
    ).toLowerCase();
    if (!payload?.id) {
      throw new Error("Facebook profile not found.");
    }
    return {
      email: contact,
      name: payload.name || "Facebook Learner",
    };
  }

  throw new Error("Unsupported OAuth provider.");
}

// Health check
app.get("/api/health", async (_req, res) => {
  try {
    if (pool) {
      await pool.query("SELECT 1");
    }
    res.json({ ok: true, service: "CorSathi Backend" });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Courses catalog endpoint
app.get("/api/courses", async (_req, res) => {
  try {
    if (!pool) {
      return res.json([]);
    }
    const result = await pool.query("SELECT * FROM courses ORDER BY id ASC");
    return res.json(result.rows);
  } catch (err) {
    console.error("GET /api/courses error:", err);
    return res.status(500).json({ error: "Failed to load courses." });
  }
});

// Course recommendation & Ask CorSa Q&A endpoint
app.post("/api/recommend", async (req, res) => {
  try {
    const userGoal = String(req.body?.userGoal || "").trim();
    const mode = String(req.body?.mode || "recommend").toLowerCase();
    console.log("POST /api/recommend hit", { mode, len: userGoal.length });

    if (!userGoal) {
      return res.status(400).json({ error: "userGoal is required." });
    }

    if (mode === "qa") {
      const answer = await generateCorSaAnswer(userGoal);
      return res.json({
        mode: "qa",
        recommendation: answer,
        reply: answer,
        answer,
      });
    }

    let availableCourses = [];
    if (pool) {
      try {
        const result = await pool.query("SELECT * FROM courses LIMIT 50");
        availableCourses = result.rows || [];
      } catch {
        availableCourses = [];
      }
    }

    const matched = availableCourses.filter((c) => {
      const text = `${c.course_name || c.title || ""} ${c.category || ""} ${
        c.description || ""
      }`.toLowerCase();
      return userGoal
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 2)
        .some((word) => text.includes(word));
    });

    const picks = (matched.length > 0 ? matched : availableCourses).slice(0, 5);

    const courseBullets =
      picks.length > 0
        ? picks
            .map(
              (c, i) =>
                `- **${c.course_name || c.title || `Course ${i + 1}`}** (${
                  c.category || "General"
                } • ${c.difficulty_level || "All Levels"}): ${
                  c.description || "Structured learning module and hands-on practice."
                }`
            )
            .join("\n")
        : `- **Foundations & Core Concepts**: Build strong fundamentals for *"${userGoal}"*.\n- **Hands-on Projects**: Apply concepts with real-world mini projects.\n- **Weekly Milestones**: Review progress and practice consistently.`;

    const recommendation = `### Recommended Path for: ${userGoal}\n\n${courseBullets}\n\n### Suggested Study Steps\n1. Start with core concepts and key terminology.\n2. Practice daily with small exercises.\n3. Build one practical project to reinforce what you learned.`;

    return res.json({ recommendation });
  } catch (err) {
    console.error("POST /api/recommend error:", err);
    return res.status(500).json({ error: "Failed to generate recommendation." });
  }
});

// Send OTP
app.post("/api/auth/send-otp", async (req, res) => {
  try {
    const rawContact = String(req.body?.contact || "").trim();
    const contact = normalizeIdentifier(rawContact);

    if (!contact) {
      return res
        .status(400)
        .json({ error: "Please provide a valid email or phone number." });
    }

    const existingMem = otpStore.get(contact);
    if (
      existingMem &&
      Date.now() - existingMem.lastSentAt < OTP_RESEND_COOLDOWN_MS
    ) {
      const waitSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - existingMem.lastSentAt)) / 1000
      );
      return res
        .status(429)
        .json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const otpHash = hashOtp(contact, otpCode);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    otpStore.set(contact, {
      otpHash,
      expiresAt: expiresAt.getTime(),
      attempts: 0,
      lastSentAt: Date.now(),
    });

    if (pool) {
      await ensureTables();
      await pool.query(
        `
        INSERT INTO otp_verifications (contact, otp_hash, expires_at, updated_at)
        VALUES ($1, $2, $3, NOW())
        ON CONFLICT (contact)
        DO UPDATE SET otp_hash = EXCLUDED.otp_hash, expires_at = EXCLUDED.expires_at, updated_at = NOW()
        `,
        [contact, otpHash, expiresAt]
      );
    }

    if (contact.includes("@")) {
      await sendOtpEmail(contact, otpCode);
      return res.json({
        success: true,
        message: `OTP sent to ${contact}. Valid for 5 minutes.`,
      });
    }

    await sendOtpSms(contact, otpCode);
    return res.json({
      success: true,
      message: `OTP sent to ${contact}. Valid for 5 minutes.`,
    });
  } catch (err) {
    console.error("OTP Send Error:", err);
    return res
      .status(500)
      .json({ error: err?.message || "Failed to send OTP." });
  }
});

// Verify OTP
app.post("/api/auth/verify-otp", async (req, res) => {
  try {
    const contact = normalizeIdentifier(req.body?.contact || "");
    const otp = String(req.body?.otp || "").trim();

    if (!contact || !otp) {
      return res
        .status(400)
        .json({ verified: false, error: "Contact and OTP are required." });
    }

    const memRecord = otpStore.get(contact);
    if (memRecord && memRecord.attempts >= OTP_MAX_ATTEMPTS) {
      otpStore.delete(contact);
      return res
        .status(429)
        .json({ verified: false, error: "Too many OTP attempts. Request a new OTP." });
    }

    const expectedHash = hashOtp(contact, otp);
    let isValid = false;

    if (
      memRecord &&
      memRecord.expiresAt > Date.now() &&
      memRecord.otpHash === expectedHash
    ) {
      isValid = true;
      otpStore.delete(contact);
    }

    if (!isValid && pool) {
      await ensureTables();
      const dbRes = await pool.query(
        "SELECT otp_hash, expires_at FROM otp_verifications WHERE contact = $1",
        [contact]
      );
      if (dbRes.rows.length > 0) {
        const row = dbRes.rows[0];
        if (
          new Date(row.expires_at).getTime() > Date.now() &&
          row.otp_hash === expectedHash
        ) {
          isValid = true;
          otpStore.delete(contact);
          await pool.query("DELETE FROM otp_verifications WHERE contact = $1", [
            contact,
          ]);
        }
      }
    }

    if (!isValid) {
      if (memRecord) {
        memRecord.attempts += 1;
        otpStore.set(contact, memRecord);
      }
      return res
        .status(400)
        .json({ verified: false, error: "Invalid or expired OTP." });
    }

    let userRecord = null;
    if (pool) {
      const existingRes = await pool.query(
        "SELECT user_id, name, contact FROM users WHERE contact = $1",
        [contact]
      );

      if (existingRes.rows.length > 0) {
        userRecord = existingRes.rows[0];
      } else {
        const defaultName =
          String(req.body?.name || "").trim() ||
          contact.split("@")[0] ||
          "Learner";
        const newUserId = generateUserId(defaultName);
        const randomPwdHash = hashPassword(crypto.randomBytes(12).toString("hex"));

        const insertedRes = await pool.query(
          `
          INSERT INTO users (user_id, name, contact, password_hash)
          VALUES ($1, $2, $3, $4)
          RETURNING user_id, name, contact
          `,
          [newUserId, defaultName, contact, randomPwdHash]
        );
        userRecord = insertedRes.rows[0];
      }
    } else {
      userRecord = {
        user_id: generateUserId(contact),
        name: contact.split("@")[0] || "Learner",
        contact,
      };
    }

    return res.json({
      verified: true,
      user: {
        userId: userRecord.user_id,
        name: userRecord.name,
        contact: userRecord.contact,
      },
    });
  } catch (err) {
    console.error("POST /api/auth/verify-otp error:", err);
    return res
      .status(500)
      .json({ verified: false, error: "OTP verification failed." });
  }
});

// OAuth (Google / Facebook)
app.post("/api/auth/oauth", async (req, res) => {
  try {
    const provider = String(req.body?.provider || "").toLowerCase();
    const token = String(req.body?.token || "").trim();

    if (!provider || !token) {
      return res
        .status(400)
        .json({ error: "Provider and token are required." });
    }

    const profile = await verifyOAuthProfile(provider, token);
    const contact = normalizeIdentifier(profile.email);
    const name = String(profile.name || "Learner").trim();

    if (pool) {
      await ensureTables();
      const existing = await pool.query(
        "SELECT user_id, name, contact FROM users WHERE contact = $1",
        [contact]
      );

      if (existing.rows.length > 0) {
        const row = existing.rows[0];
        return res.json({
          user: {
            userId: row.user_id,
            name: row.name,
            contact: row.contact,
            provider,
          },
        });
      }

      const userId = generateUserId(name);
      const randomPwdHash = hashPassword(crypto.randomBytes(12).toString("hex"));
      const inserted = await pool.query(
        `
        INSERT INTO users (user_id, name, contact, password_hash)
        VALUES ($1, $2, $3, $4)
        RETURNING user_id, name, contact
        `,
        [userId, name, contact, randomPwdHash]
      );
      const row = inserted.rows[0];
      return res.json({
        user: {
          userId: row.user_id,
          name: row.name,
          contact: row.contact,
          provider,
        },
      });
    }

    return res.json({
      user: {
        userId: generateUserId(name),
        name,
        contact,
        provider,
      },
    });
  } catch (err) {
    console.error("POST /api/auth/oauth error:", err);
    return res
      .status(401)
      .json({ error: err?.message || "OAuth authentication failed." });
  }
});

// Register / Sign in with Unique Password
app.post("/api/auth/register", async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const contact = normalizeIdentifier(req.body?.contact || "");
    const password = String(req.body?.password || "");

    if (!name || !contact || password.length < 6) {
      return res.status(400).json({
        error: "Name, contact, and a password (min 6 characters) are required.",
      });
    }

    const passwordHash = hashPassword(password);

    if (pool) {
      await ensureTables();
      const existing = await pool.query(
        "SELECT user_id, name, contact FROM users WHERE contact = $1",
        [contact]
      );

      if (existing.rows.length > 0) {
        const updated = await pool.query(
          `
          UPDATE users
          SET name = $1, password_hash = $2
          WHERE contact = $3
          RETURNING user_id, name, contact
          `,
          [name, passwordHash, contact]
        );
        const row = updated.rows[0];
        return res.json({
          user: {
            userId: row.user_id,
            name: row.name,
            contact: row.contact,
          },
        });
      }

      const userId = generateUserId(name);
      const inserted = await pool.query(
        `
        INSERT INTO users (user_id, name, contact, password_hash)
        VALUES ($1, $2, $3, $4)
        RETURNING user_id, name, contact
        `,
        [userId, name, contact, passwordHash]
      );
      const row = inserted.rows[0];
      return res.status(201).json({
        user: {
          userId: row.user_id,
          name: row.name,
          contact: row.contact,
        },
      });
    }

    return res.status(201).json({
      user: {
        userId: generateUserId(name),
        name,
        contact,
      },
    });
  } catch (err) {
    console.error("POST /api/auth/register error:", err);
    return res.status(500).json({ error: "Registration failed." });
  }
});

// Login with Email / Phone / Unique User ID + Password
app.post("/api/auth/login", async (req, res) => {
  try {
    const rawIdentifier = String(req.body?.identifier || "").trim();
    const identifier = normalizeIdentifier(rawIdentifier);
    const password = String(req.body?.password || "");

    if (!identifier || !password) {
      return res
        .status(400)
        .json({ error: "Identifier and password are required." });
    }

    if (!pool) {
      return res.status(500).json({ error: "Database is not configured." });
    }

    await ensureTables();
    const result = await pool.query(
      `
      SELECT user_id, name, contact, password_hash
      FROM users
      WHERE LOWER(contact) = LOWER($1) OR UPPER(user_id) = UPPER($2)
      LIMIT 1
      `,
      [identifier, rawIdentifier.trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "User not found." });
    }

    const userRow = result.rows[0];
    const ok = verifyPasswordHash(password, userRow.password_hash);
    if (!ok) {
      return res.status(401).json({ error: "Invalid password." });
    }

    return res.json({
      user: {
        userId: userRow.user_id,
        name: userRow.name,
        contact: userRow.contact,
      },
    });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return res.status(500).json({ error: "Login failed." });
  }
});

(async () => {
  try {
    await ensureTables();
  } catch (err) {
    console.error("Table initialization warning:", err.message);
  }

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
})();
