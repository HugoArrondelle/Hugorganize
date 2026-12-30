import React from "react";
import { categoryAccent } from "../../../shared/category-colors";
export default function CategoryLabel({ category, categories = [] }) {
  if (!category) return null;
  return (
    <small
      className="meeting-category-label"
      style={{ "--category-accent": categoryAccent(category, categories) }}
    >
      {category}
    </small>
  );
}
