import {lifeDialogue} from "../game/life-dialogues";
import {JobOffers,scenesFor} from "./JobOffers";
import {SceneIntro,ReplySounds} from "./LearningFeedback";
import { PackMenu, usePackSelection } from "./PackMenu";
import { PackPreview } from "./PackPreview";
import { decisionStory,storyResult } from "../game/decision-story";
import { DecisionReply } from "./DecisionReply";
import { Lesson, LessonSummary, StoryTags } from "./Lesson";
import { attachPack, lessonText, packTitle } from "../game/lesson-pack";
import { answerLesson } from "../game/engine";
import { ReadingLine } from "./ReadingPractice";

import { Sprout, UserRound, UsersRound } from "lucide-react";
import { phoneTabsCopy, type PhoneTab } from "../lib/phone-tabs-copy";
import {hobbyDisplayKey} from '../game/physical-hobbies';
import{isPhysicalEquipmentDecision}from'../game/physical-decisions';
import{physicalAccess,physicalEnvironment}from'../game/physical-access';
import {MajorChoiceDetails} from './MajorChoiceDetails';
import {GraduateStudyNotice} from './GraduateStudyNotice';
import {physicalCountry} from '../game/physical-residence';
import {createNewGame} from '../game/new-game';
import {newFocusOptions,selectNewFocus} from '../game/school-focus';
import { BirthDraw } from "./BirthDraw";
import { createBirthTicket } from "../lib/birth-journey";
import {qualificationLabel} from '../lib/qualification-label';
import { archiveCopy } from "../lib/archive-copy";
import { planArchiveRemoval } from "../lib/archive-management";
import { playbackElapsed, stopsFastForward, setAutomaticChoices, setPlayback } from "../game/playback";
import { householdPartners } from "../game/descendants";
import { readSessionPreference } from "../lib/session-preferences";
import { FamilyDescendants } from "./FamilyDescendants";
import { exportBackup, importBackup } from "../lib/transfer";
import { calmMusic, lifeCueFor, type LifeCue } from "../lib/calm-music";
import { LifeSceneBanner } from "./LifeSceneBanner";
import { Healthcare } from "./Healthcare";
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import {
  Moon,
  Sun,
  Play,
  Pause,
  ChevronRight,
  Download,
  Upload,
  X,
  Music,
  Settings2,
  ArrowUpRight,
} from "lucide-react";
import { translator, type Locale } from "../lib/i18n";
import { Portrait, Scene } from "./Visuals";
import {
  getCountryById,
  isRussianRegion,
  countryName,
} from "../game/countries";
import {
  DEFAULT_SETTINGS,
  ALLOCATIONS,
  availableFocuses,
  advanceYear,
  makeChoice,
  setFocus,
  spend,
  invest,
  addReflection,
} from "../game/engine";
import {
  readLocalSave,
  writeLocalSave,
  SaveConflict,
} from "../lib/persistence";
import { enableOffline } from "../lib/offline";
import { encodeSave, decodeSave, MAX_PAST_LIVES } from "../game/storage";
import type { Life, Settings, Choice } from "../game/types";
import {
  LifeDetails,
  Budget,
  LifeActions,
} from "./GameDetails";
import { downloadFile } from "../lib/keepsakes";
import { defaultMoneyRegion } from "../lib/money-display";
import { ConsequenceCard, ChapterCard, StatDelta, ChoiceJournal, choiceLabel } from "./GameFeedback";
import { chapterCrossed, describeConsequence, openingTempo, readJournal, recordChoice, type Consequence } from "../lib/game-feedback";
const ArchiveManager = lazy(() => import("./ArchiveManager").then(m => ({ default: m.ArchiveManager })));
type T = ReturnType<typeof translator>;
const SOLO_DURATION = 60;
const MONEY_DECISIONS = /^decision\.(apprenticeship|business|children|college|debt|dreamJob|education|job|migration|relocation|returnWork|nightSchool|opportunity|risky|upperSecondary|academicAfterUniversity|academicPhd|studyDestination|studyDomestic|universityRetake|pet|physicalAid|divorce|marriage|militaryRetirement|care|secondWife|schoolWithdrawal\.(money|work))$/;
function Modal({
  title,
  children,
  onClose,
  closeLabel,
  canClose = true,
  backdropCloses = true,
  headerActions,
}: {
  title: string;
  closeLabel: string;
  children: ReactNode;
  onClose: () => void;
  canClose?: boolean;
  /** Decisions ignore stray taps outside the dialog; the close button still sets them aside. */
  backdropCloses?: boolean;
  headerActions?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={headingId}
      onCancel={(event) => { if (!canClose) event.preventDefault(); else onClose(); }}
      onClick={(e) => {
        if (canClose && backdropCloses && e.target === e.currentTarget) onClose();
      }}
    >
      <header>
        <span id={headingId}>{title}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {headerActions}
          <button className="icon-button" disabled={!canClose} onClick={onClose} aria-label={closeLabel}>
            <X size={20} />
          </button>
        </div>
      </header>
      <div className="modal-body"><Suspense fallback={<p className="modal-loading" aria-busy="true">…</p>}>{children}</Suspense></div>
    </dialog>
  );
}
function Segments<TValue extends string | number>({
  label,
  value,
  values,
  onChange,
}: {
  label: string;
  value: TValue;
  values: [TValue, string][];
  onChange: (v: TValue) => void;
}) {
  return (
    <fieldset className="setting">
      <legend>{label}</legend>
      <div className="segments" role="group" aria-label={label}>
        {values.map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
          >
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
const russianGeographyCopy = new Map([
  ["activity.migration", "Подумать о переезде в другой регион"],
  ["decision.migration", "Появилась возможность переехать в другой регион. Поедешь с семьёй, самостоятельно или останешься?"],
  ["event.migration", "Ты переезжаешь в другой регион. Теперь нужно найти работу и устроиться на новом месте."],
  ["decision.descendantMigration", "{name} хочет переехать с семьёй. Регион: {country}. Поможешь?"],
  ["event.descendantMigration", "{name} переезжает с семьёй. Регион: {country}. Твоя помощь: {amount}."],
  ["family.migrated", "Переезд в другой регион в {year} году"],
  ["country", "Регион"],
  ["bornIn", "Регион рождения: {country}"],
  ["sceneHome", "Дом. Регион: {country}"],
]);

export function GameApp({ locale }: { locale: Locale }) {
  const [life, setLife] = useState<Life | null>(null);
  const [past, setPast] = useState<Life[]>([]);
  const [view, setView] = useState<"home" | "draw" | "birth" | "game" | "ending">("home");
  const russianLife = !!life && isRussianRegion(life.country.id);
  const moneyRegion = russianLife ? "RUB" : defaultMoneyRegion(locale);
  const geographyCopy = russianLife && locale === "ru" ? russianGeographyCopy : undefined;
  const t = useMemo(() => translator(locale, moneyRegion, geographyCopy), [locale, moneyRegion, geographyCopy]);
  useEffect(() => {
    if (view !== "birth") return;
    const timer = window.setTimeout(() => setView("game"), 4000);
    return () => window.clearTimeout(timer);
  }, [view]);
  const birthAttempt = useRef<{ticket:ReturnType<typeof createBirthTicket<Life>>;settings:Settings;previous:Life|null;selected:boolean}|null>(null);
  const [birthRun,setBirthRun]=useState(0);
  const packs = usePackSelection();
  const {pack} = packs;
  const activePack = life?.lessons?.pack;
  const reading = useMemo(() => translator("en", moneyRegion,
    new Map(activePack?.adaptations?.map(a => [a.key, a.en]))), [moneyRegion, activePack]);
  const lessonOpen = !!life?.lessons?.pending;
  const trackTranslation = (id: string) => setLife(current => {
    const log = current?.lessons;
    if (!current || !log || log.translations.includes(id)) return current;
    return {...current, lessons:{...log, translations:[...log.translations,id].slice(-1500)}};
  });
  const [translatedDecision, setTranslatedDecision] = useState<Life["pendingDecision"]>(null);
  const healthDecision = life?.pendingDecision?.key.startsWith("decision.health");
  const neonatalDecision = life?.pendingDecision?.key === "decision.healthNeonatal";
  const healthPatient = life && healthDecision ? life.healthcare.episodes.find(
    episode => episode.id === life.healthcare.activeEpisodeId
  ) : undefined;
  const healthRussian = locale === "ru" && healthDecision;
  const languageSwitched = !!translatedDecision && translatedDecision === life?.pendingDecision;
  const showTranslation = healthRussian ? !languageSwitched : languageSwitched;
  const decisionText = showTranslation ? t : reading;
  const dialogue = life?.lessons?.pack.id==="exemplars" && locale==="ru" ? lifeDialogue(life,reading,t) : undefined;
  const story = dialogue ?? (packs.selection.stories && life && locale==="ru" ? decisionStory(life,reading,t) : undefined);
  const jobs = !dialogue && story?.kind==="job" && life ? scenesFor(life) : undefined;
  const [preview,setPreview] = useState<{decision:Life["pendingDecision"]; choice:Choice}>();
  const proposed = story && preview && preview.decision===life?.pendingDecision ? preview.choice : undefined;
  const proposedOffer = proposed && life?.jobOffers.find(item=>item.id===proposed.id);
  const storyLang = showTranslation ? "ru" : "en";
  const currentLocation=life?(getCountryById(physicalCountry(life))??life.country):null;
  const paused = life?.playback?.paused ?? false;
  const speed = life?.playback?.speed ?? 1;
  const setPaused = (value: boolean | ((previous: boolean) => boolean)) => {
    setLife(current => current ? setPlayback(current, {
      paused: typeof value === "function" ? value(current.playback?.paused ?? false) : value,
    }) : current);
  };
  const setSpeed = (value: number) => setLife(current => current ? setPlayback(current, { speed: value }) : current);
  const [consequence, setConsequence] = useState<Consequence | null>(null),
    [chapter, setChapter] = useState<ReturnType<typeof chapterCrossed>>(null);
  const journal = useMemo(() => (life ? readJournal(life.id) : []), [life?.id, life?.events.length, view]);
  const journalByEvent = useMemo(() => new Map(journal.map((entry) => [entry.eventId, entry])), [journal]);
  const shownAge = useRef<number | null>(null);
  const [ready, setReady] = useState(false),
    [fastForward, setFastForward] = useState(false),
    [modal, setModal] = useState(""),
    [aside, setAside] = useState(false),
    [theme, setTheme] = useState("dark"),
    [toast, setToast] = useState(""),
    [music, setMusic] = useState(() => calmMusic.isPlaying()),
    [toolsOpen, setToolsOpen] = useState(false),
    [volume, setVolume] = useState(35),
    [phoneTab, setPhoneTab] = useState<PhoneTab>("life"),
    [selected, setSelected] = useState<Life | null>(null);
  const [fxExpanded, setFxExpanded] = useState<string[]>([]);
  const [saveEnabled, setSaveEnabled] = useState(false),
    [recovery, setRecovery] = useState<string | null>(null);
  const [archiveDeleting, setArchiveDeleting] = useState(false);
  const archiveWrite = useRef(false);
  const removeArchive = async (ids: readonly string[]) => {
    if (!ready || !saveEnabled || archiveWrite.current) throw new Error("Archive is not writable");
    archiveWrite.current = true;
    setArchiveDeleting(true);
    try {
      const next = planArchiveRemoval(life, past, ids);
      await writeLocalSave(encodeSave(next.life, next.past), next.metadata);
      setLife(next.life);
      setPast(next.past);
      setSelected(null);
    } catch (error) {
      if (error instanceof SaveConflict) { setSaveEnabled(false); setPaused(true); }
      throw error;
    } finally {
      archiveWrite.current = false;
      setArchiveDeleting(false);
    }
  };
  // Fixed overlays (choice results, chapter cards) sit just below the sticky game header, whose
  // height changes with its rows (tools open, long names), so it is measured rather than assumed.
  const gameHeaderRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = gameHeaderRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const set = () => document.documentElement.style.setProperty("--game-header-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    set();
    const observer = new ResizeObserver(set);
    observer.observe(el);
    return () => observer.disconnect();
  }, [view, life?.id]);
  // Phones show one part of a living life at a time, chosen from a bottom tab bar.
  const phoneTabsOn = view === "game" && !!life?.alive;
  // The life record is the story players follow; when it is off screen (another tab, or scrolled
  // past) a one-line strip above the tabs shows its newest entry.
  const recordRef = useRef<HTMLElement | null>(null);
  const [recordInView, setRecordInView] = useState(true);
  useEffect(() => {
    const node = recordRef.current;
    if (!phoneTabsOn || !node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setRecordInView(entry.isIntersecting), { rootMargin: "0px 0px -80px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [phoneTabsOn, phoneTab, life?.id]);
  const latestEvent = life?.events[life.events.length - 1];
  const recordStripOn = phoneTabsOn && !recordInView && !!latestEvent;
  useEffect(() => {
    document.documentElement.classList.toggle("record-strip-on", recordStripOn);
    return () => document.documentElement.classList.remove("record-strip-on");
  }, [recordStripOn]);
  useEffect(() => { setPhoneTab("life"); }, [life?.id]);
  useEffect(() => {
    document.documentElement.classList.toggle("phone-tabs-on", phoneTabsOn);
    return () => document.documentElement.classList.remove("phone-tabs-on");
  }, [phoneTabsOn]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [view]);
  useEffect(() => {
    calmMusic.setVolume(volume / 100);
  }, [volume]);
  useEffect(() => {
    void enableOffline().catch(() => {});
  }, []);
  const previousPlaybackLife = useRef<Life | null>(null);
  useEffect(() => {
    const previous = previousPlaybackLife.current;
    previousPlaybackLife.current = life;
    if (fastForward && (view !== "game" || !!modal || !life || (previous && stopsFastForward(previous, life))))
      setFastForward(false);
  }, [life, view, modal, fastForward]);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void (async () => {
      try {
        const raw = await readLocalSave();
        setRecovery(raw);
        if (raw) {
          const saved = decodeSave(raw);
          setLife(saved.life ? manualPlayback(saved.life) : null);
          setPast(saved.past);
          const previousView = readSessionPreference("1in8bn-view");
          if (
            saved.life &&
            ["birth", "game", "ending"].includes(previousView ?? "")
          )
            setView(
              saved.life.alive
                ? previousView === "birth"
                  ? "birth"
                  : "game"
                : "ending",
            );
        }
        // Optional preferences must not disable a successfully restored game save.
        try {
          setTheme(localStorage.getItem("1in8bn-theme") || "dark");
        } catch { /* Keep default preferences when storage is denied or malformed. */ }
        setSaveEnabled(true);
        setRecovery(null);
      } catch {
        setToast(t("importError"));
      }
      setReady(true);
    })();
  }, []);
  useEffect(() => {
    if (ready)
      try {
        if(view !== "draw") sessionStorage.setItem("1in8bn-view", view);
        else if(birthAttempt.current?.selected) sessionStorage.setItem("1in8bn-view", "birth");
      } catch {}
  }, [ready, view, life?.id]);
  useEffect(() => {
    if (!ready || !saveEnabled) return;
    try {
      void writeLocalSave(encodeSave(life, past)).catch((error) => {
        if (error instanceof SaveConflict) {
          setSaveEnabled(false);
          setPaused(true);
          setToast(t("ui.saveConflict"));
        } else setToast(t("storageError"));
      });
    } catch {
      setToast(t("storageError"));
    }
  }, [life, past, ready, saveEnabled]);
  useEffect(() => {
    if (!life || lessonOpen || view !== "game" || paused || modal || !life.alive) return;
    let lastTick = performance.now();
    const id = setInterval(
      () => {
        const now = performance.now();
        const elapsed = playbackElapsed(now - lastTick, SOLO_DURATION, speed, fastForward);
        lastTick = now;
        if (document.hidden) return;
        setLife((l) => {
          if (!l) return l;
          if (l.pendingDecision) return l;
          return advanceYear(l, elapsed * openingTempo(l, fastForward));
        });
      },
      250,
    );
    return () => clearInterval(id);
  }, [
    view,
    paused,
    lessonOpen,
    speed,
    fastForward,
    modal,
    life?.alive,
  ]);
  useEffect(() => {
    if (life && !life.alive && view === "game") {

      setView("ending");
      setPast((p) =>
        [life, ...p.filter((l) => l.id !== life.id)].slice(0, MAX_PAST_LIVES),
      );
    }
  }, [life, view]);
  const reflectionPending = life?.pendingDecision?.type === "reflection";
  useEffect(() => {
    if (view === "game" && reflectionPending) {
      setLife(current => current?.pendingDecision?.type === "reflection" ? addReflection(current, "") : current);
    }
  }, [view, reflectionPending, life?.pendingDecision?.id]);
  // One player for the home page, the game header and scenes, so every music button shows its real state.
  useEffect(() => calmMusic.subscribe(setMusic), []);
  useEffect(() => {
    if (life?.age !== undefined) {
      calmMusic.setStage(life.age);
    }
  }, [life?.age]);
  // Turning points get a short musical cue; a year with several plays the weightiest one.
  // Tracked by the last event seen, not the count: the record is capped, so long lives stop growing.
  const cuedEvents = useRef<{ life: string; last: string }>({ life: "", last: "" });
  const lastEventId = life?.events[life.events.length - 1]?.id ?? "";
  useEffect(() => {
    if (!life) return;
    const seen = cuedEvents.current;
    cuedEvents.current = { life: life.id, last: lastEventId };
    if (seen.life !== life.id || seen.last === lastEventId) return;
    let from = life.events.length - 1;
    while (from >= 0 && life.events[from].id !== seen.last) from--;
    if (from < 0) return;
    const order: LifeCue[] = ["loss", "wedding", "birth", "milestone"];
    const cues = life.events.slice(from + 1).map((e) => lifeCueFor(e.key)).filter((c): c is LifeCue => !!c);
    const cue = order.find((c) => cues.includes(c));
    if (cue) calmMusic.cue(cue);
  }, [life?.id, lastEventId]);
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("1in8bn-theme", next);
    } catch {}
  };
  const begin = () => {
    if(birthAttempt.current)return;

    const snapshot: Settings = { ...DEFAULT_SETTINGS, era: "today", duration: SOLO_DURATION, geography: "russia" };
    birthAttempt.current={ticket:createBirthTicket(()=>createNewGame(snapshot)),settings:snapshot,previous:life,selected:false};
    setBirthRun(run=>run+1);
    setView("draw");
    window.scrollTo(0,0);
  };
  const selectBirth = () => {
    const attempt=birthAttempt.current;
    if(!attempt)throw Error("No birth in progress");
    const born=attempt.ticket.select();
    if(!attempt.selected){
      attempt.selected=true;
      setSaveEnabled(true);setRecovery(null);
      if(attempt.previous){
        setPast(p=>[attempt.previous!,...p.filter(x=>x.id!==attempt.previous!.id)].slice(0,MAX_PAST_LIVES));
      }

      setLife(setPlayback(manualPlayback(pack ? attachPack(born,pack) : born), { speed, paused: false }));
      setAside(false);
    }
    return born.country;
  };
  const enterBirth = () => {birthAttempt.current=null;setView("birth");window.scrollTo(0,0);};
  // Starting over archives the life in progress, so a returning player confirms it first.
  const beginFresh = () => {
    if (life?.alive && !window.confirm(t("confirmNew"))) return;
    begin();
  };
  const resume = () => {
    if (!life?.alive) return;

    if (life.alive) setView(life.age === 0 ? "birth" : "game");
  };
  /** Applies a decision and shows the player what it changed. */
  const choose = (choice: Choice, jobResult?:string) => {
    if (!life?.pendingDecision) return;
    if (story && !jobResult && !proposed) {
      setPreview({decision:life.pendingDecision,choice});
      return;
    }
    if (story && !jobResult && proposed !== choice) return;
    setPreview(undefined);
    const before = life, after = makeChoice(life, choice.id);
    const feedback=describeConsequence(before,after,choice);
    if(jobResult && after.decisions.includes(before.pendingDecision!.id)){
      feedback.summary=jobResult;
      // Preserve the quoted amount until conversion to the player's currency.
      feedback.income=after.stats.annualIncome-before.stats.annualIncome;
    } else if(story) feedback.summary=storyResult(before,after,choice.id);
    setConsequence(feedback);
    recordChoice(before, after, choice);

    change((l) => (l === before ? after : makeChoice(l, choice.id)));
  };
  // Chapter cards and quiet-stretch hints follow the life's age while it is being played.
  useEffect(() => {
    if (!life || view !== "game") { shownAge.current = life?.age ?? null; return; }
    const previous = shownAge.current;
    shownAge.current = life.age;
    if (previous === null) return;
    const crossed = chapterCrossed(previous, life.age);
    if (crossed) { setChapter(crossed);  }
  }, [life?.age, view]);
  const bornAgain = () => begin();



  const jump = () => {
    if (!life?.alive || life.pendingDecision) return;

    setFastForward((active) => !active);
    setPaused(false);
    setAside(false);
  };
  const selectSpeed = (value: number) => {
    setSpeed(value);
    setFastForward(false);
    setPaused(false);
  };
  const change = (fn: (l: Life) => Life) => setLife((l) => (l ? fn(l) : l));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const node = e.target as HTMLElement;
      if (
        node.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(node.tagName) ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      // The archive transaction owns the current life until it commits or fails.
      // In particular, '?' must not replace the locked dialog and reopen play.
      if (archiveWrite.current) return;
      if (lessonOpen) return;
      if (e.key === "?") {
        e.preventDefault();
        setModal((m) => (m === "shortcuts" ? "" : "shortcuts"));
        return;
      }
      if (modal || view === "draw") return;
      if (view === "game" && life?.pendingDecision && !lessonOpen && !aside) {
        if(jobs)return;
        const n = Number(e.key);
        const choice = life.pendingDecision.choices[n - 1];
        if (choice && life.pendingDecision.type === "choice") {
          e.preventDefault();
          if (!proposed) choose(choice);
        }
        return;
      }
      if (view === "game") {
        if (e.code === "Space") {
          e.preventDefault();
          setPaused((p) => !p);
        }
        if (["1", "2", "4", "8"].includes(e.key)) selectSpeed(Number(e.key));
        if (e.key.toLowerCase() === "n") jump();
        if (e.key.toLowerCase() === "m") calmMusic.toggle();
      }
      if (e.key.toLowerCase() === "i") setView("home");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, view, life, aside, proposed, !!jobs]);
  const foot = (
    <footer>
      <button onClick={() => setModal("settings")}>Настройки</button>
      <a href="/THIRD_PARTY_NOTICES.txt">{t("feature.license")}</a>
    </footer>
  );
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            if (f.size > 10_000_000) throw Error();
            const data = importBackup(await f.text());
            const imported = data.life ? manualPlayback(data.life) : null;
            await writeLocalSave(encodeSave(imported, data.past), data.metadata);
            setLife(imported);
            setPast(data.past);
            setSaveEnabled(true);
            setRecovery(null);
            setView("home");
            setModal("");
            setToast(t("imported"));
          } catch(error) {
            if(error instanceof SaveConflict){setSaveEnabled(false);setPaused(true);setToast(t("ui.saveConflict"));}
            else setToast(t("importError"));
          }
          e.target.value = "";
        }}
      />
      {view === "home" ? (
        <>
          <main className="wrap home">
            <section className="hero solo-hero">
              <div>
                <h1>Languagochi</h1>
                <p className="intro">Учи английский, пока твой герой строит свою жизнь.</p>
                <div className="home-mode-actions">
                  {life?.alive && <button className="hero-resume-btn" onClick={resume}>
                    <span className="hero-resume-text">
                      <b>{t("resume")}</b>
                      <span className="hero-resume-name">{life.name}, {life.age}</span>
                    </span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>}
                  <button className="solo-entry" disabled={!ready} onClick={beginFresh}>
                    Начать новую жизнь <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
                <PackMenu state={packs} preview={mode=>setModal("preview-"+mode)}/>
              </div>
            </section>
            {past.length > 0 && <section className="past-section">
              <div className="section-heading">
                <h2>{t("pastLives")}</h2>
                <button disabled={!ready || !saveEnabled} onClick={() => setModal("archive")}>
                  {archiveCopy[locale].title}
                </button>
              </div>
                <div className="life-shelf">
                  {past.map((l) => (
                    <button
                      className="life-book"
                      key={l.id}
                      onClick={() => {
                        setSelected(l);
                        setModal("lifeRecord");
                      }}
                    >
                      <Portrait regional={l.settings.geography==="russia"} seed={l.seed} age={l.age} sex={l.sex} />
                      <strong>{l.name}</strong>
                      <span>
                        {l.birthYear} — {l.year}
                      </span>
                      <small>
                        {countryName(l.country, locale)}
                        {!l.alive && ` · ${t("years", { n: l.age })}`}
                      </small>
                    </button>
                  ))}
                </div>
            </section>}


          </main>
          {foot}
        </>
      ) : null}
      {view === "draw" && birthAttempt.current && <BirthDraw key={birthRun} locale={locale} weight={birthAttempt.current.settings.weightMode} geography={birthAttempt.current.settings.geography} onSelect={selectBirth} onDone={enterBirth}/>}
      {view === "birth" && life && (
        <main className="birth-page wrap birth-intro">
          <section className="birth-paper birth-paper--reveal" key={life.id}>
              <div className="certificate-heading">
                <Portrait regional={life.settings.geography==="russia"} seed={life.seed} age={0} sex={life.sex} />
                <p className="eyebrow">
                  {t("bornIn", {
                    country: countryName(
                      life.migration?.birthCountry ?? life.country,
                      locale,
                    ),
                  })}
                </p>
                <h1>{life.name}</h1>
                <p>
                  {t("bornOn", { year: life.birthYear })} ·{" "}
                  {(life.migration?.birthCountry ?? life.country).flag}
                </p>
              </div>
          </section>
        </main>
      )}
      {(view === "game" || view === "ending") && life && (
        <>
          <header className="game-header" ref={gameHeaderRef}>
            <button className="brand" type="button" onClick={() => { setPaused(true); setView("home"); }}>
              Languagochi
            </button>
            <div className="age-heading">
              <span>
                {t("age")} <strong>{life.age}</strong>
              </span>
              <small>
                {life.year} · {life.name}
              </small>
            </div>
            <div className="time-controls" data-tools={toolsOpen ? "open" : undefined}>
              {view === "game" && life.alive && (
                <div className="playback-group">
                  <button
                    className="play-toggle"
                    data-paused={paused ? "true" : undefined}
                    onClick={() => setPaused(!paused)}
                    aria-label={t(paused ? "play" : "pause")}
                  >
                    {paused ? <Play size={14} /> : <Pause size={14} />}{" "}
                    {t(paused ? "play" : "pause")}
                  </button>
                  <div className="speed-group" role="group">
                    {[1, 2, 4, 8].map((n) => (
                      <button
                        aria-pressed={!paused && !fastForward && speed === n}
                        key={n}
                        onClick={() => selectSpeed(n)}
                      >
                        {n}×
                      </button>
                    ))}
                  </div>
                  {life.pendingDecision && aside ? (
                    // A dismissed decision pauses the life; the way back stays in the header.
                    <button className="resume-decision" onClick={() => setAside(false)}>
                      {t("returnDecision")} »
                    </button>
                  ) : (
                    <button onClick={jump} aria-pressed={fastForward} disabled={!!life.pendingDecision}>
                      {t("nextDecision")} »
                    </button>
                  )}
                </div>
              )}
              {/* Phones fold the tools behind this toggle so playback controls stay on screen. */}
              <button className="more-tools icon-button" aria-expanded={toolsOpen} aria-label={t("feel.moreControls")} onClick={() => setToolsOpen((open) => !open)}>
                <Settings2 size={16} />
              </button>
              <div className="tool-group">
              <button aria-pressed={music} onClick={() => calmMusic.toggle()}>
                <Music size={14} />
                {t("music")}
              </button>
              {music && (
                <input
                  className="music-volume"
                  type="range"
                  min="0"
                  max="100"
                  value={volume}
                  aria-label={t("ui.volume")}
                  onChange={(e) => setVolume(Number(e.target.value))}
                />
              )}
              </div>
              <button
                className="icon-button"
                onClick={toggleTheme}
                aria-label={t("theme")}
              >
                {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <button
                onClick={() => {
                  setView("home");
                  setPaused(true);
                }}
              >
                {t("exit")}
              </button>
            </div>
          </header>
          {view === "game" && (
            <div className="game-feedback" aria-live="polite">
              <ChapterCard chapter={chapter} t={t} onDone={() => setChapter(null)} />
              <ConsequenceCard consequence={consequence} t={t} onDone={() => setConsequence(null)} />
            </div>
          )}
          {view === "ending" && (
            <section className="ending-banner wrap">
              <LifeSummary life={life} t={t} />
              {life.lessons && <LessonSummary log={life.lessons} />}
              <ChoiceJournal entries={journal} t={t} />
              <ul className="story-preview">
                {life.events.filter(event => event.kind === "milestone").slice(-8).map(event =>
                  <li key={event.id}><ReadingLine kind={event.kind} text={reading(event.key, event.params)} translation={t(event.key, event.params)} /></li>
                )}
              </ul>
              <div className="actions ending-actions">
                <button className="primary" onClick={() => bornAgain()}>
                  {t("again")}
                  <ChevronRight size={18} />
                </button>
              </div>
            </section>
          )}
          {view === "game" && <main className="game-grid wrap" data-tab={phoneTabsOn ? phoneTab : undefined}>
            <aside className="side-me">
              <section className="passport panel">
                <div className="passport-band">
                  {t("identity")}{!russianLife && ` · ${life.country.id}`}
                  <span>{life.birthYear}</span>
                </div>
                <div className="passport-content">
                  <Portrait regional={life.settings.geography==="russia"} seed={life.seed} age={life.age} sex={life.sex} />
                  <h2>{life.name}</h2>
                  <dl>
                    {[
                      ["sex", t(life.sex === "M" ? "male" : "female")],
                      [
                        "birth",
                        `${countryName(life.migration?.birthCountry ?? life.country, locale)} · ${life.birthYear}`,
                      ],
                      [
                        "livesIn",
                        life.academics?.overseasResidence?t("studyResidence",{country:countryName(currentLocation!,locale)}):`${t(life.residence ?? life.stats.birthPlaceType)}, ${countryName(life.country, locale)}`,
                      ],
                      ["religion", t(`religion.${life.stats.religion}`)],
                      ["familyBackground", `${life.stats.incomeQuintile} / 5`],
                      ["education", qualificationLabel(life.stats.education,life.academics,t)],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt>{t(k)}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </section>
              <section className="panel status">
                <h3>
                  {t("status")}
                  <small>0–100</small>
                </h3>
                {(["health", "happiness", "knowledge", "social"] as const).map(
                  (k) => (
                    <div className={`stat stat-${k}`} key={k}>
                      <div>
                        <span>{t(k)}</span>
                        <strong>{Math.round(life.stats[k])}<StatDelta value={life.stats[k]} /></strong>
                      </div>
                      <meter
                        min="0"
                        max="100"
                        value={life.stats[k]}
                        aria-label={t(k)}
                      />
                    </div>
                  ),
                )}
                <details>
                  <summary>{t("statusHelp")}</summary>
                  <p>{t("statusHelpText")}</p>
                </details>
                <div className="money-grid">
                  <div>
                    <small>{t("netWorth")}</small>
                    <strong>{t.money(life.stats.netAssets)}</strong>
                  </div>
                  <div>
                    <small>{t("annualIncome")}</small>
                    <strong>{t.money(life.stats.annualIncome)}</strong>
                  </div>
                </div>
                {life.alive && (
                  <button
                    type="button"
                    className="ghost shopbtn"
                    onClick={() => setModal("finances")}
                    title={t("ui.spendInvest")}
                  >
                    💼 {t("ui.spendInvest")}
                  </button>
                )}
                <Budget life={life} t={t} locale={locale} />
              </section>
            </aside>
            <section className="main-life">
              <Healthcare life={life} t={t} />
              <div className="minibar" id="miniBar" role="group" aria-label={t("status")}>
                <div className="mb-st">
                  <span className="mb-i" title={`${t("health")} ${Math.round(life.stats.health)}`}>
                    <span className="mb-n">{t("health")}</span>
                    <b>{Math.round(life.stats.health)}</b>
                    <span className="mb-b" aria-hidden="true">
                      <i style={{ width: `${Math.min(100, Math.max(0, life.stats.health))}%`, background: "var(--teal)" }} />
                    </span>
                  </span>
                  <span className="mb-i" title={`${t("happiness")} ${Math.round(life.stats.happiness)}`}>
                    <span className="mb-n">{t("happiness")}</span>
                    <b>{Math.round(life.stats.happiness)}</b>
                    <span className="mb-b" aria-hidden="true">
                      <i style={{ width: `${Math.min(100, Math.max(0, life.stats.happiness))}%`, background: "var(--accent)" }} />
                    </span>
                  </span>
                  <span className="mb-i" title={`${t("knowledge")} ${Math.round(life.stats.knowledge)}`}>
                    <span className="mb-n">{t("knowledge")}</span>
                    <b>{Math.round(life.stats.knowledge)}</b>
                    <span className="mb-b" aria-hidden="true">
                      <i style={{ width: `${Math.min(100, Math.max(0, life.stats.knowledge))}%`, background: "#4a7c59" }} />
                    </span>
                  </span>
                  <span className="mb-i" title={`${t("netWorth")} ${t.money(life.stats.netAssets)}`}>
                    <span className="mb-n">{t("netWorth")}</span>
                    <b>{t.money(life.stats.netAssets)}</b>
                  </span>
                </div>
                {life.alive && (
                  <button
                    type="button"
                    className="mb-fo"
                    onClick={() => {
                      const el = document.querySelector(".focus-panel");
                      el?.scrollIntoView({ behavior: "smooth" });
                    }}
                    title={t("focus")}
                  >
                    <span className="mb-fl">{t("focus")}</span>
                    <b>{t(`focus.${life.focus}`)}</b>
                  </button>
                )}
                {life.alive && (
                  <button
                    type="button"
                    className="mb-sh"
                    onClick={() => setModal("finances")}
                    title={t("finances")}
                  >
                    {t("finances")}
                  </button>
                )}
              </div>
              <div className="scene-panel">
                <Scene
                  life={life}
                  label={t("sceneHome", {
                    country: countryName(life.country, locale),
                  })}
                />
                <LifeSceneBanner life={life} locale={locale} t={t} />
              </div>
              {life.alive && (
                <section className="panel focus-panel">
                  <h3>{t("focus")}</h3>
                  <p className="occupation">
                    {t(`job.${life.stats.job}`)} ·{" "}
                    {countryName(currentLocation!, locale)}
                  </p>
                  {life.age < 6 ? (
                    <p className="muted">{t("babyFocus")}</p>
                  ) : (
                    <div className="focus-options">
                      {life.academics?.origin === 'birth' && life.stageFocus ? newFocusOptions(life).map((f) => (
                        <button aria-pressed={life.stageFocus?.selection.current === f} key={f} onClick={() => change(l => selectNewFocus(l,f))}>{t(`stageFocus.${f}`)}</button>
                      )) : availableFocuses(life).map((f) => (
                        <button
                          aria-pressed={life.focus === f}
                          key={f}
                          onClick={() => change((l) => setFocus(l, f))}
                        >
                          {t(`focus.${f}`)}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    className="secondary focus-finances"
                    onClick={() => setModal("finances")}
                  >
                    {t("finances")} <ArrowUpRight size={14} />
                  </button>
                  {life.pendingDecision && aside && (
                    <button className="primary" onClick={() => setAside(false)}>
                      {t("returnDecision")}
                    </button>
                  )}
                </section>
              )}
              <section className="panel record" ref={recordRef}>

                <h3>
                  {t("record")}
                </h3>
                <ol>
                  {[...life.events].reverse().map((e, i, list) => {
                    const isYearHeader = i === 0 || list[i - 1].age !== e.age;
                    const curr = life.history[e.age];
                    const prev = e.age > 0 ? life.history[e.age - 1] : undefined;
                    const fxParts: string[] = [];
                    if (isYearHeader && curr && prev) {
                      const hDiff = Math.round(curr.health - prev.health);
                      const hapDiff = Math.round(curr.happiness - prev.happiness);
                      const kDiff = Math.round(curr.knowledge - prev.knowledge);
                      const sDiff = Math.round(curr.social - prev.social);
                      if (hapDiff !== 0) fxParts.push(`${t("happiness")} ${hapDiff > 0 ? `+${hapDiff}` : hapDiff}`);
                      if (hDiff !== 0) fxParts.push(`${t("health")} ${hDiff > 0 ? `+${hDiff}` : hDiff}`);
                      if (kDiff !== 0) fxParts.push(`${t("knowledge")} ${kDiff > 0 ? `+${kDiff}` : kDiff}`);
                      if (sDiff !== 0) fxParts.push(`${t("social")} ${sDiff > 0 ? `+${sDiff}` : sDiff}`);
                    }
                    const impacts = e.kind === "everyday" ? (["happiness","health","knowledge","social","bond"] as const).flatMap(key => {
                      const delta = e.params["delta_" + key];
                      if (typeof delta !== "number" || !delta) return [];
                      const label = key === "bond" ? (locale === "ru" ? "Близость с партнёром" : "Partner bond") : t(key);
                      const amount = Math.abs(delta).toLocaleString(locale, {maximumFractionDigits: 2});
                      return <span key={key} className={delta > 0 ? "gain" : "loss"}>
                        {label} {delta > 0 ? "+" : "−"}{amount}
                      </span>;
                    }) : [];
                    const hasFx = fxParts.length > 0;
                    const yearLabel = locale === "ru" ? "За год" : t("ui.statEffects");
                    const isFxOpen = fxExpanded.includes(e.id);
                    return (
                      <li
                        key={e.id}
                        className={`event-${e.kind}${isYearHeader ? " age-start" : ""}${hasFx ? " hasfx" : ""}`}
                      >
                        <span className="event-age">
                          {t("age")} {e.age}
                          {hasFx && (
                            <button
                              type="button"
                              className="fxk"
                              aria-expanded={isFxOpen}
                              onClick={() => setFxExpanded(ids => ids.includes(e.id)
                                ? ids.filter(id => id !== e.id) : [...ids, e.id])}
                            >
                              {yearLabel} {isFxOpen ? "▴" : "▾"}
                            </button>
                          )}
                        </span>
                        <div>
                          <span className="event-icon">{e.icon}</span>
                          {e.key === "event.decision" && journalByEvent.get(e.id) ? (
                            <span className="journal-choice">
                              {t("feel.youChose")}: <b>{choiceLabel(journalByEvent.get(e.id)!, t)}</b>
                            </span>
                          ) : (
                            <ReadingLine kind={e.kind} text={lessonText(life,e)?.en ?? reading(e.key, e.params)} translation={lessonText(life,e)?.ru ?? t(e.key, e.params)} />
                          )}
                          {impacts.length > 0 && <span className="record-impact">{impacts}</span>}
                          {e.kind === "everyday" && e.params.noStatChange === 1 && (
                            <span className="record-impact">{locale === "ru" ? "Показатели без изменений" : "No stat change"}</span>
                          )}
                        </div>
                        {hasFx && isFxOpen && <span className="fx">{yearLabel} · {fxParts.join(" · ")}</span>}
                      </li>
                    );
                  })}
                </ol>
              </section>
            </section>
            <aside className="side-world">
              {life.lessons && <>
                <LessonSummary log={life.lessons} />
                <StoryTags log={life.lessons} />
              </>}
              <section className="panel family">
                <h3>{t("family")}</h3>
                <dl>
                  {life.family.parents.map((p, i) => (
                    <div key={p.id}>
                      <dt>{t(i === 0 ? "mother" : "father")}</dt>
                      <dd>
                        {p.name} · {p.age}
                        <small>
                          {t(`job.${p.job}`)}
                          {!p.alive && ` · ${t("died")}`}
                        </small>
                      </dd>
                    </div>
                  ))}
                  {[
                    ["siblings", life.family.siblings],
                    [
                      "partner",
                      householdPartners(life),
                    ],
                  ].map(([key, people]) => (
                    <div key={String(key)}>
                      <dt>{t(String(key))}</dt>
                      <dd>
                        {(people as Life["family"]["siblings"]).length
                          ? (people as Life["family"]["siblings"]).map((p) => (
                              <span key={p.id}>
                                {p.name} · {p.age}
                                {!p.alive ? " †" : ""}
                                <br />
                              </span>
                            ))
                          : "—"}
                      </dd>
                    </div>
                  ))}
                </dl>
                <FamilyDescendants life={life} locale={locale} t={t} />
                <LifeDetails life={life} t={t} />
              </section>
            </aside>
          </main>}
          {recordStripOn && life && latestEvent && (
            <div className="record-strip" aria-live="polite">
              <button
                key={latestEvent.id}
                type="button"
                className="record-strip-text"
                aria-label={t("record")}
                onClick={() => {

                  setPhoneTab("life");
                  setTimeout(() => recordRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 60);
                }}
              >
                <b>{t("age")} {latestEvent.age}</b>
                <span>{latestEvent.key === "event.decision" && journalByEvent.get(latestEvent.id) ? `${t("feel.youChose")}: ${choiceLabel(journalByEvent.get(latestEvent.id)!, t)}` : lessonText(life,latestEvent)?.ru ?? t(latestEvent.key, latestEvent.params)}</span>
              </button>
            </div>
          )}
          {phoneTabsOn && life && (
            <nav className="phone-tabs" aria-label={phoneTabsCopy(locale).nav}>
              {([["life", Sprout], ["me", UserRound], ["family", UsersRound]] as const).map(([id, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={phoneTab === id}
                  onClick={() => {

                    setPhoneTab(id);
                    window.scrollTo({ top: 0 });
                  }}
                >
                  <Icon size={20} aria-hidden="true" />
                  <span>{phoneTabsCopy(locale)[id]}</span>
                </button>
              ))}
            </nav>
          )}
          {foot}
        </>
      )}
      {view === "game" && life?.lessons?.pending && (
        <Modal title={packTitle(life.lessons.pack)} closeLabel="Продолжить задание" canClose={false}
          backdropCloses={false} onClose={()=>{}}>
          <Lesson life={life} stats={life.stats} log={life.lessons} answer={id=>change(current=>answerLesson(current,id))}
            update={patch=>change(current=>({...current,lessons:{...current.lessons!,...patch}}))} />
        </Modal>
      )}
      {life?.pendingDecision && !lessonOpen &&
        view === "game" &&
        !aside &&
        !modal &&
        life.pendingDecision.type === "choice" && (
          <Modal closeLabel={t("close")} backdropCloses={false}
            title={healthPatient ? t(`health.level.${healthPatient.level}`) : `${t("decision")} · ${t("age")} ${life.age}`}
            headerActions={<button type="button" className="decmin" onClick={() => setAside(true)}>{t("setAside")} ▾</button>}
            onClose={() => setAside(true)}
          >
            {!life.pendingDecision.key.startsWith("decision.health") && (
              <div className="decision-scene" aria-hidden="true">
                <Scene life={life} label="" />
              </div>
            )}
            {jobs ? <JobOffers key={life.id+life.pendingDecision.id} life={life} rows={jobs}
              format={amount=>t.money(amount)} commit={choose} shortcuts
              translate={id=>trackTranslation(life.pendingDecision!.id+"-"+id)}/> : <>
            {story ? <SceneIntro key={life.pendingDecision.id} help={story.help} dialogue={story.scene[storyLang]}/> :
              <h2 lang={showTranslation ? locale : "en"}>{decisionText(
                neonatalDecision && healthPatient && healthPatient.patientId !== "self" ? "decision.healthNeonatalChild" : life.pendingDecision.key,
                life.pendingDecision.params
              )}</h2>}
            {story && proposed ? <DecisionReply key={proposed.id} action={proposed.id}
              reply={story.options.get(proposed.id)!}
              details={proposed.id==="academicGraduateAbroad" && typeof proposed.params.amount==="number" ? "Расходы · "+t.money(proposed.params.amount) : proposedOffer ? [t("job."+proposedOffer.job), t.money(proposedOffer.income),
                proposedOffer.terms && t(proposedOffer.terms.formal ? "ui.formalJobOffer" : "ui.informalJobOffer")].filter(Boolean).join(" · ") : undefined}
              cancel={()=>setPreview(undefined)} confirm={()=>choose(proposed)} /> : <>
            {locale === "ru" && (
              <button type="button" className="reading-toggle" aria-pressed={showTranslation}
                onClick={() => { setTranslatedDecision(languageSwitched ? null : life.pendingDecision); if (!showTranslation) trackTranslation("decision-"+life.pendingDecision!.id); }}>
                {healthRussian ? (showTranslation ? "На английском" : "На русском") : (showTranslation ? "Вернуть английский" : "Перевести вопрос и ответы")}
              </button>
            )}
            {life.hobbyState?.offer?.age===life.age && /^hobby(?:-\d+)?$/.test(life.pendingDecision.id) && typeof life.pendingDecision.params.replace==='string' && life.pendingDecision.params.replace && <p>{t("hobby.replace",{hobby:t(hobbyDisplayKey(life,life.pendingDecision.params.replace))})}</p>}
            {life.pendingDecision.key.startsWith("decision.health") && <Healthcare life={life} t={t} decision />}
            {life.pendingDecision.id.includes("migration") &&
              life.migration.offerCountry && (
                <p>{countryName(life.migration.offerCountry, locale)}</p>
              )}
            {life.pendingDecision.type === "choice" && MONEY_DECISIONS.test(life.pendingDecision.key) && (
              // Players set these decisions aside to look up their money; keep it in view instead.
              <p className="decision-money">
                <span>{t("netWorth")} <strong>{t.money(life.stats.netAssets)}</strong></span>
                <span>{t("annualIncome")} <strong>{t.money(life.stats.annualIncome)}</strong></span>
              </p>
            )}
            {isPhysicalEquipmentDecision(life.pendingDecision.id)&&<>
              <p className="muted">{t('physical.equipmentHelp')}</p>
              {physicalAccess(physicalEnvironment(life))<.2&&<p>{t('physical.equipmentLimited')}</p>}
              {!life.pendingDecision.choices.some(c=>c.id==='physicalAidGet')&&<p>{t('physical.equipmentDebitUnavailable')}</p>}
            </>}
              <div className={healthDecision ? "choices decision-choices medical-choices" : "choices decision-choices"}>
                {life.pendingDecision.choices.map((c, i) => (
                  <button
                    key={c.id}
                    onClick={() => choose(c)}
                  >
                    <span>{i + 1}</span>
                    <span className="choice-body">
                      <span className="choice-label" lang={showTranslation ? locale : "en"}>{story?.options.get(c.id)?.[storyLang] ?? decisionText(c.key, (life.pendingDecision?.id.startsWith("job-") || life.pendingDecision?.key.startsWith("decision.health") || life.pendingDecision?.id.startsWith("descendant-") || life.pendingDecision?.id.startsWith("studyDestination-") || c.id === "academicGraduateAbroad") && typeof c.params.amount === "number" ? { ...c.params, amount: t.money(c.params.amount) } : c.params)}</span>
                      {dialogue && c.id==="academicGraduateAbroad" && typeof c.params.amount==="number" && <small>{t.money(c.params.amount)}</small>}
                      {c.id.startsWith("major_") && <MajorChoiceDetails life={life} choice={c.id} t={t} />}
                      {c.id.startsWith("offer") &&
                        life.jobOffers?.[Number(c.id.slice(5))] && (
                          <small>
                            {t(
                              `job.${life.jobOffers[Number(c.id.slice(5))].job}`,
                            )}{" "}
                            ·{" "}
                            {t.money(life.jobOffers[Number(c.id.slice(5))].income)}{life.jobOffers[Number(c.id.slice(5))].terms && <> · {t(life.jobOffers[Number(c.id.slice(5))].terms!.formal ? "ui.formalJobOffer" : "ui.informalJobOffer")}</>}
                          </small>
                        )}
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))}
                <GraduateStudyNotice life={life} t={t} />
              </div></>}</>}
          </Modal>
        )}
      {life?.pendingDecision &&
        aside &&
        view === "game" && (
          <aside className="decpeek" aria-label={t("decision.waitingTitle")}>
            <div className="dp-t">
              <small>{t("decision.waitingTitle")}</small>
              <b>{t(life.pendingDecision.key, life.pendingDecision.params)}</b>
            </div>
            <button className="cta primary" onClick={() => setAside(false)}>
              {t("decision.openAgain")} »
            </button>
          </aside>
        )}
      {modal && (
        <Modal closeLabel={t("close")}
          canClose={!archiveDeleting}
          title={modal.startsWith("preview-") ? "Попробовать тематический набор" : modal === "settings" ? "Настройки" : modal === "archive" ? archiveCopy[locale].title : t(modal === "shortcuts" ? "ui.shortcuts" : modal === "lifeRecord" ? "pastLives" : modal)}
          onClose={() => {
            setModal("");
            setSelected(null);
          }}
        >
          {modal.startsWith("preview-") ? <PackPreview stories={modal==="preview-stories"} examplePack={modal==="preview-exemplars"}/> : modal === "archive" ? <ArchiveManager past={past} active={!!life?.alive} locale={locale} t={t} onRemove={removeArchive} onBackup={() => {
            try { downloadFile("languagochi-lives.json", exportBackup(life, past), "application/json"); }
            catch { setToast(t("storageError")); }
          }} /> : modal === "lifeRecord" && selected ? (
            <>
              <LifeSummary life={selected} t={t} />
              {selected.alive && <button className="primary" onClick={() => {
                if (life?.alive && !window.confirm(t("confirmNew"))) return;
                setPast(previous => [
                  ...(life && life.id !== selected.id ? [life] : []),
                  ...previous.filter(record => record.id !== selected.id && record.id !== life?.id),
                ].slice(0, MAX_PAST_LIVES));
                setLife(manualPlayback(selected));
                setAside(false);
                setModal("");
                setSelected(null);
                setView(selected.age === 0 ? "birth" : "game");
              }}>{t("resume")}</button>}
              {selected.lessons && <LessonSummary log={selected.lessons} />}
              <ChoiceJournal entries={readJournal(selected.id)} t={t} />
              {selected.events.length > 0 && <section className="story-preview">
                {selected.events.map(event => <article key={event.id}>
                  <small>{t("age")} {event.age}</small>
                  <p><ReadingLine kind={event.kind} text={lessonText(selected,event)?.en ?? reading(event.key, event.params)} translation={lessonText(selected,event)?.ru ?? t(event.key, event.params)} /></p>
                </article>)}
              </section>}
            </>
          ) : modal === "shortcuts" ? (
            <table className="shortcuts">
              <tbody>
                {[
                  ["Space", t("pause") + " / " + t("play")],
                  ["1 / 2 / 4 / 8", "1× / 2× / 4× / 8×"],
                  ["N", t("nextDecision")],
                  ["M", t("music")],
                  ["I", t("exit")],
                  ["?", t("ui.shortcuts")],
                ].map(([key, label]) => (
                  <tr key={key}>
                    <td>
                      <kbd>{key}</kbd>
                    </td>
                    <td>{label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : modal === "finances" && life ? (
            <Finance
              life={life}
              t={t}
              onChange={change}
              notify={setToast}
              onDecision={() => {
                setModal("");
                setAside(false);
              }}
            />
          ) : modal === "transfer" ? (
            <>
              <p>{t("confirmImport")}</p>
              <div className="actions">
                <button
                  className="primary"
                  onClick={() =>
                    downloadFile(
                      recovery ? "languagochi-recovery.json" : "languagochi-lives.json",
                      recovery ?? exportBackup(life, past),
                      "application/json",
                    )
                  }
                >
                  <Download size={16} />
                  {t("export")}
                </button>
                <button
                  className="secondary"
                  onClick={() => inputRef.current?.click()}
                >
                  <Upload size={16} />
                  {t("import")}
                </button>
              </div>
            </>
          ) : modal === "settings" ? (
            <div className="actions">
              <ReplySounds/>
              <button onClick={toggleTheme}>{t("theme")}</button>
              <button aria-pressed={music} onClick={() => calmMusic.toggle()}>{t("music")}</button>
              <button onClick={() => setModal("transfer")}>{t("transfer")}</button>
              <button onClick={() => setModal("shortcuts")}>{t("ui.shortcuts")}</button>
            </div>
          ) : null}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          <button onClick={() => setToast("")} aria-label={t("close")}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
function manualPlayback(life: Life): Life {
  const speed = life.playback?.speed ?? 1;
  const manual = setAutomaticChoices(life, false);
  const settings: Settings = { ...manual.settings, duration: SOLO_DURATION };
  return setPlayback({ ...manual, settings }, { speed: Math.min(8, speed) });
}

function LifeSummary({life, t}: {life: Life; t: T}) {
  return <section className="panel">
    <h2>{life.name}</h2>
    <p>{t("years", { n: life.age })} · {life.birthYear}–{life.year}</p>
    {!life.alive && <p>{t("record.causeOfDeath")} · {t(life.cause ?? "cause.age")}</p>}
  </section>;
}

function Finance({
  life,
  t,
  onChange,
  notify,
  onDecision,
}: {
  life: Life;
  t: T;
  onChange: (fn: (l: Life) => Life) => void;
  notify: (s: string) => void;
  onDecision: () => void;
}) {
  const [amount, setAmount] = useState(100);
  return (
    <>
      <div className="money-grid">
        <div>
          <small>{t("savings")}</small>
          <strong>{t.money(life.stats.savings)}</strong>
        </div>
        <div>
          <small>{t("investments")}</small>
          <strong>{t.money(life.stats.investments)}</strong>
        </div>
      </div>
      <p>{t("spendHelp")}</p>
      <label>
        {t("amount")} ({t.moneyLabel})
        <input
          type="number"
          min={t.displayAmount(1)}
          max={t.displayAmount(life.stats.savings)}
          step="any"
          value={Number(t.displayAmount(amount).toFixed(2))}
          onChange={(e) => setAmount(t.baseAmount(Number(e.target.value)))}
        />
      </label>
      <div className="amount-presets">
        {[10, 25, 50].map((share) => (
          <button
            key={share}
            type="button"
            disabled={life.stats.savings < 1}
            aria-pressed={amount === Math.max(1, Math.floor((life.stats.savings * share) / 100))}
            onClick={() => setAmount(Math.max(1, Math.floor((life.stats.savings * share) / 100)))}
          >
            {share}%
          </button>
        ))}
      </div>
      <div className="choices spend-grid">
        {["health", "education", "experiences", "giving", "family"].map((k) => (
          <button
            key={k}
            disabled={life.age < 18 || !life.alive}
            onClick={() => {
              if (
                !Number.isFinite(amount) ||
                amount < 1 ||
                amount > life.stats.savings
              ) {
                notify(t("notEnough"));
                return;
              }
              onChange((l) => spend(l, k, amount));
            }}
          >
            {t(`spend${k[0].toUpperCase() + k.slice(1)}`)}
            <span>{t.money(amount)}</span>
          </button>
        ))}
      </div>
      <div className="allocation-pills">
        <Segments
          label={t("allocation")}
          value={life.allocation}
          values={ALLOCATIONS.map((a) => [a, t(`allocation.${a}`)])}
          onChange={(a) => onChange((l) => invest(l, a))}
        />
      </div>
      <LifeActions
        life={life}
        t={t}
        onChange={onChange}
        onDecision={onDecision}
      />
    </>
  );
}
