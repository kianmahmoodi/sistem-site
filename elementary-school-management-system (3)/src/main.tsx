import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App";
import { AuthProvider } from "@/lib/auth";
import { ToastProvider } from "@/components/ui";

createRoot(document.getElementById("root")!).render(
  <AuthProvider>
    <ToastProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ToastProvider>
  </AuthProvider>,
);
PY
cat > src/index.css <<'EOF'
@import "tailwindcss";

@custom-variant dark (&:where(.dark, .dark *));

@theme {
  --color-brand: #3b82f6;
  --color-brand-dark: #1d4ed8;
  --color-ink: #172b4d;
  --color-muted: #64748b;
  --color-line: #e2e8f0;
  --font-sans: "Vazirmatn", system-ui, -apple-system, "Segoe UI", sans-serif;
}

:root {
  --surface: #f6f8fb;
  font-family: "Vazirmatn", system-ui, -apple-system, "Segoe UI", sans-serif;
}

html {
  direction: rtl;
}

body {
  margin: 0;
  min-height: 100vh;
  background: var(--surface);
  color: #172b4d;
  font-family: "Vazirmatn", system-ui, sans-serif;
}

.dark body {
  background: #020617;
}

input[type="number"]::-webkit-inner-spin-button,
input[type="number"]::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

@media print {
  body * {
    visibility: hidden;
  }
  .print\:hidden {
    display: none !important;
  }
  .rounded-2xl.border.border-line {
    visibility: visible;
    position: absolute;
    inset: 0;
    margin: 0;
    border: 0;
    box-shadow: none;
  }
  .rounded-2xl.border-line *,
  .print\:block {
    visibility: visible;
  }
}
