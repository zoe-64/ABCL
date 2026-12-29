import type { DeclarativeAction } from "../../actionSchema";

export const diaperSquishBack = {
  tag: "diaper-squish-back",
  activity: { name: "Diaper Squish Bottom", targets: [{ mode: "any", group: "ItemButt" }], maxProgress: 0 },
  prerequisites: { silent: ["isABCL", "isDiapered"], printable: ["isRestrained"] },
  steps: [
    {
      do: "message",
      kind: "template",
      type: "playerActivity",
      self: "%NAME% gives %POSSESSIVE% {diaperVerb} diapered butt a squeeze, blushing a little as it squishes under %POSSESSIVE% hand.",
      other: "%OPP_NAME% gives %NAME%'s diapered butt a teasing squeeze, smiling as %OPP_PRONOUN% squishes and kneads the {diaperVerb} padding.",
    },
  ],
} as const satisfies DeclarativeAction;
