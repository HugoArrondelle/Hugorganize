import React from "react";
import {
  ChevronRight,
  CalendarDays,
  Bell,
  Menu,
  PanelLeft,
  Settings,
} from "lucide-react";
import { fmt, parse } from "../tasks";
export default function Header({
  title,
  late,
  pop,
  setPop,
  setMobile,
  edit,
  openSettings,
  showDate = true,
}) {
  return (
    <header>
      <button
        className="hamb"
        aria-label="Navigation"
        onClick={() => setMobile(true)}
      >
        <Menu size={21} />
      </button>
      <div className="crumb">
        <PanelLeft size={16} />
        <span>Espace de travail</span>
        <ChevronRight size={13} />
        <b>{title}</b>
      </div>
      <div className="header-end">
        {showDate && (
          <span className="top-date">
            <CalendarDays size={15} />
            {fmt(new Date(), {
              weekday: "short",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>
        )}
        <button
          aria-label="Notifications"
          className="bell"
          onClick={() => setPop(pop ? "" : "alerts")}
        >
          <Bell size={19} />
          {late.length > 0 && <i />}
        </button>
        <button
          className="settings-trigger"
          aria-label="Paramètres de l’application"
          title="Paramètres"
          aria-haspopup="dialog"
          onClick={openSettings}
        >
          <Settings size={19} aria-hidden="true" />
        </button>
      </div>
      {pop && (
        <div className="popover">
          <b>Notifications</b>
          {late.length ? (
            late.map((t) => (
              <button
                className="task-overdue"
                key={t.id}
                onClick={() => edit(t)}
              >
                <i className="dot coral" />
                <span>
                  {t.name}
                  <small>
                    En retard depuis le{" "}
                    {fmt(parse(t.date), { day: "numeric", month: "long" })}
                  </small>
                </span>
              </button>
            ))
          ) : (
            <p>Aucun retard.</p>
          )}
        </div>
      )}
    </header>
  );
}
