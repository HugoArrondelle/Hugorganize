export const categoryAccent = (name) => {
  const tones = [
    "#657fa3",
    "#6e927e",
    "#9380a8",
    "#a48a61",
    "#628e94",
    "#7c8798",
  ];
  const hash = Array.from(name.trim().toLocaleLowerCase("fr")).reduce(
    (value, char) => (value * 31 + char.codePointAt(0)) >>> 0,
    0,
  );
  return tones[hash % tones.length];
};
