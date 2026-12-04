import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import DesktopResume from "./DesktopResume";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DesktopResume />
  </StrictMode>,
);
