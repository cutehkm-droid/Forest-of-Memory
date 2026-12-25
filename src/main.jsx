import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App.jsx";
import "./index.css";

const rootElement =
  document.getElementById("root");

if (!rootElement) {
  throw new Error(
    'index.html에 id="root"가 없습니다.'
  );
}

ReactDOM.createRoot(
  rootElement
).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);