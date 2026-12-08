import React, { useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  const [theme, setTheme] = useState(
    document.documentElement.dataset.theme || "light",
  );
  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("hug-theme", next);
    setTheme(next);
  }
  return (
    <button
      className="theme-toggle"
      aria-label={theme === "dark" ? "Mode clair" : "Mode sombre"}
      onClick={toggle}
      aria-pressed={theme === "dark"}
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
      {theme === "dark" ? "Mode clair" : "Mode sombre"}
    </button>
  );
}
