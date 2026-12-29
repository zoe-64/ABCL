import type { HookName } from "./actionBuilder"; // type-only, erased: no runtime cycle
import type { CheckName } from "./actionCheck";
import type { GrammarKey } from "./tracery";

export type VisibleMessageKey = keyof ModSettings["VisibleMessages"];

export type ExpressionSpec = {
  [G in ExpressionGroupName]: { group: G; expression: ExpressionNameMap[G]; timer: number };
}[ExpressionGroupName];

export type MessageStep =
  | {
      do: "message";
      kind: "grammar";
      key: GrammarKey;
      type: VisibleMessageKey;
      sendToTarget?: boolean;
    }
  | {
      do: "message";
      kind: "template";
      self?: string;
      other: string;
      type: VisibleMessageKey;
      sendToTarget?: boolean;
    };

export type NumericStat = "MentalRegression" | "WetnessValue" | "PuddleSize";

export type Step =
  | MessageStep
  | { do: "expressions"; list: readonly ExpressionSpec[] }
  | { do: "stat"; stat: NumericStat; add: number; scaleByRegressionModifier?: boolean }
  | { do: "stat"; stat: NumericStat; set: number }
  | { do: "arousal"; amount: number; zone: AssetGroupItemName; source?: "self" | "actor" }
  | { do: "incontinenceAccident"; kind: "wet" | "soil" }
  | { do: "hook"; name: HookName };

export interface DeclarativeTarget {
  mode: "self" | "others" | "any";
  group: AssetGroupItemName;
  label?: string;
}

export interface DeclarativeAction {
  tag: string;
  activity: {
    name: string;
    targets: readonly DeclarativeTarget[];
    maxProgress: number;
    image?: string | null;
  };
  prerequisites: {
    silent: readonly CheckName[];
    printable?: readonly CheckName[];
  };
  /** Runs on the receiving client or locally when acting on self.*/
  steps: readonly Step[];
  /** Runs on the sender, before dispatching the packet, when the target is someone else. */
  onRequestToOther?: readonly Step[];
  command?: { tag: string; description: string; target: "self" | "argument" };
}
