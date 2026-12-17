import React, { useState, useEffect } from "react";

const API_BASE_URL = "https://ai-personalized-learning-system-1.onrender.com";

export default function App() {
  const [userGoal, setUserGoal] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [courses, setCourses] = useState([]);
  const [statusMsg, setStatusMsg] = useState("Checking API...");
  const [loading, setLoading] = useState(false);
  const [error, set
