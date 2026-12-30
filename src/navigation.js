import {
  LayoutDashboard,
  FolderOpen,
  SquareCheckBig,
  Users,
  ShieldCheck,
  Tags,
  CalendarDays,
  Columns3,
  MessagesSquare,
  CalendarRange,
} from "lucide-react";
export const nav = [
  ["dashboard", "Tableau de bord", LayoutDashboard],
  ["projects", "Projets", FolderOpen],
  ["allboard", "Tableau global", Columns3],
  ["tasks", "Mes tâches", SquareCheckBig],
  ["meetings", "Réunions quotidiennes", MessagesSquare],
  ["weekly", "Réunion V1", CalendarRange],
  ["planning", "Pilotage", CalendarDays],
  ["team", "Équipe", Users],
  ["admin", "Catégorie", Tags],
  ["safety", "Données et historique", ShieldCheck],
];

export const settingsIds = ["team", "admin", "safety", "planning"];
