import { useState } from "react";

export function ReadingLine({text, translation}: {text: string; translation: string}) {
  const [open, setOpen] = useState(false);
  if (text === translation) return text;
  return <>
    <span lang="ru">{translation}</span>{" "}
    <button type="button" className="reading-toggle" aria-expanded={open}
      onClick={() => setOpen(!open)}>{open ? "Скрыть английский" : "На английском"}</button>
    {open && <span className="reading-translation" lang="en">{text}</span>}
  </>;
}
