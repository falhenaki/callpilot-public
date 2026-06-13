import React from "react";

// Reports React render errors (which window.onerror never sees — React swallows
// them at the boundary) to the ops beacon via the global installed by /beacon.js.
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
      return (
        <div style={{ padding: 24, fontFamily: "system-ui, sans-serif" }}>
          Something went wrong.{" "}
          <button onClick={() => location.reload()}>Reload</button>
        </div>
      );
    }
    return this.props.children;
  }
}
