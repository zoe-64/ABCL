import type { DeclarativeAction } from "../../actionSchema";

export const diaperPatBack = {
  tag: "diaper-pat-back",
  activity: { name: "Diaper Pat Bottom", targets: [{ mode: "any", group: "ItemButt" }], maxProgress: 50 },
  prerequisites: { silent: ["isABCL", "isDiapered"], printable: ["isRestrained"] },
  steps: [
    // Arousal runs before the message, matching the original diaperPatBackFunction.
    { do: "arousal", amount: 1, zone: "ItemButt" },
    {
      do: "message",
      kind: "template",
      type: "playerActivity",
      self: "%NAME% playfully pats %POSSESSIVE% {diaperVerb} diapered butt, enjoying the soft {diaperSound} it makes.",
      other: "%OPP_NAME% gives %NAME%'s diapered butt a playful pat, as the {diaperVerb} diaper {diaperSound} softly.",
    },
  ],
} as const satisfies DeclarativeAction;
