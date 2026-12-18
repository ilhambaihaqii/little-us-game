import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import { App } from "./App";
import { Toasts } from "./components/Toasts";
import { useAuthStore } from "./stores/authStore";

// Kick off session restore before the first render; RequireAuth shows a loader while "loading".
void useAuthStore.getState().init();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <Toasts />
  </StrictMode>,
);
