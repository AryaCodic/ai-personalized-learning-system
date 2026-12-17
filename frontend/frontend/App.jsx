import React, { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";

const API_BASE_URL = "https://ai-personalized-learning-system-1.onrender.com";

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

  return (
    <div style={{ maxWidth: "760px", margin: "32px auto", padding: "16px", fontFamily: "sans-serif" }}>
      <h1>AI Course Recommendation System</h1>
      <p><strong>Backend Status:</strong> {statusMsg}</p>

      <form
        onSubmit={handleRecommend}
        style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}
      >
        <input
          type="text"
          value={userGoal}
          onChange={(e) => setUserGoal(e.target.value)}
          placeholder="e.g., Learn Python, ML, and backend APIs"
          style={{ flex: "1 1 220px", padding: "10px", fontSize: "16px" }}
        />
        <button type="submit" disabled={loading} style={{ padding: "10px 18px", fontSize: "16px" }}>
          {loading ? "Thinking..." : "Get Recommendations"}
        </button>
        {(userGoal || recommendation || error) && (
          <button
            type="button"
            disabled={loading}
            onClick={handleClear}
            style={{ padding: "10px 14px", fontSize: "15px" }}
          >
            Clear
          </button>
        )}
      </form>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "20px" }}>
        {QUICK_GOALS.map((goal) => (
          <button
            key={goal}
            type="button"
            disabled={loading}
            onClick={() => handleChipClick(goal)}
            style={{
              padding: "6px 12px",
              fontSize: "13px",
              borderRadius: "999px",
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
              color: "#0f172a",
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {goal}
          </button>
        ))}
      </div>

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {recommendation && (
        <div
          style={{
            background: "#111827",
            color: "#f9fafb",
            padding: "16px",
            borderRadius: "8px",
            lineHeight: 1.6,
            overflowX: "auto",
          }}
        >
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "8px" }}>
            <button
              type="button"
              onClick={handleCopy}
              style={{
                padding: "6px 12px",
                fontSize: "13px",
                borderRadius: "6px",
                border: "1px solid #374151",
                background: "#1f2937",
                color: "#f9fafb",
                cursor: "pointer",
              }}
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
          <ReactMarkdown>{recommendation}</ReactMarkdown>
        </div>
      )}

      {courses.length > 0 && (
        <div style={{ marginTop: "28px" }}>
          <h2>Available Courses ({filteredCourses.length}/{courses.length})</h2>
          <input
            type="text"
            value={courseSearch}
            onChange={(e) => setCourseSearch(e.target.value)}
            placeholder="Search courses by keyword (e.g., python, neural, sql)..."
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "10px",
              fontSize: "15px",
              marginBottom: "12px",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
            }}
          />
          {filteredCourses.length > 0 ? (
            <ul>
              {filteredCourses.map((c, idx) => (
                <li key={c.id || idx} style={{ marginBottom: "6px" }}>
                  <strong>{c.title || c.name || `Course ${idx + 1}`}</strong>
                  {c.description ? ` — ${c.description}` : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ color: "#64748b" }}>No courses match "{courseSearch}".</p>
          )}
        </div>
      )}
    </div>
  );
}