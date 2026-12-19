import React, { useState, useEffect, useRef, useMemo } from "react";
import ReactMarkdown from "react-markdown";

const API_BASE_URL = "https://ai-personalized-learning-system-1.onrender.com";
const GOOGLE_CLIENT_ID = import.meta.env?.VITE_GOOGLE_CLIENT_ID || "";
const FACEBOOK_APP_ID = import.meta.env?.VITE_FACEBOOK_APP_ID || "";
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

function cleanMarkdownText(text = "") {
  return String(text || "")
    .replace(/^\s*([#>*+-]+|\d+[.)])\s*/gm, "")
    .replace(/[*_`~]/g, "")
    .trim();
}

function splitIntoSpeakableLines(text = "") {
  return String(text || "")
    .split(/\r?\n+/)
    .map((line) => cleanMarkdownText(line))
    .filter(Boolean);
}

function splitIntoParagraphs(text = "") {
  const raw = String(text || "").trim();
  if (!raw) return [];

  const blocks = raw
    .split(/\r?\n\s*\r?\n+/)
    .map((b) => cleanMarkdownText(b.replace(/\r?\n+/g, " ")))
    .filter(Boolean);

  if (blocks.length > 1) return blocks;

  const lines = splitIntoSpeakableLines(raw);
  if (lines.length <= 2) return lines;

  // Group single-newline lines into clean ~2-line paragraphs when blank lines are absent
  const grouped = [];
  for (let i = 0; i < lines.length; i += 2) {
    grouped.push(lines.slice(i, i + 2).join(" "));
  }
  return grouped;
}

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
        margin: "18px 0",
        padding: "16px",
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

function isDirectoryStandaloneTab() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("directory") === "1";
  } catch {
    return false;
  }
}

function getCoachTabQueryParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("coach") === "1") {
      return {
        isCoachPage: true,
        age: params.get("age") || "",
        education: params.get("education") || "",
        stream: params.get("stream") || "",
        goal: params.get("goal") || "",
        name: params.get("name") || "Learner",
      };
    }
  } catch {
    // Ignore URL parse errors
  }
  return {
    isCoachPage: false,
    age: "",
    education: "",
    stream: "",
    goal: "",
    name: "Learner",
  };
}

function openTrainInNewBrowserTab() {
  const url = new URL(window.location.href);
  url.searchParams.delete("begin");
  url.searchParams.delete("directory");
  url.searchParams.delete("coach");
  url.searchParams.delete("subject");
  url.searchParams.delete("category");
  url.searchParams.delete("level");
  url.searchParams.set("train", "1");

  const opened = window.open(url.toString(), "_blank", "noopener,noreferrer");
  if (!opened) {
    window.history.replaceState({}, "", url.toString());
  }
}

function openDirectoryInNewBrowserTab() {
  const url = new URL(window.location.href);
  url.searchParams.delete("begin");
  url.searchParams.delete("train");
  url.searchParams.delete("coach");
  url.searchParams.delete("subject");
  url.searchParams.delete("category");
  url.searchParams.delete("level");
  url.searchParams.set("directory", "1");

  const opened = window.open(url.toString(), "_blank", "noopener,noreferrer");
  if (!opened) {
    window.history.replaceState({}, "", url.toString());
  }
}

function openCoachInNewBrowserTab({ age, education, stream, goal, name }) {
  const url = new URL(window.location.href);
  url.searchParams.delete("begin");
  url.searchParams.delete("train");
  url.searchParams.delete("directory");
  url.searchParams.delete("subject");
  url.searchParams.delete("category");
  url.searchParams.delete("level");
  url.searchParams.set("coach", "1");
  if (age) url.searchParams.set("age", String(age));
  if (education) url.searchParams.set("education", String(education));
  if (stream) url.searchParams.set("stream", String(stream));
  if (goal) url.searchParams.set("goal", String(goal));
  if (name) url.searchParams.set("name", String(name));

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
  url.searchParams.delete("train");
  url.searchParams.delete("directory");
  url.searchParams.delete("coach");
  url.searchParams.set("begin", "1");
  url.searchParams.set("subject", title);
  url.searchParams.set("category", cat || "General");
  url.searchParams.set("level", lvl || "All Levels");

  window.open(url.toString(), "_blank", "noopener,noreferrer");
}

function buildTrainingSteps(goal, education, stream) {
  const topic = (goal || "your selected subject").trim();
  const track = stream ? `${stream} track` : `${education || "core"} track`;
  return [
    {
      id: 1,
      title: `Step 1: Foundation & Mental Model (${topic})`,
      objective: `Understand core vocabulary, prerequisites, and how ${topic} fits into ${track}.`,
      task: `Write a 5-bullet summary of what problems ${topic} solves and list 2 tools you will use.`,
    },
    {
      id: 2,
      title: "Step 2: Core Mechanics & Guided Practice",
      objective: `Work through essential patterns, syntax/workflows, and common mistakes in ${topic}.`,
      task: "Complete 2 small exercises without copy-pasting; note any error messages.",
    },
    {
      id: 3,
      title: "Step 3: Mini Build & Real-World Application",
      objective: `Apply ${topic} to a practical scenario tailored to your background.`,
      task: "Build one compact project or case study and explain its architecture in 3 sentences.",
    },
    {
      id: 4,
      title: "Step 4: Self-Audit & Next Milestone",
      objective: "Verify retention, identify weak spots, and lock in your next weekly target.",
      task: "Answer 3 'why/how' questions from memory and schedule your next 30-min session.",
    },
  ];
}

function getCourseVisualTheme(category = "", courseName = "") {
  const text = `${category} ${courseName}`.toLowerCase();

  if (
    text.includes("finance") ||
    text.includes("business") ||
    text.includes("econ") ||
    text.includes("sales")
  ) {
    return { badge: "FINANCE & STRATEGY", glyph: "₹ / %" };
  }
  if (
    text.includes("engineering") ||
    text.includes("circuit") ||
    text.includes("fluid") ||
    text.includes("cad") ||
    text.includes("thermo") ||
    text.includes("control")
  ) {
    return { badge: "CORE ENGINEERING", glyph: "⚙" };
  }
  if (
    text.includes("design") ||
    text.includes("video") ||
    text.includes("color") ||
    text.includes("photo") ||
    text.includes("3d") ||
    text.includes("brand")
  ) {
    return { badge: "DESIGN & MEDIA", glyph: "✦" };
  }
  if (
    text.includes("health") ||
    text.includes("bio") ||
    text.includes("anatomy") ||
    text.includes("nutrition") ||
    text.includes("pharma") ||
    text.includes("mental")
  ) {
    return { badge: "HEALTH & SCIENCES", glyph: "✚" };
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
    return { badge: "HUMANITIES & LAW", glyph: "§" };
  }
  return { badge: "TECH & AI", glyph: "</>" };
}

function CourseArtwork({ courseName, category, level }) {
  const theme = getCourseVisualTheme(category, courseName);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "156px",
        borderRadius: "10px",
        border: "1.5px solid #eab308",
        background: "rgba(9, 9, 11, 0.88)",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "16px 18px",
        boxSizing: "border-box",
      }}
    >
      <div style={{ position: "relative", zIndex: 1, maxWidth: "68%" }}>
        <div
          style={{
            display: "inline-block",
            fontSize: "10.5px",
            fontWeight: 700,
            letterSpacing: "0.06em",
            padding: "4px 9px",
            borderRadius: "999px",
            border: "1px solid #eab308",
            color: "#eab308",
            marginBottom: "10px",
          }}
        >
          {theme.badge}
        </div>
        <div style={{ fontSize: "16.5px", fontWeight: 800, color: "#ffffff" }}>
          {courseName}
        </div>
        <div style={{ marginTop: "6px", fontSize: "12px", opacity: 0.8 }}>
          {category || "General"} • {level || "All Levels"}
        </div>
      </div>

      <div
        aria-hidden="true"
        style={{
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
        padding: compact ? "5px 10px" : "6px 12px",
        fontSize: compact ? "11.5px" : "12px",
        fontWeight: 700,
        borderRadius: "8px",
        border: "1.5px solid #eab308",
        background: "rgba(9, 9, 11, 0.9)",
        color: "#eab308",
        cursor: "pointer",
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
        padding: compact ? "5px 10px" : "7px 14px",
        fontSize: compact ? "11.5px" : "13px",
        fontWeight: 800,
        borderRadius: "8px",
        border: "1.5px solid #eab308",
        background: "#eab308",
        color: "#09090b",
        cursor: "pointer",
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
          margin: "0 auto 10px",
          display: "block",
        }}
      />
    );
  }
  return null;
}

function MicIcon({ active }) {
  const strokeColor = active ? "#09090b" : "#eab308";
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ display: "block" }}
    >
      <rect
        x="8"
        y="2.5"
        width="8"
        height="11.5"
        rx="4"
        fill={active ? "#09090b" : "rgba(234, 179, 8, 0.16)"}
        stroke={strokeColor}
        strokeWidth="2"
      />
      <path
        d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22M8.5 22h7"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
      aria-hidden="true"
      style={{ display: "block" }}
    >
      <path
        d="M4.5 7.5h3.2l1.6-2.5h5.4l1.6 2.5h3.2A2.5 2.5 0 0 1 22 10v8.5A2.5 2.5 0 0 1 19.5 21h-15A2.5 2.5 0 0 1 2 18.5V10a2.5 2.5 0 0 1 2.5-2.5Z"
        fill="rgba(234, 179, 8, 0.14)"
        stroke="#eab308"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle
        cx="12"
        cy="14.2"
        r="3.4"
        fill="#09090b"
        stroke="#eab308"
        strokeWidth="2"
      />
      <circle cx="18.2" cy="10.8" r="1.1" fill="#eab308" />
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
  const coachParams = useMemo(() => getCoachTabQueryParams(), []);
  const isTrainPage = useMemo(() => isTrainStandaloneTab(), []);
  const isDirectoryPage = useMemo(() => isDirectoryStandaloneTab(), []);

  const [activeTab, setActiveTab] = useState(
    coachParams.isCoachPage
      ? "coach"
      : isDirectoryPage
      ? "directory"
      : isTrainPage
      ? "train"
      : "home"
  );

  // Let's Train tab state
  const [trainAge, setTrainAge] = useState(coachParams.age || "");
  const [trainEducation, setTrainEducation] = useState(
    coachParams.education || ""
  );
  const [trainStream, setTrainStream] = useState(coachParams.stream || "");
  const [trainGoal, setTrainGoal] = useState(coachParams.goal || "");
  const [trainError, setTrainError] = useState("");
  const [trainSubmitted, setTrainSubmitted] = useState(false);
  const [trainRecommendation, setTrainRecommendation] = useState("");
  const [trainRecLoading, setTrainRecLoading] = useState(false);

  // Interactive Let's Train modal/drawer state inside Recommended For You
  const [showTrainModal, setShowTrainModal] = useState(false);
  const [trainModalTab, setTrainModalTab] = useState("profile"); // "profile" | "interests"
  const [draftAge, setDraftAge] = useState("");
  const [draftEducation, setDraftEducation] = useState("");
  const [draftStream, setDraftStream] = useState("");
  const [draftGoal, setDraftGoal] = useState("");
  const [interestsSavedNotice, setInterestsSavedNotice] = useState("");

  // Step-by-step CorSathi AI Assistant tab state
  const [coachStepIndex, setCoachStepIndex] = useState(0);
  const [completedSteps, setCompletedSteps] = useState([]);
  const [coachQuestion, setCoachQuestion] = useState("");
  const [coachReply, setCoachReply] = useState("");
  const [coachMessages, setCoachMessages] = useState([]);
  const [coachLoading, setCoachLoading] = useState(false);

  // Text-to-Speech (line-by-line) state
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingMsgIndex, setSpeakingMsgIndex] = useState(null);
  const [speakingLineIndex, setSpeakingLineIndex] = useState(-1);
  const speechSessionRef = useRef(0);

  // Photo search state
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoBase64, setPhotoBase64] = useState("");
  const [photoMimeType, setPhotoMimeType] = useState("");

  const [userGoal, setUserGoal] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [courses, setCourses] = useState([]);
  const [directorySearch, setDirectorySearch] = useState("");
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
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);
  const coachPhotoInputRef = useRef(null);
  const coachScrollRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login"); // "login" | "signup"
  const [authName, setAuthName] = useState("");
  const [authContact, setAuthContact] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem("corsathi_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  function stopSpeaking() {
    speechSessionRef.current += 1;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Ignore TTS errors
    }
    setSpeakingMsgIndex(null);
    setSpeakingLineIndex(-1);
  }

  function speakTextLineByLine(text, msgIndex = "reply") {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const lines = splitIntoSpeakableLines(text);
    if (lines.length === 0) return;

    stopSpeaking();
    const sessionId = speechSessionRef.current;
    setSpeakingMsgIndex(msgIndex);

    const speakNext = (idx) => {
      if (sessionId !== speechSessionRef.current) return;
      if (idx >= lines.length) {
        setSpeakingMsgIndex(null);
        setSpeakingLineIndex(-1);
        return;
      }
      setSpeakingLineIndex(idx);
      const utter = new SpeechSynthesisUtterance(lines[idx]);
      utter.rate = 1.0;
      utter.pitch = 1.0;
      utter.onend = () => speakNext(idx + 1);
      utter.onerror = () => speakNext(idx + 1);
      window.speechSynthesis.speak(utter);
    };

    speakNext(0);
  }

  function handlePhotoFileChange(e) {
    const file = e.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setPhotoPreview(dataUrl);
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        setPhotoMimeType(match[1]);
        setPhotoBase64(match[2]);
      }
    };
    reader.readAsDataURL(file);
  }

  function clearPhotoAttachment() {
    setPhotoPreview("");
    setPhotoBase64("");
    setPhotoMimeType("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (coachPhotoInputRef.current) coachPhotoInputRef.current.value = "";
  }

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!FACEBOOK_APP_ID || typeof window === "undefined") return;
    if (window.FB) {
      window.FB.init({
        appId: FACEBOOK_APP_ID,
        cookie: true,
        xfbml: false,
        version: "v20.0",
      });
      return;
    }
    const prevAsyncInit = window.fbAsyncInit;
    window.fbAsyncInit = function () {
      window.FB.init({
        appId: FACEBOOK_APP_ID,
        cookie: true,
        xfbml: false,
        version: "v20.0",
      });
      if (typeof prevAsyncInit === "function") prevAsyncInit();
    };
    if (!document.getElementById("facebook-jssdk")) {
      const script = document.createElement("script");
      script.id = "facebook-jssdk";
      script.src = "https://connect.facebook.net/en_US/sdk.js";
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }
  }, []);

  useEffect(() => {
    if (coachParams.isCoachPage) {
      setActiveTab("coach");
    } else if (isDirectoryPage) {
      setActiveTab("directory");
    } else if (isTrainPage) {
      setActiveTab("train");
    }
  }, [coachParams.isCoachPage, isDirectoryPage, isTrainPage]);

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
        // Ignore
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
    if (!beginParams.isBeginPage) return;
    setActiveTab("explore");
    setSelectedCourse({
      course_name: beginParams.subject,
      category: beginParams.category,
      difficulty_level: beginParams.level,
    });
    fetchSubjectGuide(
      beginParams.subject,
      beginParams.category,
      beginParams.level
    );
    fetchYouTubeVideos(beginParams.subject, beginParams.category);
  }, [beginParams]);

  const trainingSteps = useMemo(
    () =>
      buildTrainingSteps(
        trainGoal || userGoal,
        trainEducation,
        trainStream
      ),
    [trainGoal, userGoal, trainEducation, trainStream]
  );

  // Persist saved Q&A history per goal & step in localStorage
  const coachStorageKey = useMemo(() => {
    const scope = `${trainGoal || userGoal || "general"}::${coachStepIndex}`;
    return `corsathi_coach_history_${encodeURIComponent(scope)}`;
  }, [trainGoal, userGoal, coachStepIndex]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(coachStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCoachMessages(parsed);
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }
    setCoachMessages([]);
  }, [coachStorageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(coachStorageKey, JSON.stringify(coachMessages));
    } catch {
      // Ignore storage errors
    }
  }, [coachStorageKey, coachMessages]);

  useEffect(() => {
    if (!coachScrollRef.current) return;
    coachScrollRef.current.scrollTop = coachScrollRef.current.scrollHeight;
  }, [coachMessages, coachLoading]);

  useEffect(() => {
    if (activeTab !== "coach") return;
    const currentStep = trainingSteps[coachStepIndex] || trainingSteps[0];
    if (!currentStep) return;

    let cancelled = false;
    async function loadStepGuidance() {
      setCoachLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/recommend`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(18000),
          body: JSON.stringify({
            userGoal: `Act as CorSathi AI Assistant. Train a learner (Age: ${
              trainAge || "N/A"
            }, Education: ${trainEducation || "N/A"}, Stream: ${
              trainStream || "N/A"
            }, Goal: ${
              trainGoal || userGoal || "General learning"
            }) step-by-step on "${currentStep.title}". Give a concise lesson, 1 practice prompt, and a quick check question.`,
          }),
        });
        const data = await res.json();
        if (!cancelled) {
          if (!res.ok) {
            setCoachReply(
              `Unable to load step guidance (HTTP ${res.status}: ${
                data?.error || "Server error"
              }).`
            );
            return;
          }
          setCoachReply(
            String(
              data?.recommendation ||
                `**${currentStep.title}**\n\n${currentStep.objective}\n\n**Action:** ${currentStep.task}`
            )
          );
        }
      } catch (err) {
        if (!cancelled) {
          const reason =
            err?.name === "TimeoutError" || err?.name === "AbortError"
              ? "request timed out"
              : err?.message || "network error";
          setCoachReply(
            `**${currentStep.title}**\n\n${currentStep.objective}\n\n**Action:** ${currentStep.task}\n\n*(Live guidance notice: ${reason})*`
          );
        }
      } finally {
        if (!cancelled) setCoachLoading(false);
      }
    }
    loadStepGuidance();
    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    coachStepIndex,
    trainingSteps,
    trainAge,
    trainEducation,
    trainStream,
    trainGoal,
    userGoal,
  ]);

  const sortedDirectoryCourses = useMemo(() => {
    const list = Array.isArray(courses) ? courses.filter(Boolean) : [];
    const q = directorySearch.trim().toLowerCase();

    const filtered = q
      ? list.filter((course, idx) => {
          const title = getCourseTitle(course, idx).toLowerCase();
          return (
            title.includes(q) ||
            String(course?.category || "").toLowerCase().includes(q) ||
            String(course?.difficulty_level || "").toLowerCase().includes(q)
          );
        })
      : list;

    return [...filtered].sort((a, b) =>
      getCourseTitle(a).localeCompare(getCourseTitle(b), undefined, {
        sensitivity: "base",
      })
    );
  }, [courses, directorySearch]);

  const hasTrainOptionalInput = Boolean(trainStream.trim() || trainGoal.trim());

  const matchedTrainCourses = useMemo(() => {
    const list = Array.isArray(courses) ? courses.filter(Boolean) : [];
    const tokens = `${trainStream} ${trainGoal} ${trainEducation}`
      .toLowerCase()
      .split(/[\s,/&-]+/)
      .filter((t) => t.length > 2);

    if (list.length === 0) return [];
    if (tokens.length === 0)
      return list.slice(0, 6).map((course, idx) => ({ course, idx }));

    const scored = list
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
        if (trainStream.trim()) promptParts.push(`Stream: ${trainStream.trim()}`);
        if (trainGoal.trim()) promptParts.push(`Wants to learn: ${trainGoal.trim()}`);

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
          setTrainRecommendation(String(data.recommendation));
        }
      } catch (err) {
        if (err?.name !== "AbortError") {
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

  function openTrainModal(initialTab = "profile") {
    setDraftAge(trainAge);
    setDraftEducation(trainEducation);
    setDraftStream(trainStream);
    setDraftGoal(trainGoal);
    setTrainModalTab(initialTab);
    setInterestsSavedNotice("");
    setShowTrainModal(true);
  }

  function applyTrainModalChanges(refreshPath = false) {
    setTrainAge(draftAge);
    setTrainEducation(draftEducation);
    setTrainStream(draftStream);
    setTrainGoal(draftGoal);
    setTrainError("");
    setTrainSubmitted(true);
    setInterestsSavedNotice("Saved learner info & interests.");

    if (refreshPath) {
      const combinedGoal =
        draftGoal.trim() ||
        `Learner age ${draftAge || "N/A"}, ${draftEducation || "N/A"}${
          draftStream.trim() ? `, stream ${draftStream.trim()}` : ""
        }`;
      setUserGoal(combinedGoal);
      setShowTrainModal(false);
      handleRecommend(
        null,
        `Recommend tailored courses, subjects, and a concise study path for a learner with Age: ${
          draftAge || "N/A"
        }, Highest Education: ${draftEducation || "N/A"}, Stream: ${
          draftStream || "N/A"
        }, Wants to learn: ${draftGoal || "General skills"}.`
      );
    }
  }

  function handleBeginAiAssistantFromModal() {
    const finalAge = draftAge || trainAge;
    const finalEducation = draftEducation || trainEducation;
    const finalStream = draftStream || trainStream;
    const finalGoal = draftGoal || trainGoal || userGoal;

    setTrainAge(finalAge);
    setTrainEducation(finalEducation);
    setTrainStream(finalStream);
    setTrainGoal(finalGoal);
    setShowTrainModal(false);
    setCoachStepIndex(0);

    try {
      openCoachInNewBrowserTab({
        age: finalAge,
        education: finalEducation,
        stream: finalStream,
        goal: finalGoal,
        name: currentUser?.name || "Learner",
      });
    } catch {
      setActiveTab("coach");
    }
  }

  async function sendCoachPrompt(questionText, attachment = null) {
    const q = String(questionText || "").trim();
    const imgBase64 = attachment?.base64 ?? photoBase64;
    const imgMime = attachment?.mimeType ?? photoMimeType;
    const imgPreview = attachment?.preview ?? photoPreview;

    if (!q && !imgBase64) return;

    const currentStep = trainingSteps[coachStepIndex] || trainingSteps[0];
    const displayUserText = q || "Explain this photo line by line.";
    const nextHistory = [
      ...coachMessages,
      { role: "user", text: displayUserText, image: imgPreview || "" },
    ];
    setCoachMessages(nextHistory);
    setCoachQuestion("");
    if (imgBase64) clearPhotoAttachment();
    setCoachLoading(true);

    const recentContext = nextHistory
      .slice(-4)
      .map((m) => `${m.role === "user" ? "Learner" : "CorSa"}: ${m.text}`)
      .join("\n");

    try {
      const res = await fetch(`${API_BASE_URL}/api/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          mode: "qa",
          imageBase64: imgBase64 || undefined,
          imageMimeType: imgMime || undefined,
          userGoal: [
            "You are CorSa, the AI tutor inside CorSathi.",
            "Answer ANY question directly, accurately, and clearly—do NOT just dump a course list unless explicitly asked.",
            "Break explanations into clear, short, easy-to-read lines so they can be read and spoken line by line.",
            `Learner Profile: Age ${trainAge || "N/A"}, Education ${
              trainEducation || "N/A"
            }, Stream ${trainStream || "N/A"}, Goal ${
              trainGoal || userGoal || "General learning"
            }.`,
            `Active Step: ${currentStep?.title || "General"}.`,
            recentContext ? `Recent Chat:\n${recentContext}` : "",
            `Question: ${displayUserText}`,
          ]
            .filter(Boolean)
            .join("\n"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errText = `Unable to reach CorSa right now (HTTP ${res.status}: ${
          data?.error || "Server error"
        }). Please try again.`;
        setCoachReply(errText);
        setCoachMessages((prev) => [...prev, { role: "assistant", text: errText }]);
        return;
      }
      const answer = String(
        data?.recommendation ||
          data?.reply ||
          data?.answer ||
          "Could not generate a response right now."
      );
      const nextIndex = nextHistory.length;
      setCoachReply(answer);
      setCoachMessages((prev) => [...prev, { role: "assistant", text: answer }]);
      if (autoSpeak) {
        speakTextLineByLine(answer, nextIndex);
      }
    } catch (err) {
      const reason =
        err?.name === "TimeoutError" || err?.name === "AbortError"
          ? "timeout"
          : err?.message || "network/CORS error";
      const fallback = `Unable to reach CorSa right now (${reason}). Please try again.`;
      setCoachReply(fallback);
      setCoachMessages((prev) => [...prev, { role: "assistant", text: fallback }]);
    } finally {
      setCoachLoading(false);
    }
  }

  async function handleAskCoach(e) {
    if (e && e.preventDefault) e.preventDefault();
    await sendCoachPrompt(coachQuestion);
  }

  function handleExplainParagraph(paragraphText) {
    sendCoachPrompt(`Explain this paragraph clearly and simply: "${paragraphText}"`);
  }

  function handleClearCoachHistory() {
    stopSpeaking();
    setCoachMessages([]);
    try {
      localStorage.removeItem(coachStorageKey);
    } catch {
      // Ignore storage errors
    }
  }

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
        setYtVideos(
          data.items.map((item) => ({
            id: item.id?.videoId || item.etag,
            title: item.snippet?.title || `${courseName} Video`,
            channelTitle: item.snippet?.channelTitle || "YouTube",
            url: item.id?.videoId
              ? `https://www.youtube.com/watch?v=${item.id.videoId}`
              : fallbackList[0].url,
            thumbnail: item.snippet?.thumbnails?.medium?.url || null,
          }))
        );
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
          userGoal: `Give a clear, structured learning overview, core topics, and step-by-step study path for "${courseName}" (${category || "General"}, ${level || "All Levels"}).`,
        }),
      });
      const data = await res.json();
      setCourseOverview(
        String(
          data?.recommendation ||
            `Start with the fundamentals of **${courseName}** and build a small project.`
        )
      );
    } catch {
      setCourseOverview(`Start with the core concepts of **${courseName}**.`);
    } finally {
      setOverviewLoading(false);
    }
  }

  async function handleSelectCourse(course, idx = 0) {
    const title = getCourseTitle(course, idx);
    const category = course?.category || "General";
    const level = course?.difficulty_level || "All Levels";
    setSelectedCourse({
      ...course,
      course_name: title,
      category,
      difficulty_level: level,
    });
    setActiveTab("explore");
    setExploreDetail("");
    await Promise.all([
      fetchSubjectGuide(title, category, level),
      fetchYouTubeVideos(title, category),
    ]);
  }

  async function handleRecommend(e, overrideGoal = null) {
    if (e && e.preventDefault) e.preventDefault();
    setError("");
    setCopied(false);
    const trimmedGoal = (
      typeof overrideGoal === "string" ? overrideGoal : userGoal
    ).trim();

    if (!trimmedGoal && !photoBase64) {
      setError("Please enter your learning goal or upload a photo first.");
      return;
    }
    setLoading(true);
    setRecommendation("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: photoBase64 ? "qa" : "recommend",
          imageBase64: photoBase64 || undefined,
          imageMimeType: photoMimeType || undefined,
          userGoal:
            trimmedGoal || "Explain this photo and suggest relevant learning topics.",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      const text = String(data.recommendation || "No recommendation returned.");
      setRecommendation(text);
      if (photoBase64) {
        clearPhotoAttachment();
      }
      if (autoSpeak) {
        speakTextLineByLine(text, "home-rec");
      }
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
      setError("Voice-to-text is not supported in this browser.");
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setUserGoal(transcript.slice(0, MAX_GOAL_CHARS));
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
  }

  function completeAuthSession(userObj) {
    const normalizedUser = {
      userId: userObj?.userId || generateUniqueUserId(userObj?.name || "USR"),
      name: userObj?.name || "Learner",
      contact: userObj?.contact || "",
      provider: userObj?.provider || "otp",
    };
    setCurrentUser(normalizedUser);
    try {
      localStorage.setItem("corsathi_user", JSON.stringify(normalizedUser));
    } catch {
      // Ignore storage errors
    }
    setAuthName("");
    setAuthContact("");
    setOtpSent(false);
    setOtpInput("");
    setAuthError("");
    setMenuOpen(false);
  }

  async function handleGoogleSignIn() {
    setAuthError("");
    if (!GOOGLE_CLIENT_ID || !window.google?.accounts?.oauth2) {
      setAuthError("Google sign-in is not configured yet.");
      return;
    }
    setAuthLoading(true);
    try {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: "openid email profile",
        callback: async (tokenResp) => {
          if (!tokenResp?.access_token) {
            setAuthLoading(false);
            setAuthError("Google sign-in cancelled.");
            return;
          }
          try {
            const res = await fetch(`${API_BASE_URL}/api/auth/oauth`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                provider: "google",
                token: tokenResp.access_token,
              }),
            });
            const data = await res.json();
            if (!res.ok || !data?.user) {
              setAuthError(data?.error || "Google login failed.");
              return;
            }
            completeAuthSession({ ...data.user, provider: "google" });
          } catch {
            setAuthError("Unable to verify Google login with server.");
          } finally {
            setAuthLoading(false);
          }
        },
      });
      client.requestAccessToken();
    } catch {
      setAuthLoading(false);
      setAuthError("Google sign-in failed.");
    }
  }

  function handleFacebookSignIn() {
    setAuthError("");
    if (!FACEBOOK_APP_ID || !window.FB) {
      setAuthError("Facebook sign-in is not configured yet.");
      return;
    }
    setAuthLoading(true);
    window.FB.login(
      async (resp) => {
        const token = resp?.authResponse?.accessToken;
        if (!token) {
          setAuthLoading(false);
          setAuthError("Facebook sign-in cancelled.");
          return;
        }
        try {
          const res = await fetch(`${API_BASE_URL}/api/auth/oauth`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ provider: "facebook", token }),
          });
          const data = await res.json();
          if (!res.ok || !data?.user) {
            setAuthError(data?.error || "Facebook login failed.");
            return;
          }
          completeAuthSession({ ...data.user, provider: "facebook" });
        } catch {
          setAuthError("Unable to verify Facebook login with server.");
        } finally {
          setAuthLoading(false);
        }
      },
      { scope: "public_profile,email" }
    );
  }

  function goToHomeCleanUrl() {
    stopSpeaking();
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("train");
    cleanUrl.searchParams.delete("directory");
    cleanUrl.searchParams.delete("coach");
    cleanUrl.searchParams.delete("begin");
    cleanUrl.searchParams.delete("subject");
    cleanUrl.searchParams.delete("category");
    cleanUrl.searchParams.delete("level");
    cleanUrl.searchParams.delete("age");
    cleanUrl.searchParams.delete("education");
    cleanUrl.searchParams.delete("stream");
    cleanUrl.searchParams.delete("goal");
    cleanUrl.searchParams.delete("name");
    window.history.replaceState({}, "", cleanUrl.toString());
    setActiveTab("home");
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
        backgroundColor: "#09090b",
        color: "#ffffff",
      }
    : { backgroundColor: "#09090b", color: "#ffffff" };

  const navBtnStyle = {
    padding: "6px 8px",
    fontSize: "11px",
    fontWeight: 700,
    borderRadius: "7px",
    border: "1.5px solid #eab308",
    background: "rgba(9, 9, 11, 0.85)",
    color: "#eab308",
    cursor: "pointer",
    whiteSpace: "nowrap",
    flexShrink: 0,
    lineHeight: 1.2,
  };

  const goldOutlineBtn = {
    padding: "9px 14px",
    fontSize: "13px",
    fontWeight: 700,
    borderRadius: "8px",
    border: "1.5px solid #eab308",
    background: "rgba(9, 9, 11, 0.85)",
    color: "#eab308",
    cursor: "pointer",
  };

  const goldSolidBtn = {
    padding: "11px 18px",
    fontSize: "13.5px",
    fontWeight: 800,
    borderRadius: "8px",
    border: "1.5px solid #eab308",
    background: "#eab308",
    color: "#09090b",
    cursor: "pointer",
  };

  const panelStyle = {
    marginTop: "32px",
    marginBottom: "28px",
    padding: "22px",
    borderRadius: "14px",
    border: "1.5px solid #eab308",
    background: "rgba(9, 9, 11, 0.78)",
  };

  const inputStyle = {
    width: "100%",
    padding: "12px 14px",
    fontSize: "14px",
    borderRadius: "8px",
    border: "1.5px solid #eab308",
    background: "rgba(9, 9, 11, 0.85)",
    color: "#ffffff",
    boxSizing: "border-box",
    outline: "none",
  };

  const activeCoachStep = trainingSteps[coachStepIndex] || trainingSteps[0];

  return (
    <div style={{ minHeight: "100vh", ...pageBackgroundStyle }}>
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
          width: "100%",
          maxWidth: "820px",
          margin: "0 auto",
          padding: "16px 14px 64px",
          boxSizing: "border-box",
        }}
      >
        {/* 1. Top Bar (Single Line — Mobile & Desktop Same) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "nowrap",
            overflowX: "auto",
            gap: "6px",
            marginBottom: "24px",
            paddingBottom: "2px",
          }}
        >
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            style={{
              ...navBtnStyle,
              width: "32px",
              height: "32px",
              padding: 0,
              fontSize: "14px",
            }}
          >
            ⋮
          </button>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "nowrap",
              gap: "6px",
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              onClick={goToHomeCleanUrl}
              style={{
                ...navBtnStyle,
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
                try {
                  openTrainInNewBrowserTab();
                } catch {
                  // Fallback to in-tab Let's Train view
                }
              }}
              style={{
                ...navBtnStyle,
                background:
                  activeTab === "train" ? "#eab308" : "rgba(9, 9, 11, 0.85)",
                color: activeTab === "train" ? "#09090b" : "#eab308",
              }}
            >
              Train ↗
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("directory");
                try {
                  openDirectoryInNewBrowserTab();
                } catch {
                  // Fallback to in-tab Subject Directory view
                }
              }}
              style={{
                ...navBtnStyle,
                background:
                  activeTab === "directory" ? "#eab308" : "rgba(9, 9, 11, 0.85)",
                color: activeTab === "directory" ? "#09090b" : "#eab308",
              }}
            >
              Directory ↗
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
                ...navBtnStyle,
                background:
                  activeTab === "explore" ? "#eab308" : "rgba(9, 9, 11, 0.85)",
                color: activeTab === "explore" ? "#09090b" : "#eab308",
              }}
            >
              Explore
            </button>
          </div>
        </div>

        {menuOpen && (
          <div style={{ ...panelStyle, marginTop: 0, marginBottom: "24px" }}>
            {currentUser ? (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, color: "#eab308" }}>
                    {currentUser.name}
                  </div>
                  <div style={{ fontSize: "12px", opacity: 0.8 }}>
                    ID: {currentUser.userId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentUser(null);
                    try {
                      localStorage.removeItem("corsathi_user");
                    } catch {
                      // Ignore storage errors
                    }
                    setAuthMode("login");
                    setOtpSent(false);
                    setOtpInput("");
                    setAuthError("");
                  }}
                  style={goldOutlineBtn}
                >
                  Log out
                </button>
              </div>
            ) : (
              <div>
                <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("login");
                      setOtpSent(false);
                      setOtpInput("");
                      setAuthError("");
                    }}
                    style={{
                      ...navBtnStyle,
                      padding: "7px 12px",
                      fontSize: "12px",
                      background:
                        authMode === "login"
                          ? "#eab308"
                          : "rgba(9, 9, 11, 0.85)",
                      color: authMode === "login" ? "#09090b" : "#eab308",
                    }}
                  >
                    Log In
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("signup");
                      setOtpSent(false);
                      setOtpInput("");
                      setAuthError("");
                    }}
                    style={{
                      ...navBtnStyle,
                      padding: "7px 12px",
                      fontSize: "12px",
                      background:
                        authMode === "signup"
                          ? "#eab308"
                          : "rgba(9, 9, 11, 0.85)",
                      color: authMode === "signup" ? "#09090b" : "#eab308",
                    }}
                  >
                    Sign Up
                  </button>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const contactTrim = authContact.trim();
                    const nameTrim = authName.trim();

                    if (!contactTrim) {
                      setAuthError("Please enter your email or mobile number.");
                      return;
                    }
                    if (authMode === "signup" && !nameTrim) {
                      setAuthError("Please enter your full name to sign up.");
                      return;
                    }

                    setAuthLoading(true);
                    setAuthError("");

                    try {
                      if (!otpSent) {
                        const res = await fetch(`${API_BASE_URL}/api/auth/send-otp`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            mode: authMode,
                            name: nameTrim,
                            contact: contactTrim,
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok) {
                          setAuthError(data?.error || "Could not send OTP.");
                          return;
                        }
                        setOtpSent(true);
                        setAuthError(
                          data?.message ||
                            "OTP sent. Please check your email or SMS."
                        );
                        return;
                      }

                      const otpTrim = otpInput.trim();
                      if (!otpTrim) {
                        setAuthError("Please enter the 6-digit OTP.");
                        return;
                      }

                      const res = await fetch(`${API_BASE_URL}/api/auth/verify-otp`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          name: nameTrim,
                          contact: contactTrim,
                          otp: otpTrim,
                        }),
                      });
                      const data = await res.json();
                      if (!res.ok || !data?.verified || !data?.user) {
                        setAuthError(data?.error || "Invalid or expired OTP.");
                        return;
                      }

                      completeAuthSession({
                        ...data.user,
                        name: nameTrim || data.user.name,
                        provider: "otp",
                      });
                    } catch {
                      setAuthError("Unable to reach authentication server.");
                    } finally {
                      setAuthLoading(false);
                    }
                  }}
                  style={{ display: "grid", gap: "10px" }}
                >
                  {authMode === "signup" && (
                    <input
                      type="text"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Full name"
                      style={inputStyle}
                    />
                  )}

                  <input
                    type="text"
                    value={authContact}
                    onChange={(e) => setAuthContact(e.target.value)}
                    placeholder="Email or mobile number"
                    style={inputStyle}
                  />

                  {otpSent && (
                    <input
                      type="text"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="Enter 6-digit OTP"
                      style={inputStyle}
                    />
                  )}

                  {authError && (
                    <div style={{ fontSize: "12px", color: "#eab308" }}>
                      {authError}
                    </div>
                  )}

                  <div
                    style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}
                  >
                    <button
                      type="submit"
                      disabled={authLoading}
                      style={goldSolidBtn}
                    >
                      {authLoading
                        ? "Please wait..."
                        : otpSent
                        ? "Verify OTP"
                        : authMode === "signup"
                        ? "Send OTP & Sign Up"
                        : "Send OTP"}
                    </button>

                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={handleGoogleSignIn}
                      style={goldOutlineBtn}
                    >
                      Continue with Google
                    </button>

                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={handleFacebookSignIn}
                      style={goldOutlineBtn}
                    >
                      Continue with Facebook
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {/* 2. CorSathi Header */}
        <div style={{ textAlign: "center", marginBottom: "32px" }}>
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
            }}
          >
            CorSathi
          </h1>
          <p style={{ margin: "8px 0 0", opacity: 0.9 }}>
            AI-powered course recommendations tailored to your learning goals.
          </p>
        </div>

        {activeTab === "coach" ? (
          <div style={panelStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginBottom: "16px",
                flexWrap: "wrap",
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: "22px", color: "#eab308" }}>
                  CorSathi AI Assistant
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: "13px", opacity: 0.85 }}>
                  Step-by-step guided training for{" "}
                  <strong>{trainGoal || userGoal || "your goal"}</strong>
                </p>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => {
                    if (speakingMsgIndex !== null) {
                      stopSpeaking();
                    } else {
                      setAutoSpeak((prev) => !prev);
                    }
                  }}
                  style={goldOutlineBtn}
                >
                  {speakingMsgIndex !== null
                    ? "Stop Voice"
                    : autoSpeak
                    ? "Auto-Speak: ON"
                    : "Auto-Speak: OFF"}
                </button>
                <button
                  type="button"
                  onClick={goToHomeCleanUrl}
                  style={goldOutlineBtn}
                >
                  ← Back to Home
                </button>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: "8px",
                flexWrap: "wrap",
                marginBottom: "18px",
              }}
            >
              {trainingSteps.map((step, idx) => {
                const isDone = completedSteps.includes(step.id);
                const isActive = idx === coachStepIndex;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setCoachStepIndex(idx)}
                    style={{
                      ...navBtnStyle,
                      padding: "7px 11px",
                      fontSize: "11.5px",
                      background: isActive
                        ? "#eab308"
                        : "rgba(9, 9, 11, 0.85)",
                      color: isActive ? "#09090b" : "#eab308",
                    }}
                  >
                    {isDone ? "✓ " : ""}Step {step.id}
                  </button>
                );
              })}
            </div>

            {activeCoachStep && (
              <div
                style={{
                  padding: "16px",
                  borderRadius: "12px",
                  border: "1px solid rgba(234, 179, 8, 0.55)",
                  background: "rgba(9, 9, 11, 0.9)",
                  marginBottom: "16px",
                }}
              >
                <div style={{ fontWeight: 800, color: "#eab308", fontSize: "16px" }}>
                  {activeCoachStep.title}
                </div>
                <div style={{ fontSize: "13px", opacity: 0.9, marginTop: "6px" }}>
                  {activeCoachStep.objective}
                </div>
                <div style={{ fontSize: "12.5px", color: "#eab308", marginTop: "8px" }}>
                  Practice Task: {activeCoachStep.task}
                </div>
              </div>
            )}

            <div
              style={{
                padding: "16px",
                borderRadius: "12px",
                border: "1px solid rgba(234, 179, 8, 0.35)",
                background: "rgba(9, 9, 11, 0.72)",
                marginBottom: "16px",
              }}
            >
              {coachLoading && coachMessages.length === 0 ? (
                <p style={{ margin: 0, color: "#eab308" }}>
                  CorSathi AI is preparing your step...
                </p>
              ) : (
                <ReactMarkdown>{String(coachReply || "")}</ReactMarkdown>
              )}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "8px",
                marginBottom: "8px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#eab308",
                }}
              >
                Saved Q&amp;A Box ({Math.floor(coachMessages.length / 2)} saved)
              </span>
              {coachMessages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearCoachHistory}
                  style={{
                    ...navBtnStyle,
                    padding: "4px 9px",
                    fontSize: "11px",
                  }}
                >
                  Clear History
                </button>
              )}
            </div>

            <div
              ref={coachScrollRef}
              style={{
                maxHeight: "380px",
                overflowY: "auto",
                padding: "14px",
                borderRadius: "12px",
                border: "1.5px solid #eab308",
                background: "rgba(9, 9, 11, 0.85)",
                display: "grid",
                gap: "12px",
                marginBottom: "16px",
                scrollBehavior: "smooth",
              }}
            >
              {coachMessages.length === 0 && !coachLoading && (
                <div style={{ fontSize: "13px", opacity: 0.78, color: "#eab308" }}>
                  Ask a question or upload a photo below — CorSa will explain it
                  paragraph by paragraph and speak it line by line.
                </div>
              )}

              {coachMessages.map((msg, i) => {
                const paragraphs =
                  msg.role === "assistant" ? splitIntoParagraphs(msg.text) : [];
                const isSpeakingThisMsg = speakingMsgIndex === i;

                return (
                  <div
                    key={`${msg.role}-${i}`}
                    style={{
                      padding: "12px 14px",
                      borderRadius: "10px",
                      border:
                        msg.role === "user"
                          ? "1px solid rgba(234, 179, 8, 0.35)"
                          : "1.5px solid #eab308",
                      background:
                        msg.role === "user"
                          ? "rgba(38, 38, 42, 0.78)"
                          : "rgba(9, 9, 11, 0.96)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "8px",
                        marginBottom: "6px",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 800,
                          color: "#eab308",
                        }}
                      >
                        {msg.role === "user" ? "You" : "CorSa"}
                      </span>
                      {msg.role === "assistant" && (
                        <button
                          type="button"
                          onClick={() =>
                            isSpeakingThisMsg
                              ? stopSpeaking()
                              : speakTextLineByLine(msg.text, i)
                          }
                          style={{
                            ...navBtnStyle,
                            padding: "3px 8px",
                            fontSize: "10.5px",
                          }}
                        >
                          {isSpeakingThisMsg ? "Stop Speaking" : "Speak Line-by-Line"}
                        </button>
                      )}
                    </div>

                    {msg.image && (
                      <img
                        src={msg.image}
                        alt="Uploaded for photo search"
                        style={{
                          maxWidth: "220px",
                          borderRadius: "8px",
                          border: "1px solid #eab308",
                          marginBottom: "8px",
                          display: "block",
                        }}
                      />
                    )}

                    {msg.role === "assistant" ? (
                      <div style={{ display: "grid", gap: "10px" }}>
                        {paragraphs.map((para, pIdx) => {
                          const isSpeakingPara =
                            isSpeakingThisMsg && speakingLineIndex >= 0;
                          return (
                            <div
                              key={`${i}-${pIdx}`}
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: "10px",
                                padding: "8px 10px",
                                borderRadius: "8px",
                                background: isSpeakingPara
                                  ? "rgba(234, 179, 8, 0.08)"
                                  : "rgba(24, 24, 27, 0.55)",
                                borderLeft: "2.5px solid rgba(234, 179, 8, 0.7)",
                              }}
                            >
                              <p
                                style={{
                                  margin: 0,
                                  fontSize: "13.5px",
                                  lineHeight: 1.55,
                                  flex: 1,
                                }}
                              >
                                {para}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleExplainParagraph(para)}
                                style={{
                                  ...navBtnStyle,
                                  padding: "3px 8px",
                                  fontSize: "10.5px",
                                }}
                              >
                                Explain
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <ReactMarkdown>{String(msg.text || "")}</ReactMarkdown>
                    )}
                  </div>
                );
              })}

              {coachLoading && (
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: "10px",
                    border: "1px dashed rgba(234, 179, 8, 0.55)",
                    color: "#eab308",
                    fontSize: "12.5px",
                  }}
                >
                  CorSa is thinking...
                </div>
              )}
            </div>

            {photoPreview && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  marginBottom: "10px",
                  padding: "8px 12px",
                  borderRadius: "10px",
                  border: "1px solid #eab308",
                  background: "rgba(9, 9, 11, 0.9)",
                }}
              >
                <img
                  src={photoPreview}
                  alt="Preview"
                  style={{
                    width: "48px",
                    height: "48px",
                    objectFit: "cover",
                    borderRadius: "6px",
                  }}
                />
                <span style={{ fontSize: "12px", color: "#eab308", flex: 1 }}>
                  Photo attached for search &amp; line-by-line explanation
                </span>
                <button
                  type="button"
                  onClick={clearPhotoAttachment}
                  style={goldOutlineBtn}
                >
                  Remove
                </button>
              </div>
            )}

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
              <button
                type="button"
                onClick={() => {
                  if (activeCoachStep && !completedSteps.includes(activeCoachStep.id)) {
                    setCompletedSteps((prev) => [...prev, activeCoachStep.id]);
                  }
                  if (coachStepIndex < trainingSteps.length - 1) {
                    setCoachStepIndex((prev) => prev + 1);
                  }
                }}
                style={goldSolidBtn}
              >
                {coachStepIndex < trainingSteps.length - 1
                  ? "Complete & Next Step →"
                  : "Finish Training ✓"}
              </button>
              {coachStepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setCoachStepIndex((prev) => prev - 1)}
                  style={goldOutlineBtn}
                >
                  ← Previous Step
                </button>
              )}
            </div>

            <form onSubmit={handleAskCoach} style={{ display: "flex", gap: "8px" }}>
              <input
                type="text"
                value={coachQuestion}
                onChange={(e) => setCoachQuestion(e.target.value)}
                placeholder="Ask CorSa anything or upload a photo..."
                style={{ ...inputStyle, flex: 1 }}
              />
              <button
                type="button"
                onClick={() => coachPhotoInputRef.current?.click()}
                aria-label="Photo search"
                style={goldOutlineBtn}
              >
                <CameraIcon />
              </button>
              <input
                ref={coachPhotoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoFileChange}
                style={{ display: "none" }}
              />
              <button type="submit" disabled={coachLoading} style={goldOutlineBtn}>
                Ask CorSa
              </button>
            </form>
          </div>
        ) : activeTab === "directory" ? (
          <div style={panelStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginBottom: "18px",
                flexWrap: "wrap",
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: "22px", color: "#eab308" }}>
                  Subject Directory (A–Z)
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: "13px", opacity: 0.85 }}>
                  {sortedDirectoryCourses.length} subjects sorted alphabetically
                </p>
              </div>
              <button
                type="button"
                onClick={goToHomeCleanUrl}
                style={goldOutlineBtn}
              >
                ← Back to Home
              </button>
            </div>

            <div style={{ marginBottom: "22px" }}>
              <input
                type="text"
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                placeholder="Search subjects, category, or level..."
                style={inputStyle}
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                gap: "18px",
              }}
            >
              {sortedDirectoryCourses.map((course, idx) => {
                const title = getCourseTitle(course, idx);
                return (
                  <div
                    key={course.id || `${title}-${idx}`}
                    onClick={() => handleSelectCourse(course, idx)}
                    style={{
                      padding: "18px",
                      borderRadius: "12px",
                      border: "1.5px solid #eab308",
                      background: "rgba(9, 9, 11, 0.88)",
                      cursor: "pointer",
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        color: "#eab308",
                        lineHeight: 1.35,
                      }}
                    >
                      {title}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        opacity: 0.85,
                        marginTop: "8px",
                      }}
                    >
                      {course.category || "General"} •{" "}
                      {course.difficulty_level || "All Levels"}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : activeTab === "train" ? (
          <div style={panelStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginBottom: "18px",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "22px", color: "#eab308" }}>
                Let&apos;s Train
              </h2>
              <button
                type="button"
                onClick={goToHomeCleanUrl}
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
                    "Please select your highest education (mandatory)."
                  );
                  return;
                }
                setTrainError("");
                setTrainSubmitted(true);
              }}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "16px",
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
                  <option value="Undergraduate">Undergraduate</option>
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
                  Stream (optional)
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
                  What you want to learn (optional)
                </label>
                <input
                  type="text"
                  value={trainGoal}
                  onChange={(e) => setTrainGoal(e.target.value)}
                  placeholder="e.g., Python, AI/ML, System Design"
                  style={inputStyle}
                />
              </div>

              <div style={{ gridColumn: "1 / -1", marginTop: "4px" }}>
                <button type="submit" style={goldSolidBtn}>
                  Show Courses &amp; Subjects
                </button>
              </div>
            </form>

            {trainError && (
              <div style={{ ...panelStyle, color: "#eab308" }}>{trainError}</div>
            )}

            {hasTrainOptionalInput && (
              <div style={panelStyle}>
                <h3 style={{ margin: "0 0 10px", color: "#eab308" }}>
                  Recommended For You
                </h3>
                {trainRecLoading ? (
                  <p style={{ margin: 0, color: "#eab308" }}>
                    Generating recommendations...
                  </p>
                ) : (
                  <ReactMarkdown>
                    {String(trainRecommendation || "")}
                  </ReactMarkdown>
                )}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    marginTop: "16px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => openTrainModal("profile")}
                    style={goldSolidBtn}
                  >
                    Let&apos;s Train
                  </button>
                </div>
              </div>
            )}

            {(trainSubmitted || matchedTrainCourses.length > 0) && (
              <div style={{ marginTop: "28px" }}>
                <h3 style={{ margin: "0 0 14px", color: "#eab308" }}>
                  Courses &amp; Subjects
                </h3>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
                    gap: "16px",
                  }}
                >
                  {matchedTrainCourses.map(({ course, idx }) => {
                    if (!course) return null;
                    const title = getCourseTitle(course, idx);
                    return (
                      <div
                        key={course.id || `${title}-${idx}`}
                        onClick={() => handleSelectCourse(course, idx)}
                        style={{
                          padding: "16px",
                          borderRadius: "12px",
                          border: "1.5px solid #eab308",
                          background: "rgba(9, 9, 11, 0.85)",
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
                            marginTop: "6px",
                          }}
                        >
                          {course.category || "General"} •{" "}
                          {course.difficulty_level || "All Levels"}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            gap: "8px",
                            marginTop: "14px",
                          }}
                        >
                          <ExploreButton
                            compact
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
        ) : activeTab === "explore" ? (
          <div style={panelStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginBottom: "16px",
              }}
            >
              <h2 style={{ margin: 0, color: "#eab308" }}>
                {selectedCourse?.course_name || userGoal || "Explore Subject"}
              </h2>
              <button
                type="button"
                onClick={goToHomeCleanUrl}
                style={goldOutlineBtn}
              >
                ← Back to Home
              </button>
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
              <p style={{ color: "#eab308" }}>Loading study guide...</p>
            )}
            {courseOverview && (
              <ReactMarkdown>{String(courseOverview)}</ReactMarkdown>
            )}
            {exploreDetail && (
              <ReactMarkdown>{String(exploreDetail)}</ReactMarkdown>
            )}
            <div style={{ marginTop: "20px", display: "grid", gap: "12px" }}>
              {!ytLoading &&
                ytVideos.map((vid) => (
                  <a
                    key={vid.id}
                    href={vid.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: "12px 14px",
                      borderRadius: "10px",
                      border: "1px solid #eab308",
                      color: "#ffffff",
                      textDecoration: "none",
                    }}
                  >
                    {vid.title} ↗
                  </a>
                ))}
            </div>
          </div>
        ) : (
          <>
            {/* 3. Goal Pill Bar & Chips */}
            <form onSubmit={handleRecommend} style={{ marginBottom: "32px" }}>
              <label
                htmlFor="goal-input"
                style={{
                  display: "block",
                  fontWeight: 600,
                  marginBottom: "10px",
                  color: "#eab308",
                }}
              >
                What is your learning goal?
              </label>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  width: "100%",
                  minHeight: "52px",
                  padding: "6px 10px 6px 18px",
                  borderRadius: "999px",
                  border: "1.5px solid #eab308",
                  background: "rgba(38, 38, 42, 0.88)",
                  backdropFilter: "blur(10px)",
                  boxSizing: "border-box",
                }}
              >
                <input
                  id="goal-input"
                  type="text"
                  value={userGoal}
                  onChange={(e) =>
                    setUserGoal(e.target.value.slice(0, MAX_GOAL_CHARS))
                  }
                  placeholder="e.g., I want to transition into AI and machine learning in 3 months..."
                  style={{
                    flex: 1,
                    minWidth: 0,
                    border: "none",
                    outline: "none",
                    background: "transparent",
                    color: "#ffffff",
                    fontSize: "14px",
                    padding: "6px 0",
                  }}
                />

                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  aria-label="Voice input"
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "999px",
                    border: "none",
                    background: listening ? "#eab308" : "transparent",
                    color: listening ? "#09090b" : "#eab308",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <MicIcon active={listening} />
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Upload image"
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "999px",
                    border: "none",
                    background: "transparent",
                    color: "#eab308",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <CameraIcon />
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFileChange}
                  style={{ display: "none" }}
                />
              </div>

              {photoPreview && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    marginTop: "10px",
                    padding: "8px 12px",
                    borderRadius: "10px",
                    border: "1px solid #eab308",
                    background: "rgba(9, 9, 11, 0.9)",
                  }}
                >
                  <img
                    src={photoPreview}
                    alt="Selected photo search"
                    style={{
                      width: "48px",
                      height: "48px",
                      objectFit: "cover",
                      borderRadius: "6px",
                    }}
                  />
                  <span style={{ fontSize: "12px", color: "#eab308", flex: 1 }}>
                    Photo ready for search &amp; explanation
                  </span>
                  <button
                    type="button"
                    onClick={clearPhotoAttachment}
                    style={goldOutlineBtn}
                  >
                    Remove
                  </button>
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "12px",
                  marginTop: "16px",
                  marginBottom: "22px",
                }}
              >
                {rotatingQuickGoals.map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => {
                      setUserGoal(goal);
                      handleRecommend(null, goal);
                    }}
                    style={{ ...goldOutlineBtn, padding: "10px 14px" }}
                  >
                    {goal}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <button type="submit" disabled={loading} style={goldSolidBtn}>
                  {loading
                    ? "Finding Best Courses..."
                    : "Get Recommendations"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("directory");
                    try {
                      openDirectoryInNewBrowserTab();
                    } catch {
                      // Fallback to in-tab Subject Directory view
                    }
                  }}
                  style={goldOutlineBtn}
                >
                  Subject Directory ↗
                </button>
              </div>
            </form>

            {error && (
              <div style={{ ...panelStyle, color: "#eab308" }}>{error}</div>
            )}

            {recommendation && (
              <div style={panelStyle}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                    marginBottom: "12px",
                  }}
                >
                  <h2 style={{ margin: 0, color: "#eab308" }}>
                    Recommended Courses
                  </h2>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() =>
                        speakingMsgIndex === "home-rec"
                          ? stopSpeaking()
                          : speakTextLineByLine(recommendation, "home-rec")
                      }
                      style={goldOutlineBtn}
                    >
                      {speakingMsgIndex === "home-rec"
                        ? "Stop Voice"
                        : "Speak Line-by-Line"}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopy}
                      style={goldOutlineBtn}
                    >
                      {copied ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </div>
                <ReactMarkdown>{String(recommendation)}</ReactMarkdown>
              </div>
            )}

            {/* 4. Spotlight Card */}
            {activeSlideCourse && (
              <div style={panelStyle}>
                <CourseArtwork
                  courseName={activeSlideTitle}
                  category={activeSlideCourse?.category}
                  level={activeSlideCourse?.difficulty_level}
                />
                <div
                  style={{ display: "flex", gap: "10px", marginTop: "16px" }}
                >
                  <ExploreButton
                    onClick={() =>
                      handleSelectCourse(activeSlideCourse, slideIndex)
                    }
                  />
                  <LetsBeginButton
                    onClick={() => openSubjectInNewBrowserTab(activeSlideCourse)}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {/* Let's Train Tab/Modal showing user info & reading interests */}
        {showTrainModal && (
          <div
            onClick={() => setShowTrainModal(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 999,
              background: "rgba(0, 0, 0, 0.78)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                maxWidth: "560px",
                borderRadius: "14px",
                border: "1.5px solid #eab308",
                background: "#09090b",
                padding: "20px",
                color: "#ffffff",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  borderBottom: "1px solid rgba(234, 179, 8, 0.35)",
                  paddingBottom: "12px",
                  marginBottom: "16px",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setTrainModalTab("profile")}
                    style={{
                      ...navBtnStyle,
                      padding: "7px 12px",
                      fontSize: "12px",
                      background:
                        trainModalTab === "profile"
                          ? "#eab308"
                          : "rgba(9, 9, 11, 0.85)",
                      color:
                        trainModalTab === "profile" ? "#09090b" : "#eab308",
                    }}
                  >
                    User Info
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrainModalTab("interests")}
                    style={{
                      ...navBtnStyle,
                      padding: "7px 12px",
                      fontSize: "12px",
                      background:
                        trainModalTab === "interests"
                          ? "#eab308"
                          : "rgba(9, 9, 11, 0.85)",
                      color:
                        trainModalTab === "interests" ? "#09090b" : "#eab308",
                    }}
                  >
                    Learning Interests
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTrainModal(false)}
                  style={goldOutlineBtn}
                >
                  Close
                </button>
              </div>

              {trainModalTab === "profile" ? (
                <div style={{ display: "grid", gap: "10px", fontSize: "14px" }}>
                  <div>
                    <strong style={{ color: "#eab308" }}>Name:</strong>{" "}
                    {currentUser?.name || "Learner"}
                  </div>
                  <div>
                    <strong style={{ color: "#eab308" }}>Age:</strong>{" "}
                    {draftAge || trainAge || "—"}
                  </div>
                  <div>
                    <strong style={{ color: "#eab308" }}>Education:</strong>{" "}
                    {draftEducation || trainEducation || "—"}
                  </div>
                  <div>
                    <strong style={{ color: "#eab308" }}>Stream:</strong>{" "}
                    {draftStream || trainStream || "—"}
                  </div>
                  <div>
                    <strong style={{ color: "#eab308" }}>
                      Interested to Study:
                    </strong>{" "}
                    {draftGoal || trainGoal || userGoal || "—"}
                  </div>
                </div>
              ) : (
                <div style={{ display: "grid", gap: "12px" }}>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "#eab308",
                        marginBottom: "6px",
                      }}
                    >
                      Age
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={draftAge}
                      onChange={(e) => setDraftAge(e.target.value)}
                      placeholder="e.g., 22"
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "#eab308",
                        marginBottom: "6px",
                      }}
                    >
                      Highest Education
                    </label>
                    <input
                      type="text"
                      value={draftEducation}
                      onChange={(e) => setDraftEducation(e.target.value)}
                      placeholder="e.g., Undergraduate"
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "#eab308",
                        marginBottom: "6px",
                      }}
                    >
                      Stream
                    </label>
                    <input
                      type="text"
                      value={draftStream}
                      onChange={(e) => setDraftStream(e.target.value)}
                      placeholder="e.g., CSE"
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "#eab308",
                        marginBottom: "6px",
                      }}
                    >
                      What are you interested in reading / learning?
                    </label>
                    <input
                      type="text"
                      value={draftGoal}
                      onChange={(e) => setDraftGoal(e.target.value)}
                      placeholder="e.g., UI, System Design, Python"
                      style={inputStyle}
                    />
                  </div>
                </div>
              )}

              {interestsSavedNotice && (
                <div
                  style={{
                    marginTop: "12px",
                    fontSize: "12.5px",
                    color: "#eab308",
                  }}
                >
                  {interestsSavedNotice}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  marginTop: "18px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  onClick={() => applyTrainModalChanges(false)}
                  style={goldOutlineBtn}
                >
                  Save Info
                </button>
                <button
                  type="button"
                  onClick={() => applyTrainModalChanges(true)}
                  style={goldOutlineBtn}
                >
                  Save &amp; Refresh Path
                </button>
                <button
                  type="button"
                  onClick={handleBeginAiAssistantFromModal}
                  style={goldSolidBtn}
                >
                  Let&apos;s Begin ↗
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
