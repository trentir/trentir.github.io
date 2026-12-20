import type { GameEvent } from "../game/types";
import { useState } from "react";

export function ReadingLine({text, translation, kind}: {text: string; translation: string; kind: GameEvent["kind"]}) {
  const [open, setOpen] = useState(false);
  if (kind === "everyday") return translation;
  if (text === translation) return text;
  return <>
    <span lang="ru">{translation}</span>{" "}
    <button type="button" className="reading-toggle" aria-expanded={open}
      onClick={() => setOpen(!open)}>{open ? "Скрыть английский" : "На английском"}</button>
    {open && <span className="reading-translation" lang="en">{text}</span>}
  </>;
}
