import type { DeclarativeAction } from "../../actionSchema";

export const diaperRubFront = {
  tag: "diaper-rub-front",
  activity: { name: "Diaper Rub", targets: [{ mode: "any", group: "ItemVulva" }], maxProgress: 0 },
  prerequisites: { silent: ["isABCL", "isDiapered"], printable: ["isRestrained"] },
  steps: [
    {
      do: "message",
      kind: "template",
      type: "playerActivity",
      self: "%NAME% blushes as %PRONOUN% rubs circles over the front of %POSSESSIVE% {diaperVerb} diaper, biting %POSSESSIVE% lip as %PRONOUN% grinds down into %POSSESSIVE% own hand.",
      other:
        "%OPP_NAME% rubs up and down %NAME%'s diaper, %OPP_POSSESSIVE% fingers pressing into the {diaperVerb} padding over the front and between %POSSESSIVE% legs.",
    },
    { do: "arousal", amount: 10, zone: "ItemVulva" },
    { do: "incontinenceAccident", kind: "wet" },
  ],
} as const satisfies DeclarativeAction;
