import React, { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";

const API_BASE_URL = "https://ai-personalized-learning-system-1.onrender.com";
const MAX_GOAL_CHARS = 300;

const QUICK_GOALS = [
  "Learn Python",
  "Learn Machine Learning & Neural Networks",
  "Full-stack Web with Node.js",
  "Data Analysis with Pandas & SQL",
];

export default function App() {
  const [userGoal, setUserGoal] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [courses, setCourses] = useState([]);
  const [courseSearch, setCourseSearch] = useState("");
  const [statusMsg, setStatusMsg] = useState("Checking API...");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE_URL}/`)
      .then((res) => res.json())
      .then((data) => setStatusMsg(data.status || "API connected"))
      .catch(() => setStatusMsg("Waking up server or offline"));

    fetch(`${API_BASE_URL}/api/courses`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setCourses(data);
      })
      .catch(() => {});
  }, []);

  const fetchRecommendation = async (goalText) => {
    const cleanGoal = goalText.trim();
    setError("");
    setRecommendation("");
    setCopied(false);

    if (!cleanGoal) {
      setError("Please enter your learning goal first.");
      return;
    }

    if (cleanGoal.length > MAX_GOAL_CHARS) {
      setError(`Goal must be ${MAX_GOAL_CHARS} characters or fewer.`);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userGoal: cleanGoal }),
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

  const handleRecommend = async (e) => {
    e.preventDefault();
    await fetchRecommendation(userGoal);
  };

  const handleChipClick = async (goal) => {
    setUserGoal(goal);
    await fetchRecommendation(goal);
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
  };

  const filteredCourses = courses.filter((c) => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return true;
    const title = (c.title || c.name || "").toLowerCase();
    const desc = (c.description || "").toLowerCase();
    return title.includes(q) || desc.includes(q);
  });

  const isHealthy = statusMsg.toLowerCase().includes("running") || statusMsg.toLowerCase().includes("connected");

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f8fafc",
        color: "#0f172a",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        padding: "20px 14px 48px",
      }}
    >
      <div style={{ maxWidth: "780px", margin: "0 auto" }}>
        {/* Header */}
        <header
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "14px",
            padding: "18px",
            marginBottom: "16px",
            boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
            }}
          >
            <h1
              style={{
                margin: 0,
                fontSize: "1.55rem",
                lineHeight: 1.25,
                letterSpacing: "-0.02em",
              }}
            >
              AI Course Advisor
            </h1>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "12.5px",
                fontWeight: 600,
                padding: "5px 10px",
                borderRadius: "999px",
                background: isHealthy ? "#ecfdf5" : "#fefce8",
                color: isHealthy ? "#047857" : "#a16207",
                border: `1px solid ${isHealthy ? "#a7f3d0" : "#fde047"}`,
              }}
            >
              <span
                style={{
                  width: "7px",
                  height: "7px",
                  borderRadius: "50%",
                  background: isHealthy ? "#10b981" : "#eab308",
                }}
              />
              {statusMsg}
            </span>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: "14px", color: "#475569", lineHeight: 1.45 }}>
            Enter a learning goal or pick a quick chip to get a tailored course roadmap.
          </p>
        </header>

        {/* Goal Input Card */}
        <section
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "14px",
            padding: "18px",
            marginBottom: "18px",
            boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
          }}
        >
          <form onSubmit={handleRecommend}>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <input
                type="text"
                value={userGoal}
                maxLength={MAX_GOAL_CHARS}
                onChange={(e) => setUserGoal(e.target.value)}
                placeholder="e.g., Learn Python, ML, and APIs"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "12px 14px",
                  fontSize: "15px",
                  borderRadius: "10px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#0f172a",
                  outline: "none",
                }}
              />

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "12px",
                  color: "#64748b",
                }}
              >
                <span>Tip: Tap a chip below for an instant roadmap</span>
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
                    border: "1px solid #ca8a04",
                    background: loading ? "#fde047" : "#eab308",
                    color: "#1c1917",
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  {loading ? "Generating Roadmap..." : "Get Recommendations"}
                </button>

                {(userGoal || recommendation || error) && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleClear}
                    style={{
                      padding: "11px 14px",
                      fontSize: "14px",
                      fontWeight: 600,
                      borderRadius: "10px",
                      border: "1px solid #cbd5e1",
                      background: "#f8fafc",
                      color: "#334155",
                      cursor: loading ? "not-allowed" : "pointer",
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </form>

          {/* Quick Goal Chips */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "14px" }}>
            {QUICK_GOALS.map((goal) => (
              <button
                key={goal}
                type="button"
                disabled={loading}
                onClick={() => handleChipClick(goal)}
                style={{
                  padding: "7px 12px",
                  fontSize: "13px",
                  fontWeight: 500,
                  borderRadius: "999px",
                  border: "1px solid #dbeafe",
                  background: "#eff6ff",
                  color: "#1d4ed8",
                  cursor: loading ? "not-allowed" : "pointer",
                  textAlign: "left",
                }}
              >
                {goal}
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
                background: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#b91c1c",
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
              background: "#0f172a",
              color: "#f8fafc",
              borderRadius: "14px",
              padding: "18px",
              marginBottom: "20px",
              boxShadow: "0 4px 12px rgba(15, 23, 42, 0.12)",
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
                borderBottom: "1px solid #1e293b",
              }}
            >
              <span style={{ fontSize: "13px", fontWeight: 600, color: "#93c5fd" }}>
                Recommended Learning Path
              </span>
              <button
                type="button"
                onClick={handleCopy}
                style={{
                  padding: "6px 12px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  borderRadius: "8px",
                  border: "1px solid #334155",
                  background: copied ? "#065f46" : "#1e293b",
                  color: "#f8fafc",
                  cursor: "pointer",
                }}
              >
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
            <div style={{ fontSize: "14.5px", lineHeight: 1.65, overflowX: "auto" }}>
              <ReactMarkdown>{recommendation}</ReactMarkdown>
            </div>
          </section>
        )}

        {/* Courses Catalog */}
        {courses.length > 0 && (
          <section
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "14px",
              padding: "18px",
              boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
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
              <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Available Courses</h2>
              <span
                style={{
                  fontSize: "12.5px",
                  fontWeight: 600,
                  padding: "4px 10px",
                  borderRadius: "999px",
                  background: "#f1f5f9",
                  color: "#334155",
                }}
              >
                {filteredCourses.length} / {courses.length}
              </span>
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
                border: "1px solid #cbd5e1",
                color: "#0f172a",
              }}
            />

            {filteredCourses.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {filteredCourses.map((c, idx) => (
                  <div
                    key={c.id || idx}
                    style={{
                      padding: "12px 14px",
                      borderRadius: "10px",
                      border: "1px solid #e2e8f0",
                      background: "#f8fafc",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: "14.5px", color: "#0f172a" }}>
                      {c.title || c.name || `Course ${idx + 1}`}
                    </div>
                    {c.description && (
                      <p style={{ margin: "4px 0 0", fontSize: "13.5px", color: "#475569", lineHeight: 1.45 }}>
                        {c.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, color: "#64748b", fontSize: "14px" }}>
                No courses match "{courseSearch}".
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
