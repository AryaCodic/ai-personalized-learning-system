import React, { useState, useEffect, useRef, useMemo } from "react";
import ReactMarkdown from "react-markdown";

const API_BASE_URL = "https://ai-personalized-learning-system-1.onrender.com";
const YOUTUBE_API_KEY = ""; // Optional: add YouTube Data API v3 key for live video results
const MAX_GOAL_CHARS = 300;
const BASE_PATH = import.meta.env?.BASE_URL || "/";
const LOGO_IMAGE_SRC = `${BASE_PATH}corsathi-logo.png`.replace(/\/\/+/g, "/");
const BACKGROUND_IMAGE_SRC = `${BASE_PATH}corsathi-bg.jpg`.replace(/\/\/+/g, "/");

const QUICK_GOALS = [
  "Learn Python",
  "Learn Machine Learning & Neural Networks",
  "Full-stack Web with Node.js",
  "Data Analysis with Pandas & SQL",
];

function getCourseTitle(course, idx = 0) {
  return (
    course?.course_name || course?.title || course?.name || `Subject ${idx + 1}`
  );
}

function hashText(str = "") {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function generateUniqueUserId(identifier = "") {
  const randomPart = Math.floor(100000 + Math.random() * 900000);
  const tag = (identifier || "USR")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, "X");
  return `CS-${tag}-${randomPart}`;
}

function generateUniquePassword(seedText = "") {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#!";
  const base = hashText(`${seedText}${Date.now()}${Math.random()}`);
  let pwd = "";
  let state = base;
  for (let i = 0; i < 10; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    pwd += chars[state % chars.length];
  }
  return `${pwd}#9`;
}

function normalizeContact(value = "") {
  const trimmed = value.trim();
  if (/^\+?\d[\d\s-]{6,15}$/.test(trimmed)) {
    return trimmed.replace(/[^\d+]/g, "");
  }
  return trimmed.toLowerCase();
}

function getSubjectCompletionEstimate(
  courseName = "Subject",
  category = "General",
  level = "All Levels",
  description = ""
) {
  const seed = hashText(`${courseName}|${category}|${level}|${description}`);
  const levelLower = String(level || "").toLowerCase();
  const textLower = `${courseName} ${category} ${description}`.toLowerCase();

  let baseHours = 28;
  if (levelLower.includes("begin") || levelLower.includes("intro")) {
    baseHours = 22;
  } else if (levelLower.includes("inter")) {
    baseHours = 38;
  } else if (levelLower.includes("adv") || levelLower.includes("master")) {
    baseHours = 54;
  }

  if (
    textLower.includes("neural") ||
    textLower.includes("machine learning") ||
    textLower.includes("full-stack") ||
    textLower.includes("valuation") ||
    textLower.includes("architecture") ||
    textLower.includes("pipeline")
  ) {
    baseHours += 10;
  }

  const uniqueOffset = (seed % 19) - 6; // -6 to +12 hours per subject
  const totalHours = Math.max(14, Math.min(85, baseHours + uniqueOffset));

  const weeksAt2h = Math.max(1, Math.ceil(totalHours / (2 * 5))); // 5 study days/week at 2h/day
  const weeksAt3h = Math.max(1, Math.ceil(totalHours / (3 * 5))); // 5 study days/week at 3h/day
  const daysAt2h = Math.max(5, Math.ceil(totalHours / 2));

  return {
    totalHours,
    tentativeLabel: `${totalHours} hrs (approx. ${weeksAt2h}–${Math.max(
      weeksAt2h,
      weeksAt2h + 1
    )} weeks)`,
    pace1h: `${Math.ceil(totalHours / 5)} weeks @ 1h/day (5d/wk)`,
    pace2h: `${weeksAt2h} weeks (~${daysAt2h} active days) @ 2h/day`,
    pace3h: `${weeksAt3h} weeks @ 3h/day (5d/wk)`,
    note: `Tentative estimate tailored for "${courseName}" (${category || "General"} • ${
      level || "All Levels"
    }). Actual pace may vary with practice & projects.`,
  };
}

function TimeToFinishSection({ courseName, category, level, description }) {
  const est = getSubjectCompletionEstimate(
    courseName,
    category,
    level,
    description
  );

  return (
    <div
      style={{
        margin: "14px 0",
        padding: "14px",
        borderRadius: "10px",
        border: "1.5px solid #eab308",
        background: "rgba(9, 9, 11, 0.92)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          flexWrap: "wrap",
          marginBottom: "8px",
        }}
      >
        <span
          style={{
            fontSize: "13px",
            fontWeight: 800,
            color: "#eab308",
            letterSpacing: "0.02em",
          }}
        >
          Time need to Finish
        </span>
        <span
          style={{
            fontSize: "12px",
            fontWeight: 700,
            padding: "3px 10px",
            borderRadius: "999px",
            border: "1.5px solid #eab308",
            color: "#ffffff",
            background: "rgba(234, 179, 8, 0.14)",
          }}
        >
          {est.tentativeLabel}
        </span>
      </div>

      <div
        style={{
          fontSize: "13px",
          lineHeight: 1.55,
          color: "#ffffff",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
        }}
      >
        <div>
          <strong>Estimated Effort:</strong> {est.totalHours} total learning &amp;
          practice hours
        </div>
        <div>
          <strong>Tentative Completion Pace:</strong> {est.pace2h}
        </div>
        <div style={{ fontSize: "12px", opacity: 0.85 }}>
          • {est.pace1h} &nbsp;|&nbsp; • {est.pace3h}
        </div>
        <div style={{ fontSize: "11.5px", opacity: 0.75, marginTop: "4px" }}>
          {est.note}
        </div>
      </div>
    </div>
  );
}

function getBeginTabQueryParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("begin") === "1" || params.get("subject")) {
      return {
        isBeginPage: true,
        subject: params.get("subject") || "Selected Subject",
        category: params.get("category") || "General",
        level: params.get("level") || "All Levels",
      };
    }
  } catch {
    // Ignore URL parse errors
  }
  return {
    isBeginPage: false,
    subject: "",
    category: "General",
    level: "All Levels",
  };
}

function openSubjectInNewBrowserTab(
  courseOrTitle,
  category = "General",
  level = "All Levels"
) {
  const title =
    typeof courseOrTitle === "string"
      ? courseOrTitle
      : getCourseTitle(courseOrTitle);
  const cat =
    typeof courseOrTitle === "object" && courseOrTitle?.category
      ? courseOrTitle.category
      : category;
  const lvl =
    typeof courseOrTitle === "object" && courseOrTitle?.difficulty_level
      ? courseOrTitle.difficulty_level
      : level;

  const url = new URL(window.location.href);
  url.searchParams.set("begin", "1");
  url.searchParams.set("subject", title);
  url.searchParams.set("category", cat || "General");
  url.searchParams.set("level", lvl || "All Levels");

  window.open(url.toString(), "_blank", "noopener,noreferrer");
}

function getCourseVisualTheme(category = "", courseName = "") {
  const text = `${category} ${courseName}`.toLowerCase();

  if (
    text.includes("finance") ||
    text.includes("business") ||
    text.includes("econ") ||
    text.includes("sales")
  ) {
    return {
      badge: "FINANCE & STRATEGY",
      glyph: "₹ / %",
    };
  }
  if (
    text.includes("engineering") ||
    text.includes("circuit") ||
    text.includes("fluid") ||
    text.includes("cad") ||
    text.includes("thermo") ||
    text.includes("control")
  ) {
    return {
      badge: "CORE ENGINEERING",
      glyph: "⚙",
    };
  }
  if (
    text.includes("design") ||
    text.includes("video") ||
    text.includes("color") ||
    text.includes("photo") ||
    text.includes("3d") ||
    text.includes("brand")
  ) {
    return {
      badge: "DESIGN & MEDIA",
      glyph: "✦",
    };
  }
  if (
    text.includes("health") ||
    text.includes("bio") ||
    text.includes("anatomy") ||
    text.includes("nutrition") ||
    text.includes("pharma") ||
    text.includes("mental")
  ) {
    return {
      badge: "HEALTH & SCIENCES",
      glyph: "✚",
    };
  }
  if (
    text.includes("law") ||
    text.includes("humanities") ||
    text.includes("psych") ||
    text.includes("speaking") ||
    text.includes("writing") ||
    text.includes("ethics") ||
    text.includes("geopolit")
  ) {
    return {
      badge: "HUMANITIES & LAW",
      glyph: "§",
    };
  }
  return {
    badge: "TECH & AI",
    glyph: "</>",
  };
}

function CourseArtwork({ courseName, category, level }) {
  const theme = getCourseVisualTheme(category, courseName);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "152px",
        borderRadius: "10px",
        border: "1.5px solid #eab308",
        background: "rgba(9, 9, 11, 0.88)",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "14px 16px",
        boxSizing: "border-box",
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 400 160"
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.22,
          pointerEvents: "none",
        }}
      >
        <line x1="0" y1="32" x2="400" y2="32" stroke="#eab308" strokeWidth="1" />
        <line x1="0" y1="80" x2="400" y2="80" stroke="#eab308" strokeWidth="1" />
        <line x1="0" y1="128" x2="400" y2="128" stroke="#eab308" strokeWidth="1" />
        <line x1="80" y1="0" x2="80" y2="160" stroke="#eab308" strokeWidth="1" />
        <line x1="200" y1="0" x2="200" y2="160" stroke="#eab308" strokeWidth="1" />
        <line x1="320" y1="0" x2="320" y2="160" stroke="#eab308" strokeWidth="1" />
        <circle
          cx="330"
          cy="80"
          r="52"
          fill="none"
          stroke="#eab308"
          strokeWidth="1.5"
        />
        <circle
          cx="330"
          cy="80"
          r="30"
          fill="none"
          stroke="#eab308"
          strokeWidth="1.5"
        />
      </svg>

      <div style={{ position: "relative", zIndex: 1, maxWidth: "68%" }}>
        <div
          style={{
            display: "inline-block",
            fontSize: "10.5px",
            fontWeight: 700,
            letterSpacing: "0.06em",
            padding: "3px 8px",
            borderRadius: "999px",
            border: "1px solid #eab308",
            color: "#eab308",
            marginBottom: "8px",
          }}
        >
          {theme.badge}
        </div>
        <div
          style={{
            fontSize: "16.5px",
            fontWeight: 800,
            lineHeight: 1.25,
            color: "#ffffff",
          }}
        >
          {courseName}
        </div>
        <div
          style={{
            marginTop: "6px",
            fontSize: "12px",
            color: "#ffffff",
            opacity: 0.8,
          }}
        >
          {category || "General"} • {level || "All Levels"}
        </div>
      </div>

      <div
        aria-hidden="true"
        style={{
          position: "relative",
          zIndex: 1,
          width: "68px",
          height: "68px",
          borderRadius: "16px",
          border: "1.5px solid #eab308",
          background: "#09090b",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#eab308",
          fontSize: theme.glyph.length > 2 ? "15px" : "26px",
          fontWeight: 800,
          flexShrink: 0,
        }}
      >
        {theme.glyph}
      </div>
    </div>
  );
}

function ExploreButton({ label = "Explore", onClick, compact = false }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      style={{
        padding: compact ? "4px 9px" : "5px 11px",
        fontSize: compact ? "11.5px" : "12px",
        fontWeight: 700,
        borderRadius: "8px",
        border: "1.5px solid #eab308",
        background: "rgba(9, 9, 11, 0.9)",
        color: "#eab308",
        cursor: "pointer",
        flexShrink: 0,
      }}
    >
      {label} →
    </button>
  );
}

function LetsBeginButton({ onClick, compact = false }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      style={{
        padding: compact ? "4px 9px" : "7px 14px",
        fontSize: compact ? "11.5px" : "13px",
        fontWeight: 800,
        borderRadius: "8px",
        border: "1.5px solid #eab308",
        background: "#eab308",
        color: "#09090b",
        cursor: "pointer",
        flexShrink: 0,
      }}
    >
      Let&apos;s Begin ↗
    </button>
  );
}

function CorSathiEmblem({ imageFailed, onImageError }) {
  if (!imageFailed) {
    return (
      <img
        src={LOGO_IMAGE_SRC}
        alt="CorSathi logo"
        onError={onImageError}
        style={{
          width: "64px",
          height: "64px",
          objectFit: "contain",
          borderRadius: "12px",
          margin: "0 auto 8px",
          display: "block",
        }}
      />
    );
  }

  return (
    <svg
      width="60"
      height="60"
      viewBox="0 0 100 100"
      aria-label="CorSathi emblem"
      style={{ margin: "0 auto 8px", display: "block" }}
    >
      <path
        d="M68 24 A30 30 0 1 0 68 76"
        fill="none"
        stroke="#eab308"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M58 34 C46 31, 38 38, 44 46 C50 53, 62 56, 56 66 C51 73, 39 72, 34 66"
        fill="none"
        stroke="#eab308"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <text
        x="52"
        y="40"
        fill="#eab308"
        fontSize="13"
        fontWeight="700"
        textAnchor="middle"
      >
        22
      </text>
      <text
        x="52"
        y="68"
        fill="#eab308"
        fontSize="13"
        fontWeight="700"
        textAnchor="middle"
      >
        09
      </text>
    </svg>
  );
}

function GoogleEmblem() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.5-1.14 2.77-2.4 3.62v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.01c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.26v3.11C3.23 21.3 7.28 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28c-.24-.72-.38-1.49-.38-2.28s.14-1.56.38-2.28V6.61H1.26C.46 8.21 0 10.04 0 12s.46 3.79 1.26 5.39l4.02-3.11z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.28 0 3.23 2.7 1.26 6.61l4.02 3.11c.95-2.85 3.6-4.97 6.72-4.97z"
      />
    </svg>
  );
}

function FacebookEmblem() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        fill="#ffffff"
        d="M15.12 13.25l.4-2.61h-2.5V8.95c0-.71.35-1.41 1.47-1.41h1.14V5.32s-1.03-.18-2.02-.18c-2.06 0-3.41 1.25-3.41 3.51v1.99H7.5v2.61h2.29v6.31h2.82v-6.31h2.51z"
      />
    </svg>
  );
}

function MicIcon({ active }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke={active ? "#ffffff" : "#eab308"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#eab308"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

function buildYouTubeSearchLinks(courseName, category) {
  const base = `${courseName} ${category || ""}`.trim();
  const queries = [
    { label: "Full Course Tutorial", q: `${base} full course tutorial` },
    { label: "Beginner Crash Course", q: `${base} crash course for beginners` },
    { label: "Practical Walkthrough", q: `${base} practical guide examples` },
  ];

  return queries.map((item, i) => ({
    id: `${i}-${item.q}`,
    title: `${courseName} — ${item.label}`,
    channelTitle: "YouTube Search",
    url: `https://www.youtube.com/results?search_query=${encodeURIComponent(item.q)}`,
    thumbnail: null,
  }));
}

export default function App() {
  const beginParams = useMemo(() => getBeginTabQueryParams(), []);

  const [activeTab, setActiveTab] = useState("home"); // "home" | "explore"
  const [exploreSource, setExploreSource] = useState("subject"); // "subject" | "goal" | "recommendation" | "catalog" | "slideshow"

  const [userGoal, setUserGoal] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [courses, setCourses] = useState([]);
  const [courseSearch, setCourseSearch] = useState("");
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [courseOverview, setCourseOverview] = useState("");
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [exploreDetail, setExploreDetail] = useState("");
  const [exploreLoading, setExploreLoading] = useState(false);

  const [ytVideos, setYtVideos] = useState([]);
  const [ytLoading, setYtLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [logoImageFailed, setLogoImageFailed] = useState(false);
  const [bgImageFailed, setBgImageFailed] = useState(false);

  // Every 5 seconds: rotate/toggle subjects inside the Learning Goal & Discovery quick section
  const [goalCycleTick, setGoalCycleTick] = useState(0);

  // Slideshow state for all courses
  const [slideIndex, setSlideIndex] = useState(0);
  const [autoPlaySlides, setAutoPlaySlides] = useState(true);

  // Voice-to-text & picture search state
  const [listening, setListening] = useState(false);
  const [pickedImage, setPickedImage] = useState(null);
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);

  // Top-left three-dot menu & auth + OTP + unique user password state
  const [menuOpen, setMenuOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState(null); // null | "login" | "signin"
  const [authMethod, setAuthMethod] = useState("password"); // "password" | "otp"
  const [authName, setAuthName] = useState("");
  const [authContact, setAuthContact] = useState(""); // Email or Phone Number (or User ID on login)
  const [authPassword, setAuthPassword] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [generatedOtp, setGeneratedOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);

  const [registeredUsers, setRegisteredUsers] = useState(() => {
    try {
      const saved = localStorage.getItem("corsathi_users_db");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem("corsathi_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authMessage, setAuthMessage] = useState("");

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/courses`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setCourses(data);
      })
      .catch(() => {});
  }, []);

  // Every 5 seconds: cycle subjects through the Learning Goal & Discovery section
  useEffect(() => {
    const interval = setInterval(() => {
      setGoalCycleTick((prev) => prev + 1);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Build 4 quick subject tabs rotating every 5s across all available subjects (e.g., all 55)
  const rotatingGoalSubjects = useMemo(() => {
    if (courses.length === 0) {
      return QUICK_GOALS.map((g, i) => ({
        label: g,
        course: null,
        globalIndex: i,
      }));
    }

    const total = courses.length;
    const startOffset = (goalCycleTick * 4) % total;
    const slots = Math.min(4, total);
    const items = [];
    for (let i = 0; i < slots; i += 1) {
      const idx = (startOffset + i) % total;
      items.push({
        label: getCourseTitle(courses[idx], idx),
        course: courses[idx],
        globalIndex: idx,
      });
    }
    return items;
  }, [courses, goalCycleTick]);

  useEffect(() => {
    if (!autoPlaySlides || courses.length <= 1 || activeTab !== "home") return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % courses.length);
    }, 3600);
    return () => clearInterval(timer);
  }, [autoPlaySlides, courses.length, activeTab]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup error
        }
      }
      if (pickedImage?.previewUrl) {
        URL.revokeObjectURL(pickedImage.previewUrl);
      }
    };
  }, [pickedImage]);

  const activeSlideCourse = useMemo(() => {
    if (courses.length === 0) return null;
    return courses[slideIndex % courses.length];
  }, [courses, slideIndex]);

  const filteredCourses = courses.filter((c) => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return true;
    const title = (c.course_name || c.title || c.name || "").toLowerCase();
    const category = (c.category || "").toLowerCase();
    const desc = (c.description || "").toLowerCase();
    return title.includes(q) || category.includes(q) || desc.includes(q);
  });

  const persistSessionUser = (userData) => {
    setCurrentUser(userData);
    try {
      localStorage.setItem("corsathi_user", JSON.stringify(userData));
    } catch {
      // Ignore storage restrictions
    }
  };

  const completeSocialLogin = (providerName, displayName, contact) => {
    const userData = {
      name: displayName,
      contact,
      userId: generateUniqueUserId(displayName),
      provider: providerName,
    };
    persistSessionUser(userData);
    setAuthMessage(
      `Signed in with ${providerName} as ${userData.name} (${userData.userId}).`
    );
    setAuthModalMode(null);
    setAuthName("");
    setAuthContact("");
    setAuthPassword("");
    setOtpInput("");
    setOtpSent(false);
    setOtpVerified(false);
    setGeneratedOtp("");
    setError("");
    setTimeout(() => setAuthMessage(""), 3500);
  };

  const openAuthModal = (mode) => {
    setAuthModalMode(mode);
    setAuthMethod(mode === "signin" ? "password" : "password");
    setMenuOpen(false);
    setOtpInput("");
    setOtpSent(false);
    setOtpVerified(false);
    setGeneratedOtp("");
    setError("");
  };

  const handleSendOtp = () => {
    const cleanContact = normalizeContact(authContact);
    if (!cleanContact || cleanContact.length < 5) {
      setError("Please enter a valid email address or mobile number first.");
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpInput("");
    setOtpSent(true);
    setOtpVerified(false);
    setError("");
  };

  const handleVerifyOtp = () => {
    if (!otpSent) {
      setError("Please tap Send OTP first.");
      return;
    }
    if (otpInput.trim() !== generatedOtp) {
      setError("Invalid OTP. Please check the 6-digit code and try again.");
      return;
    }
    setOtpVerified(true);
    setError("");
  };

  const handleAuthSubmit = (e) => {
    e.preventDefault();
    const cleanContact = normalizeContact(authContact);

    if (!cleanContact) {
      setError("Please enter your email address, phone number, or User ID.");
      return;
    }

    // SIGN IN (New User Registration with Unique Password + User ID + Optional OTP)
    if (authModalMode === "signin") {
      if (!authName.trim()) {
        setError("Please enter your name to sign in.");
        return;
      }

      const pwd = authPassword.trim();
      if (!pwd || pwd.length < 6) {
        setError(
          "Please set a unique password (at least 6 characters) or tap Generate Unique."
        );
        return;
      }

      // Ensure password is unique across existing users
      const passwordTaken = registeredUsers.some(
        (u) => u.password === pwd && u.contact !== cleanContact
      );
      if (passwordTaken) {
        setError(
          "This password is already used by another account. Please pick a unique password or tap Generate Unique."
        );
        return;
      }

      if (authMethod === "otp" && !otpVerified) {
        setError("Please send and verify the OTP for your email or phone number.");
        return;
      }

      const existingByContact = registeredUsers.find(
        (u) => u.contact === cleanContact
      );
      const uniqueUserId =
        existingByContact?.userId || generateUniqueUserId(authName.trim());

      const newUserRecord = {
        userId: uniqueUserId,
        name: authName.trim(),
        contact: cleanContact,
        password: pwd,
        verifiedOtp: authMethod === "otp" ? otpVerified : false,
      };

      const updatedDb = [
        ...registeredUsers.filter((u) => u.contact !== cleanContact),
        newUserRecord,
      ];
      setRegisteredUsers(updatedDb);
      try {
        localStorage.setItem("corsathi_users_db", JSON.stringify(updatedDb));
      } catch {
        // Ignore storage restrictions
      }

      persistSessionUser({
        name: newUserRecord.name,
        contact: newUserRecord.contact,
        userId: newUserRecord.userId,
        uniquePassword: newUserRecord.password,
      });

      setAuthMessage(
        `Account created! User ID: ${newUserRecord.userId} | Password: ${newUserRecord.password}`
      );
      setAuthModalMode(null);
      setAuthName("");
      setAuthContact("");
      setAuthPassword("");
      setOtpInput("");
      setOtpSent(false);
      setOtpVerified(false);
      setGeneratedOtp("");
      setError("");
      setTimeout(() => setAuthMessage(""), 5000);
      return;
    }

    // LOG IN (Existing User via OTP OR Unique Password)
    const matchedUser = registeredUsers.find(
      (u) =>
        u.contact === cleanContact ||
        u.userId.toLowerCase() === cleanContact.toLowerCase()
    );

    if (authMethod === "otp") {
      if (!otpVerified) {
        setError("Please send and verify your 6-digit OTP to log in.");
        return;
      }

      const userData = matchedUser
        ? {
            name: matchedUser.name,
            contact: matchedUser.contact,
            userId: matchedUser.userId,
          }
        : {
            name: cleanContact.split("@")[0] || "OTP Learner",
            contact: cleanContact,
            userId: generateUniqueUserId(cleanContact),
          };

      persistSessionUser(userData);
      setAuthMessage(`Logged in via OTP as ${userData.name} (${userData.userId}).`);
      setAuthModalMode(null);
      setAuthContact("");
      setAuthPassword("");
      setOtpInput("");
      setOtpSent(false);
      setOtpVerified(false);
      setGeneratedOtp("");
      setError("");
      setTimeout(() => setAuthMessage(""), 3500);
      return;
    }

    // Password Login
    const pwd = authPassword.trim();
    if (!pwd) {
      setError("Please enter your unique password.");
      return;
    }

    if (matchedUser) {
      if (matchedUser.password !== pwd) {
        setError("Incorrect unique password for this account.");
        return;
      }
      persistSessionUser({
        name: matchedUser.name,
        contact: matchedUser.contact,
        userId: matchedUser.userId,
      });
      setAuthMessage(
        `Logged in as ${matchedUser.name} (${matchedUser.userId}).`
      );
    } else {
      // Allow direct first-time login if no prior record exists, assigning a unique User ID
      const userData = {
        name: cleanContact.split("@")[0] || "Learner",
        contact: cleanContact,
        userId: generateUniqueUserId(cleanContact),
      };
      persistSessionUser(userData);
      setAuthMessage(`Logged in as ${userData.name} (${userData.userId}).`);
    }

    setAuthModalMode(null);
    setAuthName("");
    setAuthContact("");
    setAuthPassword("");
    setError("");
    setTimeout(() => setAuthMessage(""), 3500);
  };

  const handleSignOut = () => {
    setCurrentUser(null);
    setMenuOpen(false);
    try {
      localStorage.removeItem("corsathi_user");
    } catch {
      // Ignore storage restrictions
    }
    setAuthMessage("Signed out.");
    setTimeout(() => setAuthMessage(""), 2500);
  };

  const handleVoiceToggle = () => {
    setError("");
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Voice-to-text is not supported in this browser. Try Chrome or type your goal."
      );
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => {
      setListening(false);
      setError("Could not capture voice. Please check microphone permission.");
    };
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        const trimmed = transcript.slice(0, MAX_GOAL_CHARS);
        setUserGoal(trimmed);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setListening(false);
      setError("Unable to start voice recognition.");
    }
  };

  const handlePictureSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");

    if (pickedImage?.previewUrl) {
      URL.revokeObjectURL(pickedImage.previewUrl);
    }

    const previewUrl = URL.createObjectURL(file);
    setPickedImage({ name: file.name, previewUrl });

    const cleanedName = file.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[_-]+/g, " ")
      .replace(/\b(img|image|photo|screenshot|pic|scan|whatsapp|fb)\b/gi, "")
      .trim();

    if (cleanedName.length >= 2 && !userGoal.trim()) {
      setUserGoal(cleanedName.slice(0, MAX_GOAL_CHARS));
    }
  };

  const clearPickedImage = () => {
    if (pickedImage?.previewUrl) {
      URL.revokeObjectURL(pickedImage.previewUrl);
    }
    setPickedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const fetchRecommendation = async (goalText) => {
    const cleanGoal = goalText.trim();
    const imagePrompt = pickedImage
      ? `The user attached a picture named "${pickedImage.name}" for course/topic discovery.${
          cleanGoal ? ` Focus topic/goal: ${cleanGoal}` : ""
        }`
      : "";
    const finalQuery = cleanGoal || imagePrompt;

    setError("");
    setRecommendation("");
    setCopied(false);

    if (!finalQuery) {
      setError("Please enter a learning goal, speak with mic, or pick a picture.");
      return;
    }

    if (finalQuery.length > MAX_GOAL_CHARS && !pickedImage) {
      setError(`Goal must be ${MAX_GOAL_CHARS} characters or fewer.`);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userGoal: finalQuery.slice(0, MAX_GOAL_CHARS) }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not fetch recommendation.");
      } else {
        setRecommendation(data.recommendation || "");
      }
    } catch {
      setError("Network error while reaching the API.");
    } finally {
      setLoading(false);
    }
  };

  const loadYouTubeRecommendations = async (courseName, category) => {
    const fallbackLinks = buildYouTubeSearchLinks(courseName, category);

    if (!YOUTUBE_API_KEY) {
      setYtVideos(fallbackLinks);
      return;
    }

    setYtLoading(true);
    try {
      const q = encodeURIComponent(`${courseName} ${category || ""} tutorial`);
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=4&q=${q}&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      const data = await res.json();

      if (res.ok && Array.isArray(data.items) && data.items.length > 0) {
        const mapped = data.items
          .filter((item) => item.id?.videoId)
          .map((item) => ({
            id: item.id.videoId,
            title: item.snippet?.title || courseName,
            channelTitle: item.snippet?.channelTitle || "YouTube",
            url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
            thumbnail:
              item.snippet?.thumbnails?.medium?.url ||
              item.snippet?.thumbnails?.default?.url ||
              null,
          }));
        setYtVideos(mapped.length > 0 ? mapped : fallbackLinks);
      } else {
        setYtVideos(fallbackLinks);
      }
    } catch {
      setYtVideos(fallbackLinks);
    } finally {
      setYtLoading(false);
    }
  };

  const populateCourseDetails = async (course, openTab = false) => {
    if (!course) return;
    const courseName = getCourseTitle(course);
    const category = course.category || "General";
    const level = course.difficulty_level || "All Levels";
    const desc = course.description || "";

    setSelectedCourse({
      ...course,
      displayName: courseName,
      displayCategory: category,
      displayLevel: level,
      displayDesc: desc,
    });

    const fallbackText = `### ${courseName}\n* **Category:** ${category}\n* **Level:** ${level}\n\n${
      desc ||
      "Structured learning module covering core concepts and practical application."
    }\n\n### Precise Study Breakdown\n1. **Foundations:** Core terminology, setup, and syntax/concepts.\n2. **Hands-On Practice:** Small guided tasks and real examples.\n3. **Mini Project:** Build a practical output to lock in retention.`;

    setCourseOverview(fallbackText);
    setExploreDetail(fallbackText);
    loadYouTubeRecommendations(courseName, category);

    if (openTab) {
      setExploreSource("subject");
      setActiveTab("explore");
    }

    setOverviewLoading(true);
    setExploreLoading(true);
    try {
      const prompt = `Provide a precise, structured deep-dive for the subject/course "${courseName}" (Category: ${category}, Level: ${level}). Include: 1) Core Learning Outcomes, 2) Module / Syllabus Breakdown, 3) Prerequisites & Tools, 4) Practical Project Idea, and 5) Common Mistakes to Avoid.`;
      const res = await fetch(`${API_BASE_URL}/api/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userGoal: prompt }),
      });
      const data = await res.json();
      if (res.ok && data.recommendation) {
        setCourseOverview(data.recommendation);
        setExploreDetail(data.recommendation);
      }
    } catch {
      // Keep immediate structured text if request fails
    } finally {
      setOverviewLoading(false);
      setExploreLoading(false);
    }
  };

  const handleCourseClick = async (course) => {
    await populateCourseDetails(course, false);
  };

  const handleExploreSubject = async (course) => {
    await populateCourseDetails(course, true);
  };

  const handleExploreSection = async (sectionKey) => {
    setExploreSource(sectionKey);
    setActiveTab("explore");

    if (sectionKey === "subject") {
      const targetSubject = selectedCourse || activeSlideCourse || courses[0];
      if (targetSubject) {
        await populateCourseDetails(targetSubject, true);
      }
      return;
    }

    if (sectionKey === "slideshow" && activeSlideCourse) {
      await populateCourseDetails(activeSlideCourse, true);
      return;
    }

    if (sectionKey === "catalog") {
      const sampleList = filteredCourses.slice(0, 8);
      const summaryLines = sampleList
        .map(
          (c, i) =>
            `${i + 1}. **${getCourseTitle(c, i)}** (${
              c.category || "General"
            } • ${c.difficulty_level || "All Levels"}) — ${
              c.description || "Structured module"
            }`
        )
        .join("\n");

      const baseCatalogText = `### Catalog Deep-Dive (${filteredCourses.length} matching of ${courses.length} total)\n${
        courseSearch.trim() ? `* **Active Filter:** "${courseSearch.trim()}"\n` : ""
      }\n${summaryLines || "No courses available."}`;

      setExploreDetail(baseCatalogText);
      if (sampleList[0]) {
        loadYouTubeRecommendations(
          getCourseTitle(sampleList[0], 0),
          sampleList[0].category || ""
        );
      }

      setExploreLoading(true);
      try {
        const prompt = `Give a precise learning guide for filtering and picking from these courses: ${sampleList
          .map((c, i) => getCourseTitle(c, i))
          .join(", ")}. Group them by beginner-to-advanced sequence and suggest how to choose one.`;
        const res = await fetch(`${API_BASE_URL}/api/recommend`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userGoal: prompt }),
        });
        const data = await res.json();
        if (res.ok && data.recommendation) {
          setExploreDetail(
            `${baseCatalogText}\n\n### Sequencing & Selection Guide\n${data.recommendation}`
          );
        }
      } catch {
        // Keep catalog summary
      } finally {
        setExploreLoading(false);
      }
      return;
    }

    if (sectionKey === "recommendation" && recommendation) {
      const recDetail = `### Detailed Roadmap Breakdown\n${recommendation}\n\n### Execution Checklist\n* Pick **one** primary course first and complete fundamentals before jumping.\n* Maintain a daily notes + practice log.\n* Build a small project after each milestone.`;
      setExploreDetail(recDetail);
      loadYouTubeRecommendations(userGoal || "Python programming", "tutorial");
      return;
    }

    const goalText =
      userGoal.trim() || "Learn Python, Machine Learning, and practical projects";
    const initialGoalText = `### Goal Deep-Dive: "${goalText}"\n* **Focus Area:** ${goalText}\n* **Step 1:** Clarify target outcome (fundamentals, exam/interview prep, or real project).\n* **Step 2:** Follow a structured beginner-to-intermediate progression.\n* **Step 3:** Validate skills via hands-on exercises.`;

    setExploreDetail(initialGoalText);
    loadYouTubeRecommendations(goalText, "roadmap tutorial");

    setExploreLoading(true);
    try {
      const prompt = `Create a precise, actionable step-by-step learning plan for the goal: "${goalText}". Include milestones, estimated effort breakdown, recommended sequence, and first hands-on exercise.`;
      const res = await fetch(`${API_BASE_URL}/api/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userGoal: prompt }),
      });
      const data = await res.json();
      if (res.ok && data.recommendation) {
        setExploreDetail(data.recommendation);
      }
    } catch {
      // Keep initial goal breakdown
    } finally {
      setExploreLoading(false);
    }
  };

  const handlePrevSlide = () => {
    if (courses.length === 0) return;
    setSlideIndex((prev) => (prev - 1 + courses.length) % courses.length);
  };

  const handleNextSlide = () => {
    if (courses.length === 0) return;
    setSlideIndex((prev) => (prev + 1) % courses.length);
  };

  const handleRecommend = async (e) => {
    e.preventDefault();
    await fetchRecommendation(userGoal);
  };

  const handleChipClick = async (item) => {
    const goalText = typeof item === "string" ? item : item.label;
    setUserGoal(goalText);
    await fetchRecommendation(goalText);
  };

  const handleCopy = async () => {
    if (!recommendation) return;
    try {
      await navigator.clipboard.writeText(recommendation);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy recommendation automatically.");
    }
  };

  const handleClear = () => {
    setUserGoal("");
    setRecommendation("");
    setError("");
    setCopied(false);
    clearPickedImage();
  };

  const activeSlideName = activeSlideCourse
    ? getCourseTitle(activeSlideCourse, slideIndex % Math.max(courses.length, 1))
    : "Course";

  const sectionLabels = {
    subject: "Subject Deep-Dive",
    goal: "Goal & Search",
    recommendation: "Recommended Learning Path",
    catalog: "Available Courses Catalog",
    slideshow: "Course Spotlight Slideshow",
  };

  const activeExploreSubjectTitle =
    selectedCourse?.displayName ||
    activeSlideName ||
    sectionLabels[exploreSource] ||
    "Precise Details";

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#09090b",
        backgroundImage: bgImageFailed
          ? "none"
          : `linear-gradient(rgba(9, 9, 11, 0.28), rgba(9, 9, 11, 0.42)), url("${BACKGROUND_IMAGE_SRC}")`,
        backgroundSize: "cover",
        backgroundPosition: "center top",
        backgroundRepeat: "no-repeat",
        backgroundAttachment: "scroll",
        color: "#ffffff",
        fontFamily:
          "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        padding: "16px 14px 48px",
        position: "relative",
      }}
    >
      {!bgImageFailed && (
        <img
          src={BACKGROUND_IMAGE_SRC}
          alt=""
          aria-hidden="true"
          onError={() => setBgImageFailed(true)}
          style={{ display: "none" }}
        />
      )}

      <style>{`
        * {
          box-shadow: none !important;
        }
        input::placeholder, select option {
          color: #ffffff;
          opacity: 0.72;
          background: #09090b;
        }
        .shiny-logo {
          background: linear-gradient(
            110deg,
            #ffffff 0%,
            #eab308 25%,
            #ffffff 50%,
            #eab308 75%,
            #ffffff 100%
          );
          background-size: 200% auto;
          color: transparent;
          -webkit-background-clip: text;
          background-clip: text;
          animation: shine 4s linear infinite;
        }
        @keyframes shine {
          to {
            background-position: 200% center;
          }
        }
        @keyframes subjectToggleJiggle {
          0% {
            opacity: 0.25;
            transform: translateY(4px) rotate(-2deg) scale(0.97);
          }
          25% {
            opacity: 1;
            transform: translateY(-2px) rotate(2.5deg) scale(1.03);
          }
          50% {
            transform: translateY(0) rotate(-2deg) scale(1.01);
          }
          75% {
            transform: translateY(-1px) rotate(1.5deg) scale(1.02);
          }
          100% {
            opacity: 1;
            transform: translateY(0) rotate(0deg) scale(1);
          }
        }
        .subject-section-toggle {
          display: inline-block;
          animation: subjectToggleJiggle 0.8s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      <div style={{ maxWidth: "780px", margin: "0 auto", position: "relative" }}>
        {beginParams.isBeginPage ? (
          /* Dedicated Browser Tab Page Opened When "Let's Begin" Is Tapped */
          <section
            style={{
              background: "rgba(9, 9, 11, 0.92)",
              color: "#ffffff",
              border: "1.5px solid #eab308",
              borderRadius: "14px",
              padding: "20px",
              marginTop: "12px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                paddingBottom: "12px",
                marginBottom: "16px",
                borderBottom: "1.5px solid #eab308",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "11.5px",
                    fontWeight: 700,
                    color: "#eab308",
                    letterSpacing: "0.04em",
                  }}
                >
                  NEW BROWSER TAB • LET&apos;S BEGIN
                </div>
                <h1 style={{ margin: "4px 0 0", fontSize: "1.35rem" }}>
                  {beginParams.subject}
                </h1>
              </div>

              <a
                href={window.location.pathname}
                style={{
                  padding: "7px 12px",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  borderRadius: "8px",
                  border: "1.5px solid #eab308",
                  background: "rgba(9, 9, 11, 0.88)",
                  color: "#ffffff",
                  textDecoration: "none",
                }}
              >
                Home Page
              </a>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <CourseArtwork
                courseName={beginParams.subject}
                category={beginParams.category}
                level={beginParams.level}
              />
            </div>

            <TimeToFinishSection
              courseName={beginParams.subject}
              category={beginParams.category}
              level={beginParams.level}
            />

            <div
              style={{
                padding: "14px",
                borderRadius: "10px",
                border: "1.5px dashed #eab308",
                background: "rgba(9, 9, 11, 0.78)",
                fontSize: "14px",
                lineHeight: 1.6,
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                  color: "#eab308",
                  marginBottom: "6px",
                }}
              >
                Subject Workspace Ready
              </div>
              <p style={{ margin: 0, opacity: 0.9 }}>
                Opened in a separate browser tab for{" "}
                <strong>{beginParams.subject}</strong>. Share what options and
                content you want inside this tab whenever you&apos;re ready.
              </p>
            </div>
          </section>
        ) : (
          <>
            {/* Top Bar with Three-Dot Settings Button on Top-Left */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                minHeight: "38px",
                marginBottom: "4px",
                position: "relative",
              }}
            >
              <div style={{ position: "relative" }}>
                <button
                  type="button"
                  aria-label="Settings menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((prev) => !prev)}
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "10px",
                    border: "1.5px solid #eab308",
                    background: "rgba(9, 9, 11, 0.88)",
                    color: "#ffffff",
                    fontSize: "20px",
                    lineHeight: 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  ⋮
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    style={{
                      position: "absolute",
                      top: "44px",
                      left: 0,
                      minWidth: "175px",
                      background: "rgba(9, 9, 11, 0.96)",
                      border: "1.5px solid #eab308",
                      borderRadius: "12px",
                      padding: "6px",
                      zIndex: 30,
                      display: "flex",
                      flexDirection: "column",
                      gap: "4px",
                    }}
                  >
                    <div
                      style={{
                        padding: "6px 10px",
                        fontSize: "11.5px",
                        color: "#eab308",
                        fontWeight: 700,
                        borderBottom: "1px solid #eab308",
                      }}
                    >
                      Settings
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openAuthModal("login")}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "9px 10px",
                        borderRadius: "8px",
                        border: "none",
                        background: "transparent",
                        color: "#ffffff",
                        fontSize: "13.5px",
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      Log in
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openAuthModal("signin")}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "9px 10px",
                        borderRadius: "8px",
                        border: "none",
                        background: "transparent",
                        color: "#ffffff",
                        fontSize: "13.5px",
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      Sign in
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "9px 10px",
                        borderRadius: "8px",
                        border: "none",
                        background: "transparent",
                        color: "#ffffff",
                        fontSize: "13.5px",
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>

              <div style={{ fontSize: "12px", color: "#ffffff", opacity: 0.85 }}>
                {currentUser
                  ? `Account: ${currentUser.name}${
                      currentUser.userId ? ` (${currentUser.userId})` : ""
                    }`
                  : "Guest"}
              </div>
            </div>

            {authMessage && (
              <div
                style={{
                  marginBottom: "10px",
                  padding: "8px 12px",
                  borderRadius: "10px",
                  border: "1.5px solid #eab308",
                  background: "rgba(9, 9, 11, 0.92)",
                  color: "#ffffff",
                  fontSize: "12.5px",
                  textAlign: "center",
                }}
              >
                {authMessage}
              </div>
            )}

            {/* Log in / Sign in Modal with Mail/Phone OTP + Unique User Password */}
            {authModalMode && (
              <section
                style={{
                  background: "rgba(9, 9, 11, 0.92)",
                  color: "#ffffff",
                  border: "1.5px solid #eab308",
                  borderRadius: "14px",
                  padding: "18px",
                  marginBottom: "18px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "12px",
                  }}
                >
                  <div>
                    <h2
                      style={{ margin: 0, fontSize: "1.05rem", color: "#ffffff" }}
                    >
                      {authModalMode === "signin"
                        ? "Sign in (New Unique Account)"
                        : "Log in"}
                    </h2>
                    <div
                      style={{
                        fontSize: "11.5px",
                        color: "#eab308",
                        marginTop: "2px",
                      }}
                    >
                      Mail / Phone OTP + Unique User Password
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthModalMode(null)}
                    style={{
                      padding: "5px 10px",
                      borderRadius: "8px",
                      border: "1.5px solid #eab308",
                      background: "rgba(9, 9, 11, 0.88)",
                      color: "#ffffff",
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    Close
                  </button>
                </div>

                {/* Auth Method Switcher: Unique Password vs Email/Phone OTP */}
                <div
                  style={{
                    display: "flex",
                    gap: "8px",
                    marginBottom: "12px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod("password");
                      setError("");
                    }}
                    style={{
                      flex: 1,
                      padding: "8px 10px",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      borderRadius: "8px",
                      border: "1.5px solid #eab308",
                      background:
                        authMethod === "password"
                          ? "#eab308"
                          : "rgba(9, 9, 11, 0.88)",
                      color: authMethod === "password" ? "#09090b" : "#ffffff",
                      cursor: "pointer",
                    }}
                  >
                    Unique Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod("otp");
                      setError("");
                    }}
                    style={{
                      flex: 1,
                      padding: "8px 10px",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      borderRadius: "8px",
                      border: "1.5px solid #eab308",
                      background:
                        authMethod === "otp"
                          ? "#eab308"
                          : "rgba(9, 9, 11, 0.88)",
                      color: authMethod === "otp" ? "#09090b" : "#ffffff",
                      cursor: "pointer",
                    }}
                  >
                    Mail / Phone OTP
                  </button>
                </div>

                <form
                  onSubmit={handleAuthSubmit}
                  style={{ display: "flex", flexDirection: "column", gap: "10px" }}
                >
                  {authModalMode === "signin" && (
                    <input
                      type="text"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Your full name"
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        padding: "10px 12px",
                        fontSize: "14px",
                        borderRadius: "10px",
                        border: "1.5px solid #eab308",
                        background: "rgba(9, 9, 11, 0.88)",
                        color: "#ffffff",
                      }}
                    />
                  )}

                  <input
                    type="text"
                    value={authContact}
                    onChange={(e) => {
                      setAuthContact(e.target.value);
                      setOtpVerified(false);
                    }}
                    placeholder={
                      authModalMode === "signin"
                        ? "Email address or mobile number (e.g., name@mail.com or 9876543210)"
                        : "Email, mobile number, or User ID (e.g., CS-ABC-123456)"
                    }
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "10px 12px",
                      fontSize: "14px",
                      borderRadius: "10px",
                      border: "1.5px solid #eab308",
                      background: "rgba(9, 9, 11, 0.88)",
                      color: "#ffffff",
                    }}
                  />

                  {authMethod === "otp" ? (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                      }}
                    >
                      <div style={{ display: "flex", gap: "8px" }}>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value)}
                          placeholder="Enter 6-digit OTP"
                          style={{
                            flex: 1,
                            minWidth: 0,
                            padding: "10px 12px",
                            fontSize: "14px",
                            borderRadius: "10px",
                            border: "1.5px solid #eab308",
                            background: "rgba(9, 9, 11, 0.88)",
                            color: "#ffffff",
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          style={{
                            padding: "10px 12px",
                            fontSize: "12.5px",
                            fontWeight: 700,
                            borderRadius: "10px",
                            border: "1.5px solid #eab308",
                            background: "rgba(9, 9, 11, 0.88)",
                            color: "#eab308",
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          {otpSent ? "Resend OTP" : "Send OTP"}
                        </button>
                        <button
                          type="button"
                          onClick={handleVerifyOtp}
                          style={{
                            padding: "10px 12px",
                            fontSize: "12.5px",
                            fontWeight: 700,
                            borderRadius: "10px",
                            border: "1.5px solid #eab308",
                            background: otpVerified
                              ? "#eab308"
                              : "rgba(9, 9, 11, 0.88)",
                            color: otpVerified ? "#09090b" : "#ffffff",
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          {otpVerified ? "Verified ✓" : "Verify"}
                        </button>
                      </div>

                      {otpSent && (
                        <div
                          style={{
                            fontSize: "12px",
                            color: "#eab308",
                            padding: "6px 10px",
                            borderRadius: "8px",
                            border: "1px dashed #eab308",
                            background: "rgba(9, 9, 11, 0.75)",
                          }}
                        >
                          OTP sent to <strong>{authContact.trim()}</strong> •
                          Test OTP: <strong>{generatedOtp}</strong>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: "8px" }}>
                      <input
                        type="text"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder={
                          authModalMode === "signin"
                            ? "Create your unique password (min 6 chars)"
                            : "Enter your unique password"
                        }
                        style={{
                          flex: 1,
                          minWidth: 0,
                          padding: "10px 12px",
                          fontSize: "14px",
                          borderRadius: "10px",
                          border: "1.5px solid #eab308",
                          background: "rgba(9, 9, 11, 0.88)",
                          color: "#ffffff",
                        }}
                      />
                      {authModalMode === "signin" && (
                        <button
                          type="button"
                          onClick={() =>
                            setAuthPassword(
                              generateUniquePassword(`${authName}${authContact}`)
                            )
                          }
                          style={{
                            padding: "10px 12px",
                            fontSize: "12px",
                            fontWeight: 700,
                            borderRadius: "10px",
                            border: "1.5px solid #eab308",
                            background: "rgba(9, 9, 11, 0.88)",
                            color: "#eab308",
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          Generate Unique
                        </button>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    style={{
                      padding: "10px 14px",
                      fontSize: "14px",
                      fontWeight: 800,
                      borderRadius: "10px",
                      border: "1.5px solid #eab308",
                      background: "#eab308",
                      color: "#09090b",
                      cursor: "pointer",
                    }}
                  >
                    {authModalMode === "signin"
                      ? "Create Unique Account & Sign in"
                      : "Log in"}
                  </button>
                </form>

                {/* Social Login Divider & Buttons with Emblems */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    margin: "14px 0 12px",
                    fontSize: "12px",
                    color: "#ffffff",
                    opacity: 0.75,
                  }}
                >
                  <div style={{ flex: 1, height: "1px", background: "#eab308" }} />
                  <span>OR</span>
                  <div style={{ flex: 1, height: "1px", background: "#eab308" }} />
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "9px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      completeSocialLogin(
                        "Google",
                        "Google Learner",
                        "learner@gmail.com"
                      )
                    }
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      fontSize: "14px",
                      fontWeight: 600,
                      borderRadius: "10px",
                      border: "1.5px solid #eab308",
                      background: "rgba(9, 9, 11, 0.88)",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "10px",
                      cursor: "pointer",
                    }}
                  >
                    <GoogleEmblem />
                    <span>Continue with Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      completeSocialLogin(
                        "Facebook",
                        "Facebook Learner",
                        "learner@facebook.com"
                      )
                    }
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      fontSize: "14px",
                      fontWeight: 600,
                      borderRadius: "10px",
                      border: "1.5px solid #eab308",
                      background: "rgba(9, 9, 11, 0.88)",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "10px",
                      cursor: "pointer",
                    }}
                  >
                    <FacebookEmblem />
                    <span>Continue with Facebook</span>
                  </button>
                </div>
              </section>
            )}

            {/* Header */}
            <header
              style={{
                padding: "4px 0 14px",
                textAlign: "center",
              }}
            >
              <CorSathiEmblem
                imageFailed={logoImageFailed}
                onImageError={() => setLogoImageFailed(true)}
              />
              <h1
                className="shiny-logo"
                style={{
                  margin: 0,
                  fontSize: "2.4rem",
                  fontWeight: 800,
                  lineHeight: 1.15,
                  letterSpacing: "0.02em",
                }}
              >
                CorSathi
              </h1>
              <p
                style={{
                  margin: "6px 0 0",
                  fontSize: "13.5px",
                  color: "#ffffff",
                  opacity: 0.85,
                  letterSpacing: "0.02em",
                }}
              >
                Your AI based personal course guide
              </p>

              {/* Tab Switcher: Home vs Explore Only */}
              <div
                role="tablist"
                style={{
                  display: "inline-flex",
                  gap: "8px",
                  marginTop: "14px",
                  padding: "4px",
                  borderRadius: "12px",
                  border: "1.5px solid #eab308",
                  background: "rgba(9, 9, 11, 0.9)",
                }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "home"}
                  onClick={() => setActiveTab("home")}
                  style={{
                    padding: "7px 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                    borderRadius: "8px",
                    border: "none",
                    background: activeTab === "home" ? "#eab308" : "transparent",
                    color: "#ffffff",
                    cursor: "pointer",
                  }}
                >
                  Home
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "explore"}
                  onClick={() => handleExploreSection(exploreSource)}
                  style={{
                    padding: "7px 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                    borderRadius: "8px",
                    border: "none",
                    background:
                      activeTab === "explore" ? "#eab308" : "transparent",
                    color: "#ffffff",
                    cursor: "pointer",
                  }}
                >
                  Explore
                </button>
              </div>
            </header>

            {activeTab === "home" ? (
              <>
                {/* Goal Input Card */}
                <section
                  style={{
                    background: "rgba(9, 9, 11, 0.88)",
                    color: "#ffffff",
                    border: "1.5px solid #eab308",
                    borderRadius: "14px",
                    padding: "18px",
                    marginBottom: "18px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      marginBottom: "10px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "12.5px",
                        fontWeight: 700,
                        color: "#eab308",
                      }}
                    >
                      Learning Goal & Discovery
                    </span>
                    <ExploreButton
                      label="Explore Goal"
                      onClick={() => handleExploreSection("goal")}
                    />
                  </div>

                  <form onSubmit={handleRecommend}>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "10px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "6px 8px 6px 14px",
                          borderRadius: "10px",
                          border: "1.5px solid #eab308",
                          background: "rgba(9, 9, 11, 0.88)",
                        }}
                      >
                        <input
                          type="text"
                          value={userGoal}
                          maxLength={MAX_GOAL_CHARS}
                          onChange={(e) => setUserGoal(e.target.value)}
                          placeholder={
                            listening
                              ? "Listening..."
                              : "e.g., Learn Python, ML, and APIs"
                          }
                          style={{
                            flex: 1,
                            minWidth: 0,
                            border: "none",
                            background: "transparent",
                            color: "#ffffff",
                            fontSize: "15px",
                            padding: "6px 0",
                            outline: "none",
                          }}
                        />

                        <button
                          type="button"
                          aria-label={
                            listening ? "Stop voice input" : "Voice to text search"
                          }
                          title={
                            listening ? "Listening... tap to stop" : "Voice to text"
                          }
                          onClick={handleVoiceToggle}
                          style={{
                            width: "36px",
                            height: "36px",
                            borderRadius: "8px",
                            border: "1.5px solid #eab308",
                            background: listening
                              ? "#eab308"
                              : "rgba(9, 9, 11, 0.88)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          <MicIcon active={listening} />
                        </button>

                        <button
                          type="button"
                          aria-label="Picture search"
                          title="Search using a picture"
                          onClick={() => fileInputRef.current?.click()}
                          style={{
                            width: "36px",
                            height: "36px",
                            borderRadius: "8px",
                            border: "1.5px solid #eab308",
                            background: "rgba(9, 9, 11, 0.88)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          <CameraIcon />
                        </button>

                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handlePictureSelect}
                          style={{ display: "none" }}
                        />
                      </div>

                      {pickedImage && (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "10px",
                            padding: "8px 10px",
                            borderRadius: "10px",
                            border: "1.5px solid #eab308",
                            background: "rgba(9, 9, 11, 0.88)",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "10px",
                              minWidth: 0,
                            }}
                          >
                            <img
                              src={pickedImage.previewUrl}
                              alt={pickedImage.name}
                              style={{
                                width: "44px",
                                height: "44px",
                                objectFit: "cover",
                                borderRadius: "6px",
                                border: "1px solid #eab308",
                                flexShrink: 0,
                              }}
                            />
                            <span
                              style={{
                                fontSize: "12.5px",
                                color: "#ffffff",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {pickedImage.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={clearPickedImage}
                            style={{
                              padding: "4px 9px",
                              fontSize: "12px",
                              borderRadius: "6px",
                              border: "1px solid #eab308",
                              background: "rgba(9, 9, 11, 0.88)",
                              color: "#ffffff",
                              cursor: "pointer",
                              flexShrink: 0,
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      )}

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          fontSize: "12px",
                          color: "#ffffff",
                        }}
                      >
                        <span>
                          {listening
                            ? "Speak your topic or course goal..."
                            : "Tip: Tap mic for voice or camera for picture search"}
                        </span>
                        <span>
                          {userGoal.length}/{MAX_GOAL_CHARS}
                        </span>
                      </div>

                      <div style={{ display: "flex", gap: "8px", marginTop: "2px" }}>
                        <button
                          type="submit"
                          disabled={loading}
                          style={{
                            flex: 1,
                            padding: "11px 16px",
                            fontSize: "15px",
                            fontWeight: 700,
                            borderRadius: "10px",
                            border: "1.5px solid #eab308",
                            background: "#eab308",
                            color: "#ffffff",
                            cursor: loading ? "not-allowed" : "pointer",
                          }}
                        >
                          {loading
                            ? "Generating Roadmap..."
                            : "Get Recommendations"}
                        </button>

                        {(userGoal || recommendation || error || pickedImage) && (
                          <button
                            type="button"
                            disabled={loading}
                            onClick={handleClear}
                            style={{
                              padding: "11px 14px",
                              fontSize: "14px",
                              fontWeight: 600,
                              borderRadius: "10px",
                              border: "1.5px solid #eab308",
                              background: "rgba(9, 9, 11, 0.88)",
                              color: "#ffffff",
                              cursor: loading ? "not-allowed" : "pointer",
                            }}
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </form>

                  {/* Rotating Subject Tabs Only Inside This Section (Every 5s Across All Subjects) */}
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "8px",
                      marginTop: "14px",
                    }}
                  >
                    {rotatingGoalSubjects.map((item) => (
                      <button
                        key={`${goalCycleTick}-${item.globalIndex}-${item.label}`}
                        type="button"
                        disabled={loading}
                        onClick={() => handleChipClick(item)}
                        className="subject-section-toggle"
                        style={{
                          padding: "7px 12px",
                          fontSize: "13px",
                          fontWeight: 500,
                          borderRadius: "999px",
                          border: "1.5px solid #eab308",
                          background: "rgba(9, 9, 11, 0.88)",
                          color: "#ffffff",
                          cursor: loading ? "not-allowed" : "pointer",
                          textAlign: "left",
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {error && (
                    <div
                      role="alert"
                      style={{
                        marginTop: "14px",
                        padding: "11px 13px",
                        borderRadius: "10px",
                        background: "rgba(9, 9, 11, 0.88)",
                        border: "1.5px solid #eab308",
                        color: "#ffffff",
                        fontSize: "14px",
                      }}
                    >
                      {error}
                    </div>
                  )}
                </section>

                {/* Recommendation Output */}
                {recommendation && (
                  <section
                    style={{
                      background: "rgba(9, 9, 11, 0.88)",
                      color: "#ffffff",
                      border: "1.5px solid #eab308",
                      borderRadius: "14px",
                      padding: "18px",
                      marginBottom: "20px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                        paddingBottom: "10px",
                        marginBottom: "12px",
                        borderBottom: "1.5px solid #eab308",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: 600,
                          color: "#ffffff",
                        }}
                      >
                        Recommended Learning Path
                      </span>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <ExploreButton
                          label="Explore"
                          onClick={() => handleExploreSection("recommendation")}
                        />
                        <button
                          type="button"
                          onClick={handleCopy}
                          style={{
                            padding: "6px 12px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            borderRadius: "8px",
                            border: "1.5px solid #eab308",
                            background: copied
                              ? "#eab308"
                              : "rgba(9, 9, 11, 0.88)",
                            color: "#ffffff",
                            cursor: "pointer",
                          }}
                        >
                          {copied ? "Copied!" : "Copy"}
                        </button>
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: "14.5px",
                        lineHeight: 1.65,
                        overflowX: "auto",
                        color: "#ffffff",
                      }}
                    >
                      <ReactMarkdown>{recommendation}</ReactMarkdown>
                    </div>
                  </section>
                )}

                {/* Selected Course Detail + YouTube Recommendations */}
                {selectedCourse && (
                  <section
                    style={{
                      background: "rgba(9, 9, 11, 0.88)",
                      color: "#ffffff",
                      border: "1.5px solid #eab308",
                      borderRadius: "14px",
                      padding: "18px",
                      marginBottom: "20px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                        gap: "10px",
                        paddingBottom: "12px",
                        marginBottom: "14px",
                        borderBottom: "1.5px solid #eab308",
                      }}
                    >
                      <div>
                        <h2
                          style={{
                            margin: 0,
                            fontSize: "1.2rem",
                            color: "#ffffff",
                          }}
                        >
                          {selectedCourse.displayName}
                        </h2>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "8px",
                            marginTop: "8px",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "12px",
                              padding: "3px 10px",
                              borderRadius: "999px",
                              border: "1.5px solid #eab308",
                              color: "#ffffff",
                            }}
                          >
                            {selectedCourse.displayCategory}
                          </span>
                          <span
                            style={{
                              fontSize: "12px",
                              padding: "3px 10px",
                              borderRadius: "999px",
                              border: "1.5px solid #eab308",
                              color: "#ffffff",
                            }}
                          >
                            {selectedCourse.displayLevel}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: "8px" }}>
                        <ExploreButton
                          label="Explore Tab"
                          onClick={() => handleExploreSubject(selectedCourse)}
                        />
                        <button
                          type="button"
                          onClick={() => setSelectedCourse(null)}
                          style={{
                            padding: "6px 12px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            borderRadius: "8px",
                            border: "1.5px solid #eab308",
                            background: "rgba(9, 9, 11, 0.88)",
                            color: "#ffffff",
                            cursor: "pointer",
                          }}
                        >
                          Close
                        </button>
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: "14.5px",
                        lineHeight: 1.65,
                        color: "#ffffff",
                        marginBottom: "14px",
                      }}
                    >
                      {overviewLoading && (
                        <p
                          style={{
                            margin: "0 0 8px",
                            fontSize: "12.5px",
                            opacity: 0.8,
                          }}
                        >
                          Loading detailed AI overview...
                        </p>
                      )}
                      <ReactMarkdown>{courseOverview}</ReactMarkdown>
                    </div>

                    <TimeToFinishSection
                      courseName={selectedCourse.displayName}
                      category={selectedCourse.displayCategory}
                      level={selectedCourse.displayLevel}
                      description={selectedCourse.displayDesc}
                    />

                    {/* Subject Action: Opens Let's Begin in a New Browser Tab */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "flex-end",
                        padding: "6px 0 14px",
                      }}
                    >
                      <LetsBeginButton
                        onClick={() => openSubjectInNewBrowserTab(selectedCourse)}
                      />
                    </div>

                    <div
                      style={{
                        borderTop: "1.5px solid #eab308",
                        paddingTop: "14px",
                      }}
                    >
                      <h3
                        style={{
                          margin: "0 0 10px",
                          fontSize: "1rem",
                          color: "#ffffff",
                        }}
                      >
                        YouTube Recommendations
                      </h3>

                      {ytLoading ? (
                        <p
                          style={{
                            margin: 0,
                            fontSize: "13.5px",
                            color: "#ffffff",
                          }}
                        >
                          Fetching YouTube videos...
                        </p>
                      ) : (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "10px",
                          }}
                        >
                          {ytVideos.map((vid) => (
                            <a
                              key={vid.id}
                              href={vid.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                                padding: "10px 12px",
                                borderRadius: "10px",
                                border: "1.5px solid #eab308",
                                background: "rgba(9, 9, 11, 0.88)",
                                color: "#ffffff",
                                textDecoration: "none",
                              }}
                            >
                              {vid.thumbnail && (
                                <img
                                  src={vid.thumbnail}
                                  alt={vid.title}
                                  style={{
                                    width: "96px",
                                    height: "54px",
                                    objectFit: "cover",
                                    borderRadius: "6px",
                                    border: "1px solid #eab308",
                                    flexShrink: 0,
                                  }}
                                />
                              )}
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div
                                  style={{
                                    fontWeight: 700,
                                    fontSize: "13.5px",
                                    color: "#ffffff",
                                  }}
                                >
                                  {vid.title}
                                </div>
                                <div
                                  style={{
                                    fontSize: "12px",
                                    color: "#ffffff",
                                    opacity: 0.8,
                                    marginTop: "3px",
                                  }}
                                >
                                  {vid.channelTitle} • Watch on YouTube
                                </div>
                              </div>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {/* Courses Catalog */}
                {courses.length > 0 && (
                  <section
                    style={{
                      background: "rgba(9, 9, 11, 0.88)",
                      color: "#ffffff",
                      border: "1.5px solid #eab308",
                      borderRadius: "14px",
                      padding: "18px",
                      marginBottom: "18px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        marginBottom: "12px",
                      }}
                    >
                      <h2
                        style={{ margin: 0, fontSize: "1.1rem", color: "#ffffff" }}
                      >
                        Available Courses
                      </h2>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <ExploreButton
                          label="Explore All"
                          onClick={() => handleExploreSection("catalog")}
                        />
                        <span
                          style={{
                            fontSize: "12.5px",
                            fontWeight: 600,
                            padding: "4px 10px",
                            borderRadius: "999px",
                            background: "rgba(9, 9, 11, 0.88)",
                            color: "#ffffff",
                            border: "1.5px solid #eab308",
                          }}
                        >
                          {filteredCourses.length} / {courses.length}
                        </span>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                      placeholder="Search courses (e.g., python, neural, sql)..."
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        padding: "10px 12px",
                        fontSize: "14.5px",
                        marginBottom: "14px",
                        borderRadius: "10px",
                        border: "1.5px solid #eab308",
                        background: "rgba(9, 9, 11, 0.88)",
                        color: "#ffffff",
                      }}
                    />

                    {filteredCourses.length > 0 ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "10px",
                          maxHeight: "368px",
                          overflowY: "auto",
                          paddingRight: "4px",
                        }}
                      >
                        {filteredCourses.map((c, idx) => {
                          const titleText = getCourseTitle(c, idx);
                          const est = getSubjectCompletionEstimate(
                            titleText,
                            c.category || "General",
                            c.difficulty_level || "All Levels",
                            c.description || ""
                          );
                          return (
                            <div
                              key={c.id || idx}
                              onClick={() => handleCourseClick(c)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  handleCourseClick(c);
                                }
                              }}
                              style={{
                                width: "100%",
                                boxSizing: "border-box",
                                textAlign: "left",
                                padding: "12px 14px",
                                borderRadius: "10px",
                                border: "1.5px solid #eab308",
                                background: "rgba(9, 9, 11, 0.88)",
                                cursor: "pointer",
                                color: "#ffffff",
                                flexShrink: 0,
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: "8px",
                                }}
                              >
                                <div
                                  style={{
                                    fontWeight: 700,
                                    fontSize: "14.5px",
                                    color: "#ffffff",
                                  }}
                                >
                                  {titleText}
                                </div>
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    flexShrink: 0,
                                  }}
                                >
                                  <LetsBeginButton
                                    compact
                                    onClick={() => openSubjectInNewBrowserTab(c)}
                                  />
                                  <ExploreButton
                                    label="Explore"
                                    compact
                                    onClick={() => handleExploreSubject(c)}
                                  />
                                </div>
                              </div>
                              <div
                                style={{
                                  marginTop: "5px",
                                  fontSize: "11.5px",
                                  color: "#eab308",
                                  fontWeight: 600,
                                }}
                              >
                                Time need to Finish: {est.tentativeLabel}
                              </div>
                              {c.description && (
                                <p
                                  style={{
                                    margin: "6px 0 0",
                                    fontSize: "13.5px",
                                    color: "#ffffff",
                                    lineHeight: 1.45,
                                  }}
                                >
                                  {c.description}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p
                        style={{
                          margin: 0,
                          color: "#ffffff",
                          fontSize: "14px",
                        }}
                      >
                        No courses match "{courseSearch}".
                      </p>
                    )}
                  </section>
                )}

                {/* Course Spotlight Slideshow Section in the Lower Area */}
                {courses.length > 0 && activeSlideCourse && (
                  <section
                    style={{
                      background: "rgba(9, 9, 11, 0.88)",
                      color: "#ffffff",
                      border: "1.5px solid #eab308",
                      borderRadius: "14px",
                      padding: "18px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        marginBottom: "12px",
                      }}
                    >
                      <h2
                        style={{ margin: 0, fontSize: "1.1rem", color: "#ffffff" }}
                      >
                        Course Spotlight Slideshow
                      </h2>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <LetsBeginButton
                          compact
                          onClick={() =>
                            openSubjectInNewBrowserTab(activeSlideCourse)
                          }
                        />
                        <ExploreButton
                          label="Explore"
                          onClick={() => handleExploreSubject(activeSlideCourse)}
                        />
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: 600,
                            padding: "4px 10px",
                            borderRadius: "999px",
                            border: "1.5px solid #eab308",
                            color: "#ffffff",
                          }}
                        >
                          {(slideIndex % courses.length) + 1} / {courses.length}
                        </span>
                      </div>
                    </div>

                    <div
                      onClick={() => handleCourseClick(activeSlideCourse)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleCourseClick(activeSlideCourse);
                        }
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      <CourseArtwork
                        courseName={activeSlideName}
                        category={activeSlideCourse.category}
                        level={activeSlideCourse.difficulty_level}
                      />

                      <TimeToFinishSection
                        courseName={activeSlideName}
                        category={activeSlideCourse.category}
                        level={activeSlideCourse.difficulty_level}
                        description={activeSlideCourse.description}
                      />

                      {activeSlideCourse.description && (
                        <p
                          style={{
                            margin: "10px 0 0",
                            fontSize: "13.5px",
                            lineHeight: 1.5,
                            color: "#ffffff",
                          }}
                        >
                          {activeSlideCourse.description}
                        </p>
                      )}
                    </div>

                    {/* Slideshow Controls */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        marginTop: "14px",
                      }}
                    >
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={handlePrevSlide}
                          style={{
                            padding: "7px 12px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            borderRadius: "8px",
                            border: "1.5px solid #eab308",
                            background: "rgba(9, 9, 11, 0.88)",
                            color: "#ffffff",
                            cursor: "pointer",
                          }}
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          onClick={handleNextSlide}
                          style={{
                            padding: "7px 12px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            borderRadius: "8px",
                            border: "1.5px solid #eab308",
                            background: "rgba(9, 9, 11, 0.88)",
                            color: "#ffffff",
                            cursor: "pointer",
                          }}
                        >
                          Next
                        </button>
                      </div>

                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={() => setAutoPlaySlides((prev) => !prev)}
                          style={{
                            padding: "7px 12px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            borderRadius: "8px",
                            border: "1.5px solid #eab308",
                            background: autoPlaySlides
                              ? "#eab308"
                              : "rgba(9, 9, 11, 0.88)",
                            color: "#ffffff",
                            cursor: "pointer",
                          }}
                        >
                          {autoPlaySlides ? "Pause" : "Auto Play"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExploreSubject(activeSlideCourse)}
                          style={{
                            padding: "7px 12px",
                            fontSize: "12.5px",
                            fontWeight: 700,
                            borderRadius: "8px",
                            border: "1.5px solid #eab308",
                            background: "rgba(9, 9, 11, 0.88)",
                            color: "#eab308",
                            cursor: "pointer",
                          }}
                        >
                          Explore
                        </button>
                      </div>
                    </div>

                    {/* Quick Course Jump Strip */}
                    <div
                      style={{
                        display: "flex",
                        gap: "6px",
                        overflowX: "auto",
                        marginTop: "12px",
                        paddingBottom: "4px",
                      }}
                    >
                      {courses.map((c, i) => {
                        const label = getCourseTitle(c, i);
                        const isActive = i === slideIndex % courses.length;
                        return (
                          <button
                            key={c.id || i}
                            type="button"
                            onClick={() => setSlideIndex(i)}
                            style={{
                              padding: "5px 10px",
                              fontSize: "11.5px",
                              fontWeight: isActive ? 700 : 500,
                              borderRadius: "999px",
                              border: "1.5px solid #eab308",
                              background: isActive
                                ? "#eab308"
                                : "rgba(9, 9, 11, 0.88)",
                              color: "#ffffff",
                              whiteSpace: "nowrap",
                              cursor: "pointer",
                              flexShrink: 0,
                            }}
                          >
                            {i + 1}. {label}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
            ) : (
              /* Dedicated Explore Tab View Available to Every Subject & Section */
              <section
                style={{
                  background: "rgba(9, 9, 11, 0.9)",
                  color: "#ffffff",
                  border: "1.5px solid #eab308",
                  borderRadius: "14px",
                  padding: "18px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    paddingBottom: "12px",
                    marginBottom: "14px",
                    borderBottom: "1.5px solid #eab308",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: "11.5px",
                        fontWeight: 700,
                        color: "#eab308",
                      }}
                    >
                      EXPLORE TAB • {sectionLabels[exploreSource] || "DEEP-DIVE"}
                    </div>
                    <h2 style={{ margin: "3px 0 0", fontSize: "1.2rem" }}>
                      {activeExploreSubjectTitle}
                    </h2>
                  </div>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <LetsBeginButton
                      compact
                      onClick={() =>
                        openSubjectInNewBrowserTab(
                          selectedCourse ||
                            activeSlideCourse ||
                            activeExploreSubjectTitle
                        )
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setActiveTab("home")}
                      style={{
                        padding: "7px 12px",
                        fontSize: "12.5px",
                        fontWeight: 700,
                        borderRadius: "8px",
                        border: "1.5px solid #eab308",
                        background: "rgba(9, 9, 11, 0.88)",
                        color: "#ffffff",
                        cursor: "pointer",
                      }}
                    >
                      ← Back to Home
                    </button>
                  </div>
                </div>

                {/* Direct Subject / Course Switcher Inside Explore Tab */}
                {courses.length > 0 && (
                  <div style={{ marginBottom: "14px" }}>
                    <label
                      htmlFor="explore-subject-select"
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "#eab308",
                        marginBottom: "6px",
                      }}
                    >
                      Select Any Subject ({courses.length} Available)
                    </label>
                    <select
                      id="explore-subject-select"
                      value={
                        selectedCourse
                          ? String(
                              courses.findIndex(
                                (item, idx) =>
                                  getCourseTitle(item, idx) ===
                                  selectedCourse.displayName
                              )
                            )
                          : "0"
                      }
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        if (courses[idx]) handleExploreSubject(courses[idx]);
                      }}
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        padding: "10px 12px",
                        fontSize: "13.5px",
                        borderRadius: "10px",
                        border: "1.5px solid #eab308",
                        background: "rgba(9, 9, 11, 0.95)",
                        color: "#ffffff",
                      }}
                    >
                      {courses.map((c, i) => (
                        <option key={c.id || i} value={String(i)}>
                          {i + 1}. {getCourseTitle(c, i)} (
                          {c.category || "General"})
                        </option>
                      ))}
                    </select>

                    <div
                      style={{
                        display: "flex",
                        gap: "6px",
                        overflowX: "auto",
                        marginTop: "10px",
                        paddingBottom: "4px",
                      }}
                    >
                      {courses.map((c, i) => {
                        const titleText = getCourseTitle(c, i);
                        const isCurrent =
                          selectedCourse?.displayName === titleText;
                        return (
                          <button
                            key={c.id || i}
                            type="button"
                            onClick={() => handleExploreSubject(c)}
                            style={{
                              padding: "5px 10px",
                              fontSize: "11.5px",
                              fontWeight: isCurrent ? 700 : 500,
                              borderRadius: "999px",
                              border: "1.5px solid #eab308",
                              background: isCurrent
                                ? "#eab308"
                                : "rgba(9, 9, 11, 0.88)",
                              color: "#ffffff",
                              whiteSpace: "nowrap",
                              cursor: "pointer",
                              flexShrink: 0,
                            }}
                          >
                            {titleText}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Section View Switcher */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "8px",
                    marginBottom: "14px",
                  }}
                >
                  {Object.entries(sectionLabels).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleExploreSection(key)}
                      style={{
                        padding: "6px 11px",
                        fontSize: "12px",
                        fontWeight: exploreSource === key ? 700 : 500,
                        borderRadius: "999px",
                        border: "1.5px solid #eab308",
                        background:
                          exploreSource === key
                            ? "#eab308"
                            : "rgba(9, 9, 11, 0.88)",
                        color: "#ffffff",
                        cursor: "pointer",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {selectedCourse && (
                  <div style={{ marginBottom: "14px" }}>
                    <CourseArtwork
                      courseName={selectedCourse.displayName}
                      category={selectedCourse.displayCategory}
                      level={selectedCourse.displayLevel}
                    />
                  </div>
                )}

                <TimeToFinishSection
                  courseName={
                    selectedCourse?.displayName || activeExploreSubjectTitle
                  }
                  category={
                    selectedCourse?.displayCategory ||
                    activeSlideCourse?.category ||
                    "General"
                  }
                  level={
                    selectedCourse?.displayLevel ||
                    activeSlideCourse?.difficulty_level ||
                    "All Levels"
                  }
                  description={
                    selectedCourse?.displayDesc ||
                    activeSlideCourse?.description ||
                    ""
                  }
                />

                <div
                  style={{
                    fontSize: "14.5px",
                    lineHeight: 1.65,
                    color: "#ffffff",
                    marginBottom: "18px",
                  }}
                >
                  {exploreLoading && (
                    <p
                      style={{
                        margin: "0 0 8px",
                        fontSize: "12.5px",
                        color: "#eab308",
                      }}
                    >
                      Generating precise subject breakdown...
                    </p>
                  )}
                  <ReactMarkdown>
                    {exploreDetail ||
                      "Select any subject or section to view precise details here."}
                  </ReactMarkdown>
                </div>

                {ytVideos.length > 0 && (
                  <div
                    style={{
                      borderTop: "1.5px solid #eab308",
                      paddingTop: "14px",
                    }}
                  >
                    <h3
                      style={{
                        margin: "0 0 10px",
                        fontSize: "1rem",
                        color: "#ffffff",
                      }}
                    >
                      Recommended Video Resources
                    </h3>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "10px",
                      }}
                    >
                      {ytVideos.map((vid) => (
                        <a
                          key={vid.id}
                          href={vid.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            padding: "10px 12px",
                            borderRadius: "10px",
                            border: "1.5px solid #eab308",
                            background: "rgba(9, 9, 11, 0.88)",
                            color: "#ffffff",
                            textDecoration: "none",
                          }}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                fontWeight: 700,
                                fontSize: "13.5px",
                                color: "#ffffff",
                              }}
                            >
                              {vid.title}
                            </div>
                            <div
                              style={{
                                fontSize: "12px",
                                color: "#ffffff",
                                opacity: 0.8,
                                marginTop: "3px",
                              }}
                            >
                              {vid.channelTitle} • Open on YouTube
                            </div>
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
