import type { Axis, Finding, Review } from "../engine/engine.ts";

const HEADINGS: Record<Axis, string> = {
  bugs: "Bugs",
  standards: "Standards",
  security: "Security",
  spec: "Spec",
};

export function reviewBody({ axes }: Review): string {
  return axes
    .map(({ axis, reviewed, findings }) => {
      const lines = findings.map(findingLine);
      if (!reviewed) lines.unshift("Not reviewed.");
      else if (findings.length === 0) lines.push("No findings.");
      return `## ${HEADINGS[axis]}\n\n${lines.join("\n")}`;
    })
    .join("\n\n");
}

function findingLine({ blocker, title, text, place }: Finding): string {
  const line = place?.line === undefined ? "" : `:${place.line}`;
  const at = place ? ` (\`${place.path}${line}\`)` : "";
  return `- ${blocker ? "" : "Optional: "}${title}${at}. ${text}`;
}

export function checkTitle({ axes }: Review): string {
  const blockers = axes.flatMap(({ findings }) => findings.filter(({ blocker }) => blocker)).length;
  const missing = axes.filter(({ reviewed }) => !reviewed).map(({ axis }) => HEADINGS[axis]);
  const parts = [
    ...(blockers > 0 ? [`${blockers} to fix before merging`] : []),
    ...(missing.length > 0 ? [`Not reviewed: ${missing.join(", ")}`] : []),
  ];
  return parts.join(". ") || "Nothing blocks";
}
