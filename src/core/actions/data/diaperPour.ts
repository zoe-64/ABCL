import type { DeclarativeAction } from "../../actionSchema";

export const diaperPour = {
  tag: "diaper-pour",
  activity: { name: "Pour Water in Diaper", targets: [{ mode: "any", group: "ItemPelvis" }], maxProgress: 50 },
  prerequisites: { silent: ["isABCL", "isDiapered"], printable: ["isRestrained"] },
  steps: [
    {
      do: "message",
      kind: "template",
      type: "playerActivity",
      self: "%NAME% pours water in %POSSESSIVE% diaper.",
      other: "%OPP_NAME% pours water in %NAME%'s diaper.",
    },
    { do: "stat", stat: "WetnessValue", add: 500 },
    { do: "hook", name: "updateDiaperColor" },
    {
      do: "expressions",
      list: [
        { group: "Blush", expression: "Low", timer: 8 },
        { group: "Eyebrows", expression: "Soft", timer: 8 },
        { group: "Eyes", expression: "Surprised", timer: 5 },
        { group: "Eyes", expression: "Daydream", timer: 2 },
      ],
    },
  ],
} as const satisfies DeclarativeAction;
