try {
  const saved = localStorage.getItem("hug-theme");
  document.documentElement.dataset.theme = ["light", "dark"].includes(saved)
    ? saved
    : window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
} catch {
  document.documentElement.dataset.theme = "light";
}
