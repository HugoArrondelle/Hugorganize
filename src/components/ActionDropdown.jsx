import React, { useEffect, useRef } from "react";
export default function ActionDropdown({
  label,
  summary,
  children,
  className = "",
  primary = false,
}) {
  const ref = useRef(null);
  useEffect(() => {
    function outside(event) {
      if (
        !ref.current?.contains(event.target) &&
        !document.querySelector("dialog[open]")
      )
        ref.current?.removeAttribute("open");
    }
    function escape(event) {
      if (event.key === "Escape" && !document.querySelector("dialog[open]"))
        ref.current?.removeAttribute("open");
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <details ref={ref} className={"action-dropdown " + className}>
      <summary
        className={primary ? "primary" : "secondary"}
        aria-label={label}
        title={label}
      >
        {summary}
      </summary>
      <div className="action-dropdown-panel">{children}</div>
    </details>
  );
}
