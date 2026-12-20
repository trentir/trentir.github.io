import type { Life } from "../game/types";
import { getHealthSummary } from "../game/engine";
import type { translator } from "../lib/i18n";
import { pixelScene, sceneDataUrl } from "../lib/pixel-art";

export function Healthcare({life,t,decision=false}: {
  life: Life;
  t: ReturnType<typeof translator>;
  decision?: boolean;
}) {
  const summary = getHealthSummary(life);
  if (!summary.active && !summary.recovering.length && !summary.conditions.length) return null;
  const episode = summary.active ?? summary.recovering[0];

  if (decision && episode) {
    return (
      <section className="medical-care-card" aria-label={t(`health.level.${episode.level}`)}>
        <img className="care-scene"
          src={sceneDataUrl(pixelScene({
            ...life, age: episode.patientAge, birthYear: life.year - episode.patientAge,
          }, undefined, "hospital"))}
          alt="" width={960} height={540} />
        <div className="medical-care-details">
          <p><strong>{episode.patientName}</strong></p>
          <p>{t(`health.diagnosis.${episode.diagnosis}`)}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="healthcare panel">
      <p className="eyebrow">
        {episode?.level === "icu"
          ? t("health.level.icu")
          : episode?.level === "neonatal"
          ? t("health.level.neonatal")
          : t("feature.healthRecovery")}
      </p>

      {episode && (
        <p>
          <strong>{episode.patientName}</strong> · {t(`health.diagnosis.${episode.diagnosis}`)}
        </p>
      )}

      {summary.recovering.map((e) => (
        <p key={e.id} className="muted">
          {t("feature.recovering", { name: e.patientName })}
        </p>
      ))}

      {summary.conditions.length > 0 && (
        <p>
          {t("feature.ongoingCare", {
            conditions: summary.conditions
              .map((c) => t(`health.condition.${c.diagnosis}`))
              .join(", "),
          })}
        </p>
      )}

      {summary.totalOutOfPocket > 0 && (
        <small>{t("feature.treatmentPaid", {amount: t.money(summary.totalOutOfPocket)})}</small>
      )}
    </section>
  );
}
