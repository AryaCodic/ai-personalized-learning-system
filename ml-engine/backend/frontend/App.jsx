// frontend/App.jsx
import React, { useState } from 'react';
import axios from 'axios';

const API_BASE_URL =
  import.meta.env?.VITE_API_URL || 'http://localhost:5000';

export default function App() {
  const [interest, setInterest] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!interest.trim()) return;

    setLoading(true);
    setErrorMsg('');
    setResult(null);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/recommend`, {
        userInterest: interest.trim(),
      });
      setResult(response.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      setErrorMsg(
        error.response?.data?.message ||
          'Backend se connect nahi ho pa raha hai. Server ya API URL check karo.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        padding: '20px',
        fontFamily: 'system-ui, Arial, sans-serif',
        maxWidth: '640px',
        margin: 'auto',
      }}
    >
      <h2>AI Personalized Learning System</h2>

      <form onSubmit={handleSearch} style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
        <input
          type="text"
          placeholder="What do you want to learn? (e.g. AI, Python, Web)"
          value={interest}
          onChange={(e) => setInterest(e.target.value)}
          style={{ padding: '10px', flex: 1 }}
        />
        <button
          type="submit"
          disabled={loading}
          style={{ padding: '10px 16px', cursor: 'pointer' }}
        >
          {loading ? 'Generating...' : 'Get AI Path'}
        </button>
      </form>

      {errorMsg && (
        <p style={{ color: '#b91c1c', background: '#fee2e2', padding: '10px', borderRadius: '6px' }}>
          {errorMsg}
        </p>
      )}

      {result && (
        <div
          style={{
            marginTop: '20px',
            background: '#f4f4f5',
            padding: '16px',
            borderRadius: '8px',
          }}
        >
          <h3>AI Learning Path Summary:</h3>
          <p style={{ whiteSpace: 'pre-line', lineHeight: 1.5 }}>{result.aiSummary}</p>

          <h3>Recommended Courses:</h3>
          <ul>
            {(result.courses || []).map((course, index) => (
              <li key={course.id || index} style={{ marginBottom: '12px' }}>
                <strong>{course.course_name}</strong> ({course.category})
                <br />
                <small>{course.description}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
