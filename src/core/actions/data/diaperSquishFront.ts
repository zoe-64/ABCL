import type { DeclarativeAction } from "../../actionSchema";

export const diaperSquishFront = {
  tag: "diaper-squish-front",
  activity: { name: "Diaper Squish Crotch", targets: [{ mode: "any", group: "ItemVulva" }], maxProgress: 0 },
  prerequisites: { silent: ["isABCL", "isDiapered"], printable: ["isRestrained"] },
  steps: [
    {
      do: "message",
      kind: "template",
      type: "playerActivity",
      self: "%NAME% presses into the front of %POSSESSIVE% {diaperVerb} diaper, blushing as %PRONOUN% squishes %POSSESSIVE% padding.",
      other:
        "%OPP_NAME% presses %OPP_POSSESSIVE% hand into %NAME%'s diaper, giggling as %OPP_PRONOUN% squishes the {diaperVerb} padding between %POSSESSIVE% legs.",
    },
  ],
} as const satisfies DeclarativeAction;
