import { ArrowLeft } from "lucide-react";

export default function DuelDialog({
  title,
  children,
  variant = "",
  contentClass = "",
  articleClass = "",
  ariaLabel = "Match",
  onBack,
}) {
  return (
    <aside className={variant}>
      <article className={articleClass} role="dialog" aria-label={ariaLabel}>
        {onBack && (
          <button className="back" aria-label="Back" onClick={onBack}>
            <ArrowLeft />
          </button>
        )}
        <h2>{title}</h2>
        {contentClass ? <div className={contentClass}>{children}</div> : children}
      </article>
    </aside>
  );
}
