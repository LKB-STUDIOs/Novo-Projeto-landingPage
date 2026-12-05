import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans";
import "./estilo.css";
import { App } from "./App";
import { Provedor } from "./lib/store";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Provedor>
      <App />
    </Provedor>
  </StrictMode>,
);
