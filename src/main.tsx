import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { nasluchujBleduPreloadu } from "./lib/przeladowaniePoWdrozeniu";

// Po wdrożeniu nowej wersji: brakujący stary plik JS/CSS = jedno przeładowanie zamiast pustego ekranu
nasluchujBleduPreloadu();

createRoot(document.getElementById("root")!).render(<App />);
