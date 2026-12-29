import type { DeclarativeAction } from "../../actionSchema";

export const suckThumb = {
  tag: "suck-thumb",
  activity: { name: "Suck Thumb", targets: [{ mode: "self", group: "ItemMouth" }], maxProgress: 0 },
  prerequisites: { silent: ["isABCL"], printable: ["isRestrained", "isMouthNotBlocked"] },
  steps: [
    { do: "message", kind: "grammar", key: "thumb-suck-self", type: "suckThumb", sendToTarget: false },
    { do: "expressions", list: [{ group: "Mouth", expression: "Happy", timer: 8 }] },
    { do: "stat", stat: "MentalRegression", add: 0.01, scaleByRegressionModifier: true },
  ],
  command: { tag: "suck-thumb", description: " Sucks on your thumb.", target: "self" },
} as const satisfies DeclarativeAction;
