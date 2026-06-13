import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AccountProvider } from "./account/AccountContext";
import { AuthProvider } from "./auth/AuthContext";
import { OpsErrorBoundary } from "./OpsErrorBoundary";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <OpsErrorBoundary>
    <BrowserRouter>
      <AuthProvider>
        <AccountProvider>
          <App />
        </AccountProvider>
      </AuthProvider>
    </BrowserRouter>
    </OpsErrorBoundary>
  </React.StrictMode>,
);
