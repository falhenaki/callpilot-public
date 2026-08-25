import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AccountProvider } from "./account/AccountContext";
import { AuthProvider } from "./auth/AuthContext";
import { I18nProvider } from "./i18n";
import { OpsErrorBoundary } from "./OpsErrorBoundary";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <I18nProvider>
    <OpsErrorBoundary>
    <BrowserRouter>
      <AuthProvider>
        <AccountProvider>
          <App />
        </AccountProvider>
      </AuthProvider>
    </BrowserRouter>
    </OpsErrorBoundary>
    </I18nProvider>
  </React.StrictMode>,
);
