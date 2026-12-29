import type { DeclarativeAction } from "../../actionSchema";

export const suckPacifier = {
  tag: "suck-pacifier",
  activity: { name: "Suck Pacifier", targets: [{ mode: "self", group: "ItemMouth" }], maxProgress: 0 },
  prerequisites: { silent: ["isABCL", "hasPacifier"] },
  steps: [
    { do: "message", kind: "grammar", key: "pacifier-suck-self", type: "suckPacifier", sendToTarget: false },
    { do: "expressions", list: [{ group: "Mouth", expression: "Happy", timer: 8 }] },
    { do: "stat", stat: "MentalRegression", add: 0.01, scaleByRegressionModifier: true },
  ],
  command: { tag: "suck-pacifier", description: " Sucks on your pacifier.", target: "self" },
} as const satisfies DeclarativeAction;
