import React from "react";
import { categoryAccent } from "../../category-colors";
export default function CategoryLabel({ category }) {
  if (!category) return null;
  return (
    <small
      className="meeting-category-label"
      style={{ "--category-accent": categoryAccent(category) }}
    >
      {category}
    </small>
  );
}
