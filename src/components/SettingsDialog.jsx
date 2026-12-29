import React from "react";
import { Layout, FolderOpen, CalendarDays, RotateCcw } from "lucide-react";
import { nav } from "../navigation";
import { defaultInterfacePreferences } from "../hooks/useInterfacePreferences";
import { ModalFrame } from "./DcrDialog";

function SettingSwitch({ label, description, icon: Icon, checked, onChange }) {
  return (
    <label className="setting-row">
      <span className="setting-icon">
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="setting-label">
        <b>{label}</b>
        {description && <small>{description}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={"Afficher " + label}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
export default function SettingsDialog({
  me,
  preferences,
  updatePreferences,
  storageError,
  close,
}) {
  function toggleMenu(id, visible) {
    updatePreferences({
      ...preferences,
      hiddenMenu: visible
        ? preferences.hiddenMenu.filter((key) => key !== id)
        : [...preferences.hiddenMenu, id],
    });
  }
  return (
    <ModalFrame
      title="Paramètres de l’application"
      className="settings-dialog"
      close={close}
    >
      <p className="muted settings-intro">
        Personnalise ton espace, {me.name}. Les changements sont appliqués
        immédiatement et mémorisés pour ton profil dans ce navigateur.
      </p>
      <section className="settings-section">
        <h3>
          <Layout size={17} aria-hidden="true" /> Menu de gauche
        </h3>
        <p className="muted">
          Choisis les rubriques à afficher. Tu peux les réactiver ici à tout
          moment.
        </p>
        <div className="settings-options">
          {nav
            .filter(
              ([id]) =>
                !["safety", "admin"].includes(id) || me.role === "admin",
            )
            .map(([id, label, Icon]) => (
              <SettingSwitch
                key={id}
                label={label}
                icon={Icon}
                checked={!preferences.hiddenMenu.includes(id)}
                onChange={(visible) => toggleMenu(id, visible)}
              />
            ))}
          <SettingSwitch
            label="Mes projets dans le menu"
            description="La liste des projets sous les rubriques principales"
            icon={FolderOpen}
            checked={preferences.showProjects}
            onChange={(showProjects) =>
              updatePreferences({ ...preferences, showProjects })
            }
          />
        </div>
      </section>
      <section className="settings-section">
        <h3>
          <CalendarDays size={17} aria-hidden="true" /> Barre du haut
        </h3>
        <div className="settings-options">
          <SettingSwitch
            label="La date dans la barre du haut"
            icon={CalendarDays}
            checked={preferences.showDate}
            onChange={(showDate) =>
              updatePreferences({ ...preferences, showDate })
            }
          />
        </div>
      </section>
      {storageError && <p role="alert">{storageError}</p>}
      <div className="settings-footer">
        <button
          className="secondary"
          onClick={() => updatePreferences({ ...defaultInterfacePreferences })}
        >
          <RotateCcw size={15} />
          Réinitialiser l’affichage
        </button>
        <button className="primary" onClick={close}>
          Terminé
        </button>
      </div>
    </ModalFrame>
  );
}
