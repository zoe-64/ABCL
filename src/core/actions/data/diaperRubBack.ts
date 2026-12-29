import type { DeclarativeAction } from "../../actionSchema";

export const diaperRubBack = {
  tag: "diaper-rub-back",
  activity: { name: "Diaper Rub Bottom", targets: [{ mode: "any", group: "ItemButt" }], maxProgress: 0 },
  prerequisites: { silent: ["isABCL", "isDiapered"], printable: ["isRestrained"] },
  steps: [
    {
      do: "message",
      kind: "template",
      type: "playerActivity",
      self: "%NAME% blushes as %PRONOUN% rubs %POSSESSIVE% {diaperVerb} diapered butt with both hands, breath hitching at the soft {diaperSound} under %POSSESSIVE% hands.",
      other: "%OPP_NAME% runs %OPP_POSSESSIVE% hand over %NAME%'s {diaperVerb} diapered butt, rubbing affectionate circles into the padding.",
    },
    { do: "arousal", amount: 5, zone: "ItemButt" },
    { do: "incontinenceAccident", kind: "soil" },
  ],
} as const satisfies DeclarativeAction;
