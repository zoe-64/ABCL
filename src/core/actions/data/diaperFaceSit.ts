import type { DeclarativeAction } from "../../actionSchema";

export const diaperFaceSit = {
  tag: "diaper-face-sit",
  activity: { name: "Sits with Diaper on Face", targets: [{ mode: "others", group: "ItemNose" }], maxProgress: 0 },
  prerequisites: { silent: ["isABCL", "isSelfDiapered"], printable: ["isRestrained"] },
  onRequestToOther: [{ do: "arousal", amount: 5, zone: "ItemButt" }],
  steps: [
    {
      do: "message",
      kind: "template",
      type: "playerActivity",
      other: "%OPP_NAME% sits with %OPP_POSSESSIVE% diapered butt on %NAME%'s face.",
    },
    { do: "stat", stat: "MentalRegression", add: 0.03, scaleByRegressionModifier: true },
    { do: "arousal", amount: 8, zone: "ItemNose" },
    {
      do: "expressions",
      list: [
        { group: "Blush", expression: "ShortBreath", timer: 30 },
        { group: "Eyebrows", expression: "Soft", timer: 30 },
        { group: "Eyes", expression: "Dizzy", timer: 30 },
      ],
    },
  ],
} as const satisfies DeclarativeAction;
