import { AlertTriangle, RefreshCw, ShieldAlert } from "lucide-react";

export default function WorkspaceState({
  type = "loading",
  message,
  loadingMessage = "Loading...",
  onRetry,
  retryLabel = "Retry",
  secondaryAction,
  secondaryLabel,
  t = (text) => text,
}) {
  if (type === "error") {
    return (
      <div className="dashboard-state dashboard-state-error" role="alert">
        <AlertTriangle size={18} />
        <span>{t(message)}</span>
        {onRetry ? (
          <button type="button" className="secondary-button dashboard-retry" onClick={onRetry}>
            <RefreshCw size={15} />
            {t(retryLabel)}
          </button>
        ) : null}
        {secondaryAction ? (
          <button
            type="button"
            className="secondary-button dashboard-retry"
            onClick={secondaryAction}
          >
            {t(secondaryLabel)}
          </button>
        ) : null}
      </div>
    );
  }

  if (type === "empty") {
    return (
      <div className="dashboard-state dashboard-state-empty">
        <ShieldAlert size={19} />
        <span>{t(message)}</span>
      </div>
    );
  }

  return (
    <div className="dashboard-state" role="status">
      <RefreshCw size={18} />
      {t(loadingMessage)}
    </div>
  );
}
