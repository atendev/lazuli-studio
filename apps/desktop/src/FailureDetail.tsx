/** A mono block with a Copy button, for the raw message or path under a failure's plain sentence. */
export function FailureDetail({
  label,
  text,
  copyLabel,
  danger,
}: {
  label: string;
  text: string;
  copyLabel: string;
  danger?: boolean;
}) {
  return (
    <div className={danger ? "details" : "details plain"}>
      <div className="details-head">
        <span>{label}</span>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => void navigator.clipboard?.writeText(text).catch(() => {})}
        >
          {copyLabel}
        </button>
      </div>
      <p className="details-text">{text}</p>
    </div>
  );
}
