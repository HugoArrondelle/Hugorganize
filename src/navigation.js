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
} from "lucide-react";
export const nav = [
  ["dashboard", "Tableau de bord", LayoutDashboard],
  ["projects", "Projets", FolderOpen],
  ["allboard", "Tableau global", Columns3],
  ["tasks", "Mes tâches", SquareCheckBig],
  ["meetings", "Réunions quotidiennes", MessagesSquare],
  ["planning", "Pilotage", CalendarDays],
  ["team", "Équipe", Users],
  ["admin", "Catégorie", Tags],
  ["safety", "Données et historique", ShieldCheck],
];

export const settingsIds = ["team", "admin", "safety", "planning"];
