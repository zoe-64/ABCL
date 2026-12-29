import type { DeclarativeAction } from "../../actionSchema";

export const wipePuddle = {
  tag: "wipe-puddle",
  activity: { name: "Wipe Puddle", targets: [{ mode: "any", group: "ItemBoots" }], maxProgress: 0, image: null },
  prerequisites: { silent: ["isABCL", "hasPuddle"], printable: ["isRestrained"] },
  steps: [
    { do: "stat", stat: "PuddleSize", set: 0 },
    { do: "hook", name: "syncData" },
    {
      do: "message",
      kind: "template",
      type: "wipePuddle",
      self: "%NAME% wipes %POSSESSIVE% puddle of pee.",
      other: "%OPP_NAME% wipes %NAME%'s puddle of pee.",
    },
  ],
  command: { tag: "wipe-puddle", description: " [MemberNumber|Name|Nickname]: Wipes a puddle of pee.", target: "argument" },
} as const satisfies DeclarativeAction;
