// Declarative action data. Files in this folder must contain only `import type` + one exported
// literal `as const satisfies DeclarativeAction` — no runtime imports, functions or computed
// values. Logic belongs in a named hook in src/core/actionBuilder.ts, or the action stays as
// code in src/core/actions/.
//
// Adding an action: one new file here, one line in ACTION_DATA below, and one positional
// entry for it in the `actions` array in src/core/actionLoader.ts.

import { diaperFaceRub } from "./diaperFaceRub";
import { diaperFaceSit } from "./diaperFaceSit";
import { diaperPatBack } from "./diaperPatBack";
import { diaperPatFront } from "./diaperPatFront";
import { diaperPour } from "./diaperPour";
import { diaperRubBack } from "./diaperRubBack";
import { diaperRubFront } from "./diaperRubFront";
import { diaperSquishBack } from "./diaperSquishBack";
import { diaperSquishFront } from "./diaperSquishFront";
import { lickPuddle } from "./lickPuddle";
import { suckPacifier } from "./suckPacifier";
import { suckThumb } from "./suckThumb";
import { wipePuddle } from "./wipePuddle";

export const ACTION_DATA = {
  diaperFaceRub,
  diaperFaceSit,
  diaperPatBack,
  diaperPatFront,
  diaperPour,
  diaperRubBack,
  diaperRubFront,
  diaperSquishBack,
  diaperSquishFront,
  lickPuddle,
  suckPacifier,
  suckThumb,
  wipePuddle,
} as const;

export type DataActionId = keyof typeof ACTION_DATA;
