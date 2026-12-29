import {
  LayoutDashboard,
  FolderOpen,
  SquareCheckBig,
  Users,
  ShieldCheck,
  Settings,
  CalendarDays,
  Columns3,
} from "lucide-react";
export const nav = [
  ["dashboard", "Tableau de bord", LayoutDashboard],
  ["projects", "Projets", FolderOpen],
  ["allboard", "Tableau global", Columns3],
  ["tasks", "Mes tâches", SquareCheckBig],
  ["planning", "Pilotage", CalendarDays],
  ["team", "Équipe", Users],
  ["admin", "Administration", Settings],
  ["safety", "Données et historique", ShieldCheck],
];
