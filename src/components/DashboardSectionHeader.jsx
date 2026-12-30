import React from "react";
import { ArrowRight } from "lucide-react";
export default function DashboardSectionHeader({
  title,
  actionLabel,
  onAction,
}) {
  return (
    <div className="section-head dashboard-section-header">
      <h2>{title}</h2>
      {actionLabel && (
        <button className="link" onClick={onAction}>
          {actionLabel}
          <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
}
