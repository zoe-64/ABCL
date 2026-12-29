import type { DeclarativeAction } from "../../actionSchema";

export const diaperFaceRub = {
  tag: "diaper-face-rub",
  activity: { name: "Rub Diaper Against Face", targets: [{ mode: "others", group: "ItemNose" }], maxProgress: 0 },
  prerequisites: { silent: ["isABCL", "isSelfDiapered"], printable: ["isRestrained"] },
  onRequestToOther: [{ do: "arousal", amount: 12, zone: "ItemVulva" }],
  steps: [
    {
      do: "message",
      kind: "template",
      type: "playerActivity",
      other: "%OPP_NAME% rubs %OPP_POSSESSIVE% diaper against %NAME%'s face.",
    },
    { do: "arousal", amount: 8, zone: "ItemVulva", source: "actor" },
    {
      do: "expressions",
      list: [
        { group: "Blush", expression: "Medium", timer: 5 },
        { group: "Eyebrows", expression: "Soft", timer: 10 },
        { group: "Eyes", expression: "Dizzy", timer: 10 },
      ],
    },
    { do: "stat", stat: "MentalRegression", add: 0.02, scaleByRegressionModifier: true },
  ],
} as const satisfies DeclarativeAction;
