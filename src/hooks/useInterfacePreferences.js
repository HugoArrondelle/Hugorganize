import { useMemo, useState } from "react";
import { nav } from "../navigation";

export const defaultInterfacePreferences = {
  hiddenMenu: [],
  showProjects: true,
  showDate: true,
};
function readPreferences(profile) {
  try {
    const value = JSON.parse(localStorage.getItem("hug-interface-" + profile));
    return {
      hiddenMenu: Array.isArray(value?.hiddenMenu)
        ? value.hiddenMenu.filter((id) => nav.some(([key]) => key === id))
        : [],
      showProjects:
        typeof value?.showProjects === "boolean" ? value.showProjects : true,
      showDate: typeof value?.showDate === "boolean" ? value.showDate : true,
    };
  } catch {
    return { ...defaultInterfacePreferences };
  }
}
export default function useInterfacePreferences(profile) {
  const [saved, setSaved] = useState(null);
  const preferences = useMemo(
    () =>
      saved && saved.profile === profile
        ? saved.value
        : readPreferences(profile),
    [profile, saved],
  );
  const [storageError, setStorageError] = useState("");
  function updatePreferences(value) {
    setSaved({ profile, value });
    try {
      localStorage.setItem("hug-interface-" + profile, JSON.stringify(value));
      setStorageError("");
    } catch {
      setStorageError(
        "Les réglages sont appliqués, mais ce navigateur ne permet pas de les mémoriser.",
      );
    }
  }
  return { preferences, updatePreferences, storageError };
}
