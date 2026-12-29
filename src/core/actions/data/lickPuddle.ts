import type { DeclarativeAction } from "../../actionSchema";

export const lickPuddle = {
  tag: "lick-puddle",
  activity: { name: "Lick Puddle", targets: [{ mode: "any", group: "ItemBoots" }], maxProgress: 0 },
  prerequisites: { silent: ["isABCL", "hasPuddle"] },
  steps: [
    {
      do: "message",
      kind: "template",
      type: "lickPuddle",
      self: "%NAME% licks %POSSESSIVE% puddle of pee.",
      other: "%OPP_NAME% licks %NAME%'s puddle of pee.",
    },
    { do: "expressions", list: [{ group: "Fluids", expression: "DroolLow", timer: 20 }] },
    { do: "stat", stat: "PuddleSize", add: -50 },
  ],
  command: { tag: "lick-puddle", description: " [MemberNumber|Name|Nickname]: Licks a puddle of pee.", target: "argument" },
} as const satisfies DeclarativeAction;
