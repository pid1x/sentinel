import { errorMessage } from "../error-message.ts";

export const AXES = ["bugs", "standards", "security", "spec"] as const;
export type Axis = (typeof AXES)[number];

/** The kinds in rules/spec.md. */
export type SpecKind = "missing" | "wrong" | "not-asked-for";

export type ReviewerFinding = {
  /** Name of the rule the finding rests on. */
  rule: string;
  title: string;
  text: string;
  place?: { path: string; line?: number };
  /** Set on the Spec axis only. */
  kind?: SpecKind;
};

export type ReviewerOutput = {
  /** The reviewer's own statement that it examined its axis. */
  reviewed?: boolean;
  findings: ReviewerFinding[];
};

/** What the engine examines: a checkout that holds both commits. */
export type ReviewRequest = { checkout: string; base: string; head: string };

export type ReviewerTask = ReviewRequest & { axis: Axis };

/** Runs one agent on one axis. */
export type RunReviewer = (task: ReviewerTask) => Promise<ReviewerOutput>;

export type Finding = ReviewerFinding & { blocker: boolean };

export type AxisResult = {
  axis: Axis;
  reviewed: boolean;
  findings: Finding[];
  /** Why the reviewer ended without an output. */
  failure?: string;
};

export type Verdict = "approve" | "comment" | "request-changes";

export type Review = { axes: AxisResult[]; verdict: Verdict };

export async function review(request: ReviewRequest, runReviewer: RunReviewer): Promise<Review> {
  const axes = await Promise.all(AXES.map((axis) => examine({ ...request, axis }, runReviewer)));
  return { axes, verdict: verdictOf(axes) };
}

/** Never rejects, so that `review` ends only when no reviewer uses the checkout any more. */
async function examine(task: ReviewerTask, runReviewer: RunReviewer): Promise<AxisResult> {
  const { axis } = task;
  try {
    const { reviewed, findings } = await runReviewer(task);
    return {
      axis,
      reviewed: reviewed === true,
      findings: findings.map((finding) => ({ ...finding, blocker: isBlocker(axis, finding) })),
    };
  } catch (error) {
    return { axis, reviewed: false, findings: [], failure: errorMessage(error) };
  }
}

/** See docs/adr/0003-the-axis-decides-what-blocks.md. */
function isBlocker(axis: Axis, { kind }: ReviewerFinding): boolean {
  switch (axis) {
    case "bugs":
    case "security":
      return true;
    case "standards":
      return false;
    case "spec":
      return kind !== "not-asked-for";
  }
}

function verdictOf(axes: AxisResult[]): Verdict {
  if (axes.some(({ findings }) => findings.some(({ blocker }) => blocker))) {
    return "request-changes";
  }
  return axes.every(({ reviewed }) => reviewed) ? "approve" : "comment";
}
