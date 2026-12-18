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

  const uniqueOffset = (seed % 19) - 6;
  const totalHours = Math.max(14, Math.min(85, baseHours + uniqueOffset));

  const weeksAt2h = Math.max(1, Math.ceil(totalHours / (2 * 5)));
  const weeksAt3h = Math.max(1, Math.ceil(totalHours / (3 * 5)));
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

function isTrainStandaloneTab() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("train") === "1";
  } catch {
    return false;
  }
}

function openTrainInNewBrowserTab() {
  const url = new URL(window.location.href);
  url.searchParams.delete("begin");
  url.searchParams.delete("subject");
  url.searchParams.delete("category");
  url.searchParams.delete("level");
  url.searchParams.set("train", "1");

  window.open(url.toString(), "_blank", "noopener,noreferrer");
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
  const isTrainPage = useMemo(() => isTrainStandaloneTab(), []);

  const [activeTab, setActiveTab] = useState(isTrainPage ? "train" : "home"); // "home" | "train" | "explore"
  const [exploreSource, setExploreSource] = useState("subject");

  // Let's Train tab state
  const [trainAge, setTrainAge] = useState("");
  const [trainEducation, setTrainEducation] = useState("");
  const [trainStream, setTrainStream] = useState("");
  const [trainGoal, setTrainGoal] = useState("");
  const [trainError, setTrainError] = useState("");
  const [trainSubmitted, setTrainSubmitted] = useState(false);
  const [trainRecommendation, setTrainRecommendation] = useState("");
  const [trainRecLoading, setTrainRecLoading] = useState(false);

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

  const [goalCycleTick, setGoalCycleTick] = useState(0);

  const [slideIndex, setSlideIndex] = useState(0);
  const [autoPlaySlides, setAutoPlaySlides] = useState(true);

  const [listening, setListening] = useState(false);
  const [pickedImage, setPickedImage] = useState(null);
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState(null);
  const [authMethod, setAuthMethod] = useState("password");
  const [authName, setAuthName] = useState("");
  const [authContact, setAuthContact] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [, setGeneratedOtp] = useState("");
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
    if (isTrainPage) {
      setActiveTab("train");
    }
  }, [isTrainPage]);

  useEffect(() => {
    try {
      localStorage.setItem("corsathi_users_db", JSON.stringify(registeredUsers));
    } catch {
      // Ignore storage errors
    }
  }, [registeredUsers]);

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem("corsathi_user", JSON.stringify(currentUser));
      } else {
        localStorage.removeItem("corsathi_user");
      }
    } catch {
      // Ignore storage errors
    }
  }, [currentUser]);

  useEffect(() => {
    const timer = setInterval(() => {
      setGoalCycleTick((prev) => prev + 1);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function loadCourses() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/courses`);
        const data = await res.json();
        if (res.ok && Array.isArray(data)) {
          setCourses(data);
        }
      } catch {
        // Courses can still be recommended even if catalog fails to load
      }
    }
    loadCourses();
  }, []);

  useEffect(() => {
    if (!autoPlaySlides || courses.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % courses.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [autoPlaySlides, courses.length]);

  useEffect(() => {
    if (slideIndex >= courses.length && courses.length > 0) {
      setSlideIndex(0);
    }
  }, [courses.length, slideIndex]);

  useEffect(() => {
    if (!beginParams.isBeginPage) return;

    const subjectTitle = beginParams.subject;
    const subjectCategory = beginParams.category;
    const subjectLevel = beginParams.level;

    setActiveTab("explore");
    setExploreSource("subject");
    setSelectedCourse({
      course_name: subjectTitle,
      category: subjectCategory,
      difficulty_level: subjectLevel,
    });

    fetchSubjectGuide(subjectTitle, subjectCategory, subjectLevel);
    fetchYouTubeVideos(subjectTitle, subjectCategory);
  }, [beginParams]);

  const hasTrainOptionalInput = Boolean(
    trainStream.trim() || trainGoal.trim()
  );

  const matchedTrainCourses = useMemo(() => {
    const tokens = `${trainStream} ${trainGoal} ${trainEducation}`
      .toLowerCase()
      .split(/[\s,/&-]+/)
      .filter((t) => t.length > 2);

    if (courses.length === 0) return [];
    if (tokens.length === 0) return courses.slice(0, 6);

    const scored = courses
      .map((course, idx) => {
        const title = getCourseTitle(course, idx);
        const haystack = `${title} ${course?.category || ""} ${
          course?.difficulty_level || ""
        } ${course?.description || ""}`.toLowerCase();
        let score = 0;
        tokens.forEach((tok) => {
          if (haystack.includes(tok)) score += 1;
        });
        return { course, idx, score };
      })
      .sort((a, b) => b.score - a.score);

    const positive = scored.filter((item) => item.score > 0);
    return (positive.length > 0 ? positive : scored).slice(0, 6);
  }, [courses, trainStream, trainEducation, trainGoal]);

  useEffect(() => {
    if (activeTab !== "train") return;
    const ageNum = Number(trainAge);
    const mandatoryOk =
      Number.isFinite(ageNum) &&
      ageNum >= 5 &&
      ageNum <= 100 &&
      Boolean(trainEducation.trim());

    if (!mandatoryOk || !hasTrainOptionalInput) {
      setTrainRecommendation("");
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setTrainRecLoading(true);
      try {
        const promptParts = [
          `Age: ${ageNum}`,
          `Highest Education: ${trainEducation.trim()}`,
        ];
        if (trainStream.trim()) {
          promptParts.push(`Stream: ${trainStream.trim()}`);
        }
        if (trainGoal.trim()) {
          promptParts.push(`Wants to learn: ${trainGoal.trim()}`);
        }

        const res = await fetch(`${API_BASE_URL}/api/recommend`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            userGoal: `Recommend tailored courses, subjects, and a concise study path for a learner with ${promptParts.join(
              ", "
            )}.`,
          }),
        });
        const data = await res.json();
        if (res.ok && data?.recommendation) {
          setTrainRecommendation(data.recommendation);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setTrainRecommendation("");
        }
      } finally {
        setTrainRecLoading(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    activeTab,
    trainAge,
    trainEducation,
    trainStream,
    trainGoal,
    hasTrainOptionalInput,
  ]);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter((c, idx) => {
      const title = getCourseTitle(c, idx).toLowerCase();
      const cat = String(c?.category || "").toLowerCase();
      const lvl = String(c?.difficulty_level || "").toLowerCase();
      const desc = String(c?.description || "").toLowerCase();
      return (
        title.includes(q) ||
        cat.includes(q) ||
        lvl.includes(q) ||
        desc.includes(q)
      );
    });
  }, [courses, courseSearch]);

  const rotatingQuickGoals = useMemo(() => {
    if (courses.length > 0) {
      const offset = (goalCycleTick * 2) % courses.length;
      const picked = [];
      for (let i = 0; i < Math.min(4, courses.length); i += 1) {
        const course = courses[(offset + i) % courses.length];
        picked.push(getCourseTitle(course, (offset + i) % courses.length));
      }
      return picked;
    }
    const shift = goalCycleTick % QUICK_GOALS.length;
    return [...QUICK_GOALS.slice(shift), ...QUICK_GOALS.slice(0, shift)];
  }, [courses, goalCycleTick]);

  async function fetchYouTubeVideos(courseName, category = "") {
    setYtLoading(true);
    const fallbackList = buildYouTubeSearchLinks(courseName, category);

    if (!YOUTUBE_API_KEY) {
      setYtVideos(fallbackList);
      setYtLoading(false);
      return;
    }

    try {
      const q = `${courseName} ${category} tutorial course`.trim();
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=4&q=${encodeURIComponent(
        q
      )}&key=${encodeURIComponent(YOUTUBE_API_KEY)}`;
      const res = await fetch(url);
      const data = await res.json();

      if (res.ok && Array.isArray(data.items) && data.items.length > 0) {
        const mapped = data.items.map((item) => ({
          id: item.id?.videoId || item.etag,
          title: item.snippet?.title || `${courseName} Video`,
          channelTitle: item.snippet?.channelTitle || "YouTube",
          url: item.id?.videoId
            ? `https://www.youtube.com/watch?v=${item.id.videoId}`
            : fallbackList[0].url,
          thumbnail: item.snippet?.thumbnails?.medium?.url || null,
        }));
        setYtVideos(mapped);
      } else {
        setYtVideos(fallbackList);
      }
    } catch {
      setYtVideos(fallbackList);
    } finally {
      setYtLoading(false);
    }
  }

  async function fetchSubjectGuide(courseName, category = "", level = "") {
    setOverviewLoading(true);
    setCourseOverview("");

    try {
      const res = await fetch(`${API_BASE_URL}/api/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userGoal: `Give a clear, structured learning overview, core topics, and step-by-step study path for the subject "${courseName}" (${category || "General"}, ${level || "All Levels"}).`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not load subject guide.");
      }
      setCourseOverview(
        data.recommendation ||
          `Start with the fundamentals of **${courseName}**, practice hands-on exercises, and build a small project.`
      );
    } catch (err) {
      setCourseOverview(
        err.message ||
          `Start with the core concepts of **${courseName}** and practice step by step.`
      );
    } finally {
      setOverviewLoading(false);
    }
  }

  async function handleSelectCourse(course, idx = 0) {
    const title = getCourseTitle(course, idx);
    const category = course?.category || "General";
    const level = course?.difficulty_level || "All Levels";
    const description = course?.description || "";

    setSelectedCourse({
      ...course,
      course_name: title,
      category,
      difficulty_level: level,
      description,
    });
    setActiveTab("explore");
    setExploreSource("subject");
    setExploreDetail("");
    setError("");

    await Promise.all([
      fetchSubjectGuide(title, category, level),
      fetchYouTubeVideos(title, category),
    ]);
  }

  async function handleExploreMore(topicText, sourceType = "goal") {
    const cleanTopic = (topicText || "").trim();
    if (!cleanTopic) return;

    setActiveTab("explore");
    setExploreSource(sourceType);
    setExploreLoading(true);
    setExploreDetail("");
    setError("");

    if (!selectedCourse) {
      setSelectedCourse({
        course_name: cleanTopic,
        category: "Learning Path",
        difficulty_level: "All Levels",
      });
    }

    fetchYouTubeVideos(cleanTopic, "");

    try {
      const res = await fetch(`${API_BASE_URL}/api/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userGoal: `Provide an in-depth roadmap, key concepts, practical projects, and recommended courses for: "${cleanTopic}".`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load detailed exploration.");
      }
      setExploreDetail(data.recommendation || "");
    } catch (err) {
      setExploreDetail(
        err.message || "Could not fetch extra details right now."
      );
    } finally {
      setExploreLoading(false);
    }
  }

  async function handleRecommend(e, overrideGoal = null) {
    if (e && e.preventDefault) e.preventDefault();
    setError("");
    setCopied(false);

    const trimmedGoal = (
      typeof overrideGoal === "string" ? overrideGoal : userGoal
    ).trim();
    if (!trimmedGoal) {
      setError("Please enter your learning goal first.");
      return;
    }
    if (trimmedGoal.length > MAX_GOAL_CHARS) {
      setError(`Learning goal must be ${MAX_GOAL_CHARS} characters or fewer.`);
      return;
    }

    setLoading(true);
    setRecommendation("");

    try {
      const res = await fetch(`${API_BASE_URL}/api/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userGoal: trimmedGoal }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Something went wrong");
      }

      setRecommendation(data.recommendation || "No recommendation returned.");
    } catch (err) {
      setError(err.message || "Failed to connect to server.");
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    if (!recommendation) return;
    navigator.clipboard?.writeText(recommendation);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleToggleVoiceInput() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Voice-to-text is not supported in this browser. Please type your learning goal."
      );
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    setError("");
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
    };

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      setUserGoal(transcript.slice(0, MAX_GOAL_CHARS));
    };

    recognition.onerror = () => {
      setListening(false);
      setError("Could not capture voice. Please check microphone permission.");
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  }

  function handleImageSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    const reader = new FileReader();
    reader.onload = () => {
      const baseName = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ");
      setPickedImage({
        name: file.name,
        previewUrl: String(reader.result || ""),
      });
      if (!userGoal.trim() && baseName.trim()) {
        setUserGoal(`Learn about ${baseName.trim()}`.slice(0, MAX_GOAL_CHARS));
      }
    };
    reader.readAsDataURL(file);
  }

  function openAuthModal(mode, method = "password") {
    setMenuOpen(false);
    setAuthModalMode(mode);
    setAuthMethod(method);
    setAuthName("");
    setAuthContact("");
    setAuthPassword("");
    setOtpInput("");
    setGeneratedOtp("");
    setOtpSent(false);
    setOtpVerified(false);
    setAuthMessage("");
    setError("");
  }

  function handleSocialAuth(provider) {
    const normalizedId = `${provider.toLowerCase()}_learner`;
    const existing = registeredUsers.find(
      (u) => u.contact === normalizedId || u.userId === normalizedId
    );
    const userRecord = existing || {
      userId: generateUniqueUserId(provider),
      name: `${provider} User`,
      contact: normalizedId,
      password: generateUniquePassword(provider),
      provider,
    };

    if (!existing) {
      setRegisteredUsers((prev) => [...prev, userRecord]);
    }

    setCurrentUser({
      userId: userRecord.userId,
      name: userRecord.name,
      contact: userRecord.contact,
      provider,
    });
    setAuthModalMode(null);
    setAuthMessage(`Signed in with ${provider}. Unique ID: ${userRecord.userId}`);
  }

  async function handleSendOtp() {
    const cleanContact = normalizeContact(authContact);
    if (!cleanContact) {
      setAuthMessage("Please enter your email address or phone number first.");
      return;
    }

    setAuthMessage("Sending OTP...");
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contact: cleanContact }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to send OTP.");
      }

      setGeneratedOtp("");
      setOtpSent(true);
      setOtpVerified(false);
      setAuthMessage(data.message || `OTP sent to ${cleanContact}.`);
    } catch (err) {
      setAuthMessage(err.message || "Could not send OTP.");
    }
  }

  async function handleVerifyOtp() {
    const cleanContact = normalizeContact(authContact);
    if (!otpInput.trim()) {
      setAuthMessage("Please enter the OTP sent to your email or phone.");
      return;
    }

    setAuthMessage("Verifying OTP...");
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact: cleanContact,
          otp: otpInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        throw new Error(data.error || "Invalid OTP. Please check and try again.");
      }

      const backendUser = data.user || {};
      const resolvedName =
        authName.trim() ||
        backendUser.name ||
        cleanContact.split("@")[0] ||
        "Learner";
      const resolvedUserId =
        backendUser.userId || generateUniqueUserId(resolvedName || cleanContact);
      const uniquePassword =
        authPassword.trim() || generateUniquePassword(cleanContact);

      const userRecord = {
        userId: resolvedUserId,
        name: resolvedName,
        contact: backendUser.contact || cleanContact,
        password: uniquePassword,
        verifiedByOtp: true,
      };

      setRegisteredUsers((prev) => {
        const filtered = prev.filter((u) => u.contact !== userRecord.contact);
        return [...filtered, userRecord];
      });
      setCurrentUser({
        userId: userRecord.userId,
        name: userRecord.name,
        contact: userRecord.contact,
      });
      setOtpVerified(true);
      setAuthModalMode(null);
      setAuthMessage(
        `OTP verified! Logged in as ${userRecord.name} (ID: ${userRecord.userId}).`
      );
    } catch (err) {
      setAuthMessage(err.message || "OTP verification failed.");
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    const cleanContact = normalizeContact(authContact);
    const cleanName = authName.trim();
    const cleanPassword = authPassword.trim();

    if (authMethod === "otp") {
      await handleVerifyOtp();
      return;
    }

    if (!cleanContact) {
      setAuthMessage(
        authModalMode === "signin"
          ? "Please enter your email address or phone number."
          : "Please enter your email, phone number, or unique User ID."
      );
      return;
    }

    if (authModalMode === "signin") {
      if (!cleanName) {
        setAuthMessage("Please enter your full name to create an account.");
        return;
      }

      const passwordToUse =
        cleanPassword || generateUniquePassword(`${cleanName}${cleanContact}`);
      if (passwordToUse.length < 6) {
        setAuthMessage("Password must be at least 6 characters.");
        return;
      }

      setAuthMessage("Creating your account...");
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: cleanName,
            contact: cleanContact,
            password: passwordToUse,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Sign in / registration failed.");
        }

        const backendUser = data.user || {};
        const newUser = {
          userId: backendUser.userId || generateUniqueUserId(cleanName),
          name: backendUser.name || cleanName,
          contact: backendUser.contact || cleanContact,
          password: passwordToUse,
        };

        setRegisteredUsers((prev) => {
          const filtered = prev.filter((u) => u.contact !== newUser.contact);
          return [...filtered, newUser];
        });
        setCurrentUser({
          userId: newUser.userId,
          name: newUser.name,
          contact: newUser.contact,
        });
        setAuthModalMode(null);
        setAuthMessage(
          `Account created! Unique ID: ${newUser.userId} | Password: ${newUser.password}`
        );
      } catch (err) {
        setAuthMessage(err.message || "Could not create account.");
      }
      return;
    }

    if (!cleanPassword) {
      setAuthMessage("Please enter your unique password to log in.");
      return;
    }

    setAuthMessage("Logging in...");
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: cleanContact,
          password: cleanPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Invalid credentials or unique password.");
      }

      const backendUser = data.user || {};
      const loggedInUser = {
        userId: backendUser.userId || generateUniqueUserId(cleanContact),
        name: backendUser.name || cleanContact.split("@")[0] || "Learner",
        contact: backendUser.contact || cleanContact,
      };

      setCurrentUser(loggedInUser);
      setAuthModalMode(null);
      setAuthMessage(
        `Welcome back, ${loggedInUser.name}! (ID: ${loggedInUser.userId})`
      );
    } catch (err) {
      setAuthMessage(err.message || "Login failed.");
    }
  }

  function handleLogout() {
    setCurrentUser(null);
    setMenuOpen(false);
    setAuthMessage("You have been logged out.");
  }

  const activeSlideCourse =
    courses.length > 0 ? courses[slideIndex % courses.length] : null;
  const activeSlideTitle = activeSlideCourse
    ? getCourseTitle(activeSlideCourse, slideIndex % courses.length)
    : "";

  const pageBackgroundStyle = !bgImageFailed
    ? {
        backgroundImage: `linear-gradient(rgba(9, 9, 11, 0.78), rgba(9, 9, 11, 0.86)), url("${BACKGROUND_IMAGE_SRC}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundAttachment: "fixed",
        backgroundColor: "#09090b",
        color: "#ffffff",
      }
    : {
        backgroundColor: "#09090b",
        color: "#ffffff",
      };

  const goldOutlineBtn = {
    padding: "8px 14px",
    fontSize: "13px",
    fontWeight: 700,
    borderRadius: "8px",
    border: "1.5px solid #eab308",
    background: "rgba(9, 9, 11, 0.85)",
    color: "#eab308",
    cursor: "pointer",
  };

  const goldSolidBtn = {
    padding: "9px 16px",
    fontSize: "13.5px",
    fontWeight: 800,
    borderRadius: "8px",
    border: "1.5px solid #eab308",
    background: "#eab308",
    color: "#09090b",
    cursor: "pointer",
  };

  const panelStyle = {
    marginTop: "20px",
    padding: "16px",
    borderRadius: "12px",
    border: "1.5px solid #eab308",
    background: "rgba(9, 9, 11, 0.72)",
  };

  const inputStyle = {
    width: "100%",
    padding: "10px 12px",
    fontSize: "14px",
    borderRadius: "8px",
    border: "1.5px solid #eab308",
    background: "rgba(9, 9, 11, 0.85)",
    color: "#ffffff",
    boxSizing: "border-box",
    outline: "none",
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        ...pageBackgroundStyle,
        fontFamily: "system-ui, -apple-system, sans-serif",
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

      <div
        style={{
          maxWidth: "820px",
          margin: "0 auto",
          padding: "24px 16px 48px",
          position: "relative",
        }}
      >
        {/* Top Bar: Left Three-Dot Menu + Right Home / Let's Train / Explore Navigation */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "18px",
            position: "relative",
          }}
        >
          <div style={{ position: "relative" }}>
            <button
              type="button"
              aria-label="Account and menu options"
              onClick={() => setMenuOpen((prev) => !prev)}
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                border: "1.5px solid #eab308",
                background: menuOpen ? "#eab308" : "rgba(9, 9, 11, 0.85)",
                color: menuOpen ? "#09090b" : "#eab308",
                fontSize: "20px",
                fontWeight: 800,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                lineHeight: 1,
              }}
            >
              ⋮
            </button>

            {menuOpen && (
              <div
                style={{
                  position: "absolute",
                  top: "46px",
                  left: 0,
                  minWidth: "230px",
                  borderRadius: "12px",
                  border: "1.5px solid #eab308",
                  background: "#09090b",
                  padding: "8px",
                  zIndex: 30,
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                {currentUser ? (
                  <>
                    <div
                      style={{
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid rgba(234, 179, 8, 0.45)",
                        fontSize: "12.5px",
                      }}
                    >
                      <div style={{ fontWeight: 700, color: "#eab308" }}>
                        {currentUser.name}
                      </div>
                      <div style={{ fontSize: "11.5px", opacity: 0.9 }}>
                        ID: {currentUser.userId}
                      </div>
                      <div style={{ fontSize: "11.5px", opacity: 0.85 }}>
                        {currentUser.contact}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      style={{
                        ...goldOutlineBtn,
                        width: "100%",
                        textAlign: "left",
                      }}
                    >
                      Log out
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openAuthModal("login", "password")}
                      style={{
                        ...goldOutlineBtn,
                        width: "100%",
                        textAlign: "left",
                      }}
                    >
                      Log in (Unique Password)
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuthModal("signin", "password")}
                      style={{
                        ...goldSolidBtn,
                        width: "100%",
                        textAlign: "left",
                      }}
                    >
                      Sign in (Create Unique ID)
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuthModal("login", "otp")}
                      style={{
                        ...goldOutlineBtn,
                        width: "100%",
                        textAlign: "left",
                      }}
                    >
                      Verify via Email / Phone OTP
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={() => {
                const cleanUrl = new URL(window.location.href);
                cleanUrl.searchParams.delete("train");
                window.history.replaceState({}, "", cleanUrl.toString());
                setActiveTab("home");
              }}
              style={{
                ...goldOutlineBtn,
                background:
                  activeTab === "home" ? "#eab308" : "rgba(9, 9, 11, 0.85)",
                color: activeTab === "home" ? "#09090b" : "#eab308",
              }}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("train");
                openTrainInNewBrowserTab();
              }}
              style={{
                ...goldOutlineBtn,
                background:
                  activeTab === "train" ? "#eab308" : "rgba(9, 9, 11, 0.85)",
                color: activeTab === "train" ? "#09090b" : "#eab308",
              }}
            >
              Let&apos;s Train ↗
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("explore");
                if (!selectedCourse && courses.length > 0) {
                  handleSelectCourse(courses[0], 0);
                }
              }}
              style={{
                ...goldOutlineBtn,
                background:
                  activeTab === "explore" ? "#eab308" : "rgba(9, 9, 11, 0.85)",
                color: activeTab === "explore" ? "#09090b" : "#eab308",
              }}
            >
              Explore
            </button>
          </div>
        </div>

        {authMessage && (
          <div
            style={{
              marginBottom: "14px",
              padding: "10px 14px",
              borderRadius: "10px",
              border: "1.5px solid #eab308",
              background: "rgba(9, 9, 11, 0.85)",
              fontSize: "13px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <span>{authMessage}</span>
            <button
              type="button"
              onClick={() => setAuthMessage("")}
              style={{
                background: "transparent",
                border: "none",
                color: "#eab308",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Auth Modal */}
        {authModalMode && (
          <div
            style={{
              ...panelStyle,
              marginTop: 0,
              marginBottom: "20px",
              background: "rgba(9, 9, 11, 0.94)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "18px", color: "#eab308" }}>
                {authModalMode === "signin"
                  ? "Sign in to CorSathi"
                  : "Log in to CorSathi"}
              </h2>
              <button
                type="button"
                onClick={() => setAuthModalMode(null)}
                style={{
                  background: "transparent",
                  border: "1px solid #eab308",
                  borderRadius: "6px",
                  color: "#eab308",
                  padding: "2px 8px",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                Close
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "10px",
                marginBottom: "12px",
              }}
            >
              <button
                type="button"
                onClick={() => handleSocialAuth("Google")}
                style={{
                  ...goldOutlineBtn,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  color: "#ffffff",
                }}
              >
                <GoogleEmblem />
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                onClick={() => handleSocialAuth("Facebook")}
                style={{
                  ...goldOutlineBtn,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  color: "#ffffff",
                }}
              >
                <FacebookEmblem />
                <span>Continue with Facebook</span>
              </button>
            </div>

            <div style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
              <button
                type="button"
                onClick={() => {
                  setAuthMethod("password");
                  setAuthMessage("");
                }}
                style={{
                  ...goldOutlineBtn,
                  padding: "6px 12px",
                  fontSize: "12px",
                  background:
                    authMethod === "password"
                      ? "#eab308"
                      : "rgba(9, 9, 11, 0.85)",
                  color: authMethod === "password" ? "#09090b" : "#eab308",
                }}
              >
                Unique Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMethod("otp");
                  setAuthMessage("");
                }}
                style={{
                  ...goldOutlineBtn,
                  padding: "6px 12px",
                  fontSize: "12px",
                  background:
                    authMethod === "otp" ? "#eab308" : "rgba(9, 9, 11, 0.85)",
                  color: authMethod === "otp" ? "#09090b" : "#eab308",
                }}
              >
                Email / Phone OTP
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
                  placeholder="Full Name"
                  style={inputStyle}
                />
              )}

              <input
                type="text"
                value={authContact}
                onChange={(e) => setAuthContact(e.target.value)}
                placeholder={
                  authMethod === "otp"
                    ? "Email address or Phone number for OTP"
                    : authModalMode === "signin"
                    ? "Email address or Phone number"
                    : "Email, Phone number, or Unique User ID (e.g. CS-...)"
                }
                style={inputStyle}
              />

              {authMethod === "password" ? (
                <input
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder={
                    authModalMode === "signin"
                      ? "Create Unique Password (or leave blank to auto-generate)"
                      : "Enter your Unique Password"
                  }
                  style={inputStyle}
                />
              ) : (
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
                      gap: "8px",
                      flexWrap: "wrap",
                      alignItems: "center",
                    }}
                  >
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      style={goldOutlineBtn}
                    >
                      {otpSent ? "Resend OTP" : "Send OTP"}
                    </button>
                    {otpVerified && (
                      <span
                        style={{
                          fontSize: "12.5px",
                          color: "#eab308",
                          fontWeight: 700,
                        }}
                      >
                        ✓ OTP Verified
                      </span>
                    )}
                  </div>

                  <div
                    style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="Enter 6-digit OTP"
                      style={{ ...inputStyle, flex: "1 1 180px" }}
                    />
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      style={goldOutlineBtn}
                    >
                      Verify OTP
                    </button>
                  </div>
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                  marginTop: "4px",
                }}
              >
                <button type="submit" style={goldSolidBtn}>
                  {authMethod === "otp"
                    ? "Verify & Continue"
                    : authModalMode === "signin"
                    ? "Create Account & Sign in"
                    : "Log in"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openAuthModal(
                      authModalMode === "signin" ? "login" : "signin",
                      authMethod
                    )
                  }
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#eab308",
                    fontSize: "13px",
                    textDecoration: "underline",
                    cursor: "pointer",
                  }}
                >
                  {authModalMode === "signin"
                    ? "Already have an account? Log in"
                    : "New to CorSathi? Sign in"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <CorSathiEmblem
            imageFailed={logoImageFailed}
            onImageError={() => setLogoImageFailed(true)}
          />
          <h1
            style={{
              margin: 0,
              fontSize: "32px",
              fontWeight: 800,
              color: "#eab308",
              letterSpacing: "-0.02em",
            }}
          >
            CorSathi
          </h1>
          <p style={{ margin: "6px 0 0", color: "#ffffff", opacity: 0.9 }}>
            AI-powered course recommendations tailored to your learning goals.
          </p>
        </div>

        {activeTab === "home" ? (
          <>
            <form onSubmit={handleRecommend}>
              <label
                htmlFor="goal-input"
                style={{
                  display: "block",
                  fontWeight: 600,
                  marginBottom: "8px",
                  color: "#eab308",
                }}
              >
                What is your learning goal?
              </label>

              <div style={{ position: "relative" }}>
                <textarea
                  id="goal-input"
                  rows={3}
                  value={userGoal}
                  onChange={(e) =>
                    setUserGoal(e.target.value.slice(0, MAX_GOAL_CHARS))
                  }
                  placeholder="e.g., I want to transition into AI and machine learning in 3 months..."
                  style={{
                    width: "100%",
                    padding: "12px 86px 12px 12px",
                    fontSize: "15px",
                    borderRadius: "10px",
                    border: "1.5px solid #eab308",
                    background: "rgba(9, 9, 11, 0.78)",
                    color: "#ffffff",
                    resize: "vertical",
                    boxSizing: "border-box",
                    outline: "none",
                  }}
                />

                <div
                  style={{
                    position: "absolute",
                    top: "10px",
                    right: "10px",
                    display: "flex",
                    gap: "6px",
                  }}
                >
                  <button
                    type="button"
                    onClick={handleToggleVoiceInput}
                    title={listening ? "Stop voice input" : "Voice to text"}
                    aria-label={listening ? "Stop voice input" : "Voice to text"}
                    style={{
                      width: "34px",
                      height: "34px",
                      borderRadius: "8px",
                      border: "1.5px solid #eab308",
                      background: listening
                        ? "#eab308"
                        : "rgba(9, 9, 11, 0.9)",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <MicIcon active={listening} />
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Search with picture"
                    aria-label="Search with picture"
                    style={{
                      width: "34px",
                      height: "34px",
                      borderRadius: "8px",
                      border: "1.5px solid #eab308",
                      background: "rgba(9, 9, 11, 0.9)",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <CameraIcon />
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelect}
                  style={{ display: "none" }}
                />
              </div>

              {pickedImage && (
                <div
                  style={{
                    marginTop: "8px",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1px solid #eab308",
                    background: "rgba(9, 9, 11, 0.82)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    fontSize: "12.5px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    {pickedImage.previewUrl && (
                      <img
                        src={pickedImage.previewUrl}
                        alt={pickedImage.name}
                        style={{
                          width: "36px",
                          height: "36px",
                          objectFit: "cover",
                          borderRadius: "6px",
                          border: "1px solid #eab308",
                        }}
                      />
                    )}
                    <span>Image attached: {pickedImage.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickedImage(null)}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#eab308",
                      fontWeight: 700,
                      cursor: "pointer",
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
                  marginTop: "6px",
                  fontSize: "12.5px",
                  color: "#ffffff",
                  opacity: 0.85,
                }}
              >
                <span>
                  {listening
                    ? "Listening... speak your learning goal."
                    : "Tip: Use mic for voice typing or camera to attach a reference image."}
                </span>
                <span>
                  {userGoal.length}/{MAX_GOAL_CHARS}
                </span>
              </div>

              <div
                style={{
                  marginTop: "12px",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: "1px solid rgba(234, 179, 8, 0.55)",
                  background: "rgba(9, 9, 11, 0.68)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 700,
                      color: "#eab308",
                    }}
                  >
                    Learning Goal &amp; Discovery
                  </span>
                  <span style={{ fontSize: "11px", opacity: 0.75 }}>
                    Rotates every 5s
                  </span>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {rotatingQuickGoals.map((goal) => (
                    <div
                      key={goal}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "4px 6px 4px 10px",
                        borderRadius: "999px",
                        border: "1px solid #eab308",
                        background: "rgba(9, 9, 11, 0.85)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setUserGoal(goal);
                          handleRecommend(null, goal);
                        }}
                        style={{
                          padding: "2px 4px",
                          fontSize: "12.5px",
                          borderRadius: "999px",
                          border: "none",
                          background: "transparent",
                          color: "#ffffff",
                          cursor: "pointer",
                        }}
                      >
                        {goal}
                      </button>
                      <ExploreButton
                        compact
                        label="Explore"
                        onClick={() => handleExploreMore(goal, "goal")}
                      />
                      <LetsBeginButton
                        compact
                        onClick={() => openSubjectInNewBrowserTab(goal)}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div
                style={{
                  marginTop: "14px",
                  display: "flex",
                  gap: "10px",
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    padding: "11px 20px",
                    fontSize: "15px",
                    fontWeight: 700,
                    borderRadius: "8px",
                    border: "1.5px solid #eab308",
                    background: loading ? "rgba(234, 179, 8, 0.45)" : "#eab308",
                    color: "#09090b",
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  {loading ? "Finding Best Courses..." : "Get Recommendations"}
                </button>

                {(userGoal || recommendation || error || pickedImage) && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserGoal("");
                      setRecommendation("");
                      setError("");
                      setCopied(false);
                      setPickedImage(null);
                    }}
                    style={goldOutlineBtn}
                  >
                    Clear
                  </button>
                )}
              </div>
            </form>

            {error && (
              <div
                role="alert"
                style={{
                  marginTop: "18px",
                  padding: "12px 14px",
                  borderRadius: "8px",
                  background: "rgba(9, 9, 11, 0.88)",
                  color: "#eab308",
                  border: "1.5px solid #eab308",
                }}
              >
                {error}
              </div>
            )}

            {recommendation && (
              <div style={panelStyle}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "10px",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: "18px", color: "#eab308" }}>
                    Recommended Courses
                  </h2>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <ExploreButton
                      label="Explore"
                      onClick={() =>
                        handleExploreMore(
                          userGoal || "Recommended Learning Path",
                          "recommendation"
                        )
                      }
                    />
                    <LetsBeginButton
                      onClick={() =>
                        openSubjectInNewBrowserTab(
                          userGoal || "Recommended Learning Path"
                        )
                      }
                    />
                    <button type="button" onClick={handleCopy} style={goldOutlineBtn}>
                      {copied ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </div>

                <div style={{ lineHeight: 1.65, color: "#ffffff" }}>
                  <ReactMarkdown>{recommendation}</ReactMarkdown>
                </div>
              </div>
            )}

            {courses.length > 0 && activeSlideCourse && (
              <div style={panelStyle}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <h2 style={{ margin: 0, fontSize: "18px", color: "#eab308" }}>
                      Course Spotlight Slideshow
                    </h2>
                    <div style={{ fontSize: "12px", opacity: 0.8 }}>
                      Slide {(slideIndex % courses.length) + 1} of {courses.length}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() =>
                        setSlideIndex(
                          (prev) => (prev - 1 + courses.length) % courses.length
                        )
                      }
                      style={goldOutlineBtn}
                    >
                      ‹ Prev
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSlideIndex((prev) => (prev + 1) % courses.length)
                      }
                      style={goldOutlineBtn}
                    >
                      Next ›
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoPlaySlides((prev) => !prev)}
                      style={goldOutlineBtn}
                    >
                      {autoPlaySlides ? "Pause" : "Auto-Play"}
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    padding: "14px",
                    borderRadius: "10px",
                    border: "1px solid #eab308",
                    background: "rgba(9, 9, 11, 0.82)",
                  }}
                >
                  <CourseArtwork
                    courseName={activeSlideTitle}
                    category={activeSlideCourse?.category}
                    level={activeSlideCourse?.difficulty_level}
                  />

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "10px",
                      marginTop: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontWeight: 800,
                          fontSize: "16px",
                          color: "#eab308",
                        }}
                      >
                        {activeSlideTitle}
                      </div>
                      <div style={{ fontSize: "12.5px", opacity: 0.85 }}>
                        {activeSlideCourse?.category || "General"} •{" "}
                        {activeSlideCourse?.difficulty_level || "All Levels"}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <ExploreButton
                        label="Explore"
                        onClick={() =>
                          handleSelectCourse(
                            activeSlideCourse,
                            slideIndex % courses.length
                          )
                        }
                      />
                      <LetsBeginButton
                        onClick={() =>
                          openSubjectInNewBrowserTab(activeSlideCourse)
                        }
                      />
                    </div>
                  </div>

                  {activeSlideCourse?.description && (
                    <p
                      style={{
                        margin: "10px 0 0",
                        fontSize: "13.5px",
                        lineHeight: 1.55,
                        color: "#ffffff",
                        opacity: 0.92,
                      }}
                    >
                      {activeSlideCourse.description}
                    </p>
                  )}

                  <TimeToFinishSection
                    courseName={activeSlideTitle}
                    category={activeSlideCourse?.category}
                    level={activeSlideCourse?.difficulty_level}
                    description={activeSlideCourse?.description}
                  />
                </div>
              </div>
            )}

            {courses.length > 0 && (
              <div style={{ marginTop: "28px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                    marginBottom: "12px",
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: "18px", color: "#eab308" }}>
                    Available Courses ({filteredCourses.length})
                  </h2>
                  <input
                    type="text"
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    placeholder="Search courses..."
                    style={{
                      padding: "8px 12px",
                      fontSize: "13.5px",
                      borderRadius: "8px",
                      border: "1.5px solid #eab308",
                      minWidth: "210px",
                      background: "rgba(9, 9, 11, 0.85)",
                      color: "#ffffff",
                      outline: "none",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
                    gap: "12px",
                  }}
                >
                  {filteredCourses.map((course, idx) => {
                    const title = getCourseTitle(course, idx);
                    return (
                      <div
                        key={course.id || `${title}-${idx}`}
                        onClick={() => handleSelectCourse(course, idx)}
                        style={{
                          padding: "12px",
                          border: "1.5px solid #eab308",
                          borderRadius: "10px",
                          background: "rgba(9, 9, 11, 0.72)",
                          cursor: "pointer",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            gap: "8px",
                          }}
                        >
                          <div style={{ fontWeight: 700, color: "#eab308" }}>
                            {title}
                          </div>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <ExploreButton
                              compact
                              label="Explore"
                              onClick={() => handleSelectCourse(course, idx)}
                            />
                            <LetsBeginButton
                              compact
                              onClick={() => openSubjectInNewBrowserTab(course)}
                            />
                          </div>
                        </div>
                        <div
                          style={{
                            fontSize: "12.5px",
                            color: "#ffffff",
                            opacity: 0.85,
                            marginTop: "4px",
                          }}
                        >
                          {course.category || "General"} •{" "}
                          {course.difficulty_level || "All Levels"}
                        </div>
                        {course.description && (
                          <p
                            style={{
                              margin: "8px 0 0",
                              fontSize: "13px",
                              color: "#ffffff",
                              opacity: 0.92,
                            }}
                          >
                            {course.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : activeTab === "train" ? (
          <div style={panelStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
                marginBottom: "14px",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "11.5px",
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: "#eab308",
                    fontWeight: 700,
                  }}
                >
                  Training Tab
                </div>
                <h2
                  style={{ margin: "4px 0 0", fontSize: "22px", color: "#ffffff" }}
                >
                  Let&apos;s Train
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  const cleanUrl = new URL(window.location.href);
                  cleanUrl.searchParams.delete("train");
                  window.history.replaceState({}, "", cleanUrl.toString());
                  setActiveTab("home");
                }}
                style={goldOutlineBtn}
              >
                ← Back to Home
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const ageNum = Number(trainAge);
                if (
                  !trainAge ||
                  !Number.isFinite(ageNum) ||
                  ageNum < 5 ||
                  ageNum > 100
                ) {
                  setTrainError("Please enter a valid age (mandatory).");
                  return;
                }
                if (!trainEducation.trim()) {
                  setTrainError(
                    "Please enter your highest education (mandatory)."
                  );
                  return;
                }
                setTrainError("");
                setTrainSubmitted(true);
              }}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "12px",
                padding: "14px",
                borderRadius: "10px",
                border: "1px solid rgba(234, 179, 8, 0.65)",
                background: "rgba(9, 9, 11, 0.82)",
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    color: "#eab308",
                    marginBottom: "6px",
                  }}
                >
                  Your age *
                </label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  required
                  value={trainAge}
                  onChange={(e) => setTrainAge(e.target.value)}
                  placeholder="e.g., 22"
                  style={inputStyle}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    color: "#eab308",
                    marginBottom: "6px",
                  }}
                >
                  Your highest education *
                </label>
                <select
                  required
                  value={trainEducation}
                  onChange={(e) => setTrainEducation(e.target.value)}
                  style={inputStyle}
                >
                  <option value="">Select education</option>
                  <option value="10th / Secondary">10th / Secondary</option>
                  <option value="12th / Higher Secondary">
                    12th / Higher Secondary
                  </option>
                  <option value="Diploma">Diploma</option>
                  <option value="Undergraduate (B.Tech / B.Sc / B.Com / BA)">
                    Undergraduate (B.Tech / B.Sc / B.Com / BA)
                  </option>
                  <option value="Postgraduate">Postgraduate</option>
                </select>
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    color: "#eab308",
                    marginBottom: "6px",
                  }}
                >
                  Stream (optional — unlocks recommendations)
                </label>
                <input
                  type="text"
                  value={trainStream}
                  onChange={(e) => setTrainStream(e.target.value)}
                  placeholder="e.g., CSE, Commerce, Science, Arts"
                  style={inputStyle}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    color: "#eab308",
                    marginBottom: "6px",
                  }}
                >
                  What you want to learn (optional — unlocks recommendations)
                </label>
                <input
                  type="text"
                  value={trainGoal}
                  onChange={(e) => setTrainGoal(e.target.value)}
                  placeholder="e.g., Python, AI/ML, System Design"
                  style={inputStyle}
                />
              </div>

              <div
                style={{ gridColumn: "1 / -1", display: "flex", gap: "10px" }}
              >
                <button type="submit" style={goldSolidBtn}>
                  Show Courses &amp; Subjects
                </button>
              </div>
            </form>

            {trainError && (
              <div
                role="alert"
                style={{
                  marginTop: "12px",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1.5px solid #eab308",
                  color: "#eab308",
                  background: "rgba(9, 9, 11, 0.9)",
                  fontSize: "13px",
                }}
              >
                {trainError}
              </div>
            )}

            {hasTrainOptionalInput ? (
              <div
                style={{
                  marginTop: "16px",
                  padding: "14px",
                  borderRadius: "10px",
                  border: "1.5px solid #eab308",
                  background: "rgba(9, 9, 11, 0.85)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 8px",
                    fontSize: "16px",
                    color: "#eab308",
                  }}
                >
                  Recommended For You
                </h3>
                {trainRecLoading ? (
                  <p style={{ margin: 0, fontSize: "13px", color: "#eab308" }}>
                    Generating recommendations...
                  </p>
                ) : trainRecommendation ? (
                  <div style={{ lineHeight: 1.6 }}>
                    <ReactMarkdown>{trainRecommendation}</ReactMarkdown>
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: "13px", opacity: 0.85 }}>
                    Fill Age &amp; Highest Education to fetch AI recommendations
                    for{" "}
                    <strong>
                      {[trainStream.trim(), trainGoal.trim()]
                        .filter(Boolean)
                        .join(" • ")}
                    </strong>
                    .
                  </p>
                )}
              </div>
            ) : (
              <p style={{ marginTop: "12px", fontSize: "12.5px", opacity: 0.8 }}>
                Tip: Fill <strong>Stream</strong> or{" "}
                <strong>What you want to learn</strong> to display personalized
                recommendations.
              </p>
            )}

            {(trainSubmitted || matchedTrainCourses.length > 0) && (
              <div style={{ marginTop: "20px" }}>
                <h3
                  style={{
                    margin: "0 0 10px",
                    fontSize: "16px",
                    color: "#eab308",
                  }}
                >
                  Courses &amp; Subjects
                </h3>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
                    gap: "12px",
                  }}
                >
                  {matchedTrainCourses.map(({ course, idx }) => {
                    const title = getCourseTitle(course, idx);
                    return (
                      <div
                        key={course.id || `${title}-${idx}`}
                        onClick={() => handleSelectCourse(course, idx)}
                        style={{
                          padding: "12px",
                          borderRadius: "10px",
                          border: "1.5px solid #eab308",
                          background: "rgba(9, 9, 11, 0.82)",
                          cursor: "pointer",
                        }}
                      >
                        <div style={{ fontWeight: 700, color: "#eab308" }}>
                          {title}
                        </div>
                        <div
                          style={{
                            fontSize: "12px",
                            opacity: 0.85,
                            marginTop: "4px",
                          }}
                        >
                          {course.category || "General"} •{" "}
                          {course.difficulty_level || "All Levels"}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            marginTop: "10px",
                            flexWrap: "wrap",
                          }}
                        >
                          <ExploreButton
                            compact
                            label="Explore"
                            onClick={() => handleSelectCourse(course, idx)}
                          />
                          <LetsBeginButton
                            compact
                            onClick={() => openSubjectInNewBrowserTab(course)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={panelStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
                marginBottom: "14px",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "11.5px",
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: "#eab308",
                    fontWeight: 700,
                  }}
                >
                  {exploreSource === "goal"
                    ? "Learning Goal Exploration"
                    : exploreSource === "recommendation"
                    ? "Recommendation Deep Dive"
                    : "Subject Learning Hub"}
                </div>
                <h2
                  style={{ margin: "4px 0 0", fontSize: "22px", color: "#ffffff" }}
                >
                  {selectedCourse?.course_name || userGoal || "Explore Subject"}
                </h2>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <LetsBeginButton
                  onClick={() =>
                    openSubjectInNewBrowserTab(
                      selectedCourse || userGoal || "Selected Subject"
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() => setActiveTab("home")}
                  style={goldOutlineBtn}
                >
                  ← Back to Home
                </button>
              </div>
            </div>

            {selectedCourse && (
              <>
                <CourseArtwork
                  courseName={selectedCourse.course_name}
                  category={selectedCourse.category}
                  level={selectedCourse.difficulty_level}
                />
                <TimeToFinishSection
                  courseName={selectedCourse.course_name}
                  category={selectedCourse.category}
                  level={selectedCourse.difficulty_level}
                  description={selectedCourse.description}
                />
              </>
            )}

            {(overviewLoading || exploreLoading) && (
              <p style={{ color: "#eab308", fontWeight: 600 }}>
                Loading structured study guide and resources...
              </p>
            )}

            {courseOverview && !overviewLoading && (
              <div style={{ marginTop: "14px", lineHeight: 1.65 }}>
                <ReactMarkdown>{courseOverview}</ReactMarkdown>
              </div>
            )}

            {exploreDetail && !exploreLoading && (
              <div style={{ marginTop: "14px", lineHeight: 1.65 }}>
                <ReactMarkdown>{exploreDetail}</ReactMarkdown>
              </div>
            )}

            <div style={{ marginTop: "22px" }}>
              <h3
                style={{ margin: "0 0 10px", fontSize: "16px", color: "#eab308" }}
              >
                Related YouTube Tutorials
              </h3>

              {ytLoading ? (
                <p style={{ fontSize: "13px", opacity: 0.8 }}>
                  Finding relevant videos...
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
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
                        display: "block",
                        padding: "10px",
                        borderRadius: "10px",
                        border: "1px solid #eab308",
                        background: "rgba(9, 9, 11, 0.82)",
                        color: "#ffffff",
                        textDecoration: "none",
                      }}
                    >
                      {vid.thumbnail && (
                        <img
                          src={vid.thumbnail}
                          alt={vid.title}
                          style={{
                            width: "100%",
                            height: "110px",
                            objectFit: "cover",
                            borderRadius: "6px",
                            marginBottom: "8px",
                          }}
                        />
                      )}
                      <div style={{ fontWeight: 700, fontSize: "13.5px" }}>
                        {vid.title}
                      </div>
                      <div
                        style={{
                          fontSize: "11.5px",
                          color: "#eab308",
                          marginTop: "4px",
                        }}
                      >
                        {vid.channelTitle} ↗
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
