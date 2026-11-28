import { createRoot } from "react-dom/client";
import { Altair } from "./Altair";
import "./altair.css";
import "./app-shell.css";
import "./hangar.css";

createRoot(document.getElementById("root")!).render(<Altair />);
