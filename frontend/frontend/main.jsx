import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "Unexpected rendering error.",
    };
  }

  componentDidCatch(error, info) {
    console.error("CorSathi UI Error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            background: "#09090b",
            color: "#ffffff",
            fontFamily: "system-ui, -apple-system, sans-serif",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            textAlign: "center",
            gap: "12px",
          }}
        >
          <h2 style={{ margin: 0, color: "#eab308" }}>
            Something went wrong in Let&apos;s Train
          </h2>
          <p style={{ margin: 0, opacity: 0.85, maxWidth: "460px" }}>
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.delete("train");
              window.location.replace(url.toString());
            }}
            style={{
              padding: "10px 16px",
              borderRadius: "8px",
              border: "1.5px solid #eab308",
              background: "#eab308",
              color: "#09090b",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Back to Home
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
