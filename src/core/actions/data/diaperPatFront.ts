import type { DeclarativeAction } from "../../actionSchema";

export const diaperPatFront = {
  tag: "diaper-pat-front",
  activity: { name: "Diaper Pat Crotch", targets: [{ mode: "any", group: "ItemVulva" }], maxProgress: 50 },
  prerequisites: { silent: ["isABCL", "isDiapered"], printable: ["isRestrained"] },
  steps: [
    {
      do: "message",
      kind: "template",
      type: "playerActivity",
      self: "%NAME% pats the front of %POSSESSIVE% {diaperVerb} diaper playfully, smiling at the soft {diaperSound}.",
      other: "%OPP_NAME% playfully pats the front of %NAME%'s {diaperVerb} diaper, as the padding {diaperSound} softly.",
    },
    { do: "arousal", amount: 1, zone: "ItemVulva" },
  ],
} as const satisfies DeclarativeAction;
