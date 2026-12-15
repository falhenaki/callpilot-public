import React from "react";
import { useI18n } from "./i18n";

/** Rendered inside <I18nProvider>, so it can translate; the boundary can't (class). */
function Fallback() {
  const { t } = useI18n();
  return (
    <div style={{ padding: 24, fontFamily: "system-ui, sans-serif" }}>
      {t("app.error")} <button onClick={() => location.reload()}>{t("app.reload")}</button>
    </div>
  );
}

// Reports React render errors (which window.onerror never sees — React swallows
// them at the boundary) to window.__opsReportError, if an error reporter is installed.
export class OpsErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  override state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  override componentDidCatch(error: Error) {
    try {
      (window as any).__opsReportError?.(error.message, error.stack);
    } catch {}
  }
  override render() {
    if (this.state.hasError) {
      return <Fallback />;
    }
    return this.props.children;
  }
}
