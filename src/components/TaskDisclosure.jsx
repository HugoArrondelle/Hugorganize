import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
export default function TaskDisclosure({
  title,
  description,
  children,
  lazy = false,
}) {
  const [visited, setVisited] = useState(!lazy);
  return (
    <details
      className="surface task-disclosure"
      onToggle={(event) => {
        if (event.currentTarget.open) setVisited(true);
      }}
    >
      <summary>
        <span>
          <b>{title}</b>
          {description && <small>{description}</small>}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      {visited && <div className="task-disclosure-body">{children}</div>}
    </details>
  );
}
