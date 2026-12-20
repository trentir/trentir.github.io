import { GameApp } from "./GameApp";

export function gamePageHead() {
  return {
    meta: [
      { title: "Languagochi" },
      { name: "description", content: "Симулятор жизни с английскими событиями, решениями и переводом." },
    ],
  };
}

export function GamePage() {
  return <GameApp locale="ru" />;
}
