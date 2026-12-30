export const categoryPalette = [
  ["Bleu ardoise", "#657fa3"],
  ["Vert sauge", "#6e927e"],
  ["Lavande", "#9380a8"],
  ["Sable", "#a48a61"],
  ["Turquoise", "#628e94"],
  ["Gris bleuté", "#7c8798"],
];
export const isCategoryColor = (value) =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
export const categoryAccent = (name, categories = []) => {
  const normalized = name.trim().toLocaleLowerCase("fr");
  const category = categories.find(
    (c) => c.name.trim().toLocaleLowerCase("fr") === normalized,
  );
  if (isCategoryColor(category?.color)) return category.color;

  const tones = categoryPalette.map(([, color]) => color);
  const hash = Array.from(name.trim().toLocaleLowerCase("fr")).reduce(
    (value, char) => (value * 31 + char.codePointAt(0)) >>> 0,
    0,
  );
  return tones[hash % tones.length];
};
