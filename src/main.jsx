import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/dm-sans";
import "../style.css";
import SessionApp from "./components/SessionApp";
createRoot(document.getElementById("root")).render(<SessionApp />);
