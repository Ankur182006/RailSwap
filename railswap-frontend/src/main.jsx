import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import "./index.css";

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("RailSwap application render error:", error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main
          role="alert"
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            padding: "24px",
            background: "#f8fafc",
            color: "#0f172a",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <section style={{ maxWidth: "560px", width: "100%", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "16px", padding: "24px", boxShadow: "0 12px 32px rgba(15,23,42,.08)" }}>
            <h1 style={{ marginTop: 0 }}>RailSwap encountered an error</h1>
            <p>The page could not be displayed. Please reload the page. If this continues, share the technical details below with support.</p>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", padding: "12px", background: "#f1f5f9", borderRadius: "8px", fontSize: "12px" }}>
              {String(this.state.error?.message || this.state.error)}
            </pre>
            <button type="button" onClick={() => window.location.reload()} style={{ border: 0, borderRadius: "8px", padding: "10px 16px", background: "#155eef", color: "#fff", cursor: "pointer" }}>
              Reload RailSwap
            </button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </React.StrictMode>
);
