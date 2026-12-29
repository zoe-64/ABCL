import { ABCLAdmins } from "src/constants";
import { inModSubscreen } from "src/screens/Settings";
import { dataActions } from "./actionBuilder";
import { changeDiaper, changeDiaperRequest } from "./actions/changeDiaper";
import { checkDiaper, diaperCheckFunction } from "./actions/checkDiaper";
import { diaperPeeOthersDiaperRequest } from "./actions/diaperPeeOthersDiaper";
import { usePotty, usePottyFunction } from "./actions/usePotty";
import { useToilet, useToiletFunction } from "./actions/useToilet";
import { nameTransformationCache, sendDataToAction, sendUpdateMyData } from "./hooks";
import {
  averageColor,
  getDiaperVerb,
  getPlayerDiaperSize,
  getPlayerUnderwear,
  hasDiaper,
  incontinenceChanceFormula,
  incontinenceLimitFormula,
  incontinenceOnAccident,
  isDiaper,
  isDiaperDirty,
  isDiaperLocked,
  isLeaking,
  isOwned,
  isWearingBabyClothes,
  mentalRegressionBonus,
  mentalRegressionOnAccident,
  mentalRegressionOvertime,
  mixLevels,
  setDiaperColor,
  updateDiaperColor,
} from "./player/diaper";
import { abclPlayer, incontinenceCheck, queueUpdatePlayerClothes, updatePlayerClothes } from "./player/player";
import {
  getABCLNamePrefix,
  getCharacter,
  getCharacterName,
  isABCLPlayer,
  isCaregiver,
  replace_template,
  sendABCLAction,
  sendStatusMessage,
} from "./player/playerUtils";
import { clearData, updateData } from "./settings";
import { getColor, getElement, isColorable } from "./utils";

export function initApi(): void {
  (<any>window)[`${modIdentifier}`] = {
    version: modVersion,
    inModSubscreen: inModSubscreen,
    isABCLPlayer,

    wet: abclPlayer.wet,
    attemptWetting: abclPlayer.attemptWetting,

    soil: abclPlayer.soil,
    attemptSoiling: abclPlayer.attemptSoiling,

    get settings() {
      return Player.ABCL.Settings;
    },
    stats: abclPlayer.stats,
    actions: {
      changeDiaper: changeDiaperRequest,
      checkDiaper: diaperCheckFunction,

      diaperFaceRub: () => dataActions.diaperFaceRub.request(Player),
      diaperFaceSit: () => dataActions.diaperFaceSit.request(Player),
      diaperPatBack: () => dataActions.diaperPatBack.request(Player),
      diaperPatFront: () => dataActions.diaperPatFront.request(Player),
      diaperPeeOthersDiaper: () => diaperPeeOthersDiaperRequest(Player, abclPlayer.stats.BladderValue),
      diaperPour: () => dataActions.diaperPour.request(Player),
      diaperRubBack: () => dataActions.diaperRubBack.request(Player),
      diaperRubFront: () => dataActions.diaperRubFront.request(Player),
      diaperSquishBack: () => dataActions.diaperSquishBack.request(Player),
      diaperSquishFront: () => dataActions.diaperSquishFront.request(Player),

      wipePuddle: () => dataActions.wipePuddle.request(Player),
      lickPuddle: () => dataActions.lickPuddle.request(Player),

      sendABCLmessage: (message: string, isLocal?: boolean) => sendDataToAction("onABCLMessage", { message, local: isLocal }, Player.MemberNumber),

      useToilet: () => useToiletFunction(),
      usePotty: () => usePottyFunction(),

      get canUseToilet() {
        return useToilet.activity?.Criteria?.(Player, true).isOk() ?? false;
      },
      get canUsePotty() {
        return usePotty.activity?.Criteria?.(Player, true).isOk() ?? false;
      },
      get canChangeDiaper() {
        return changeDiaper.activity?.Criteria?.(Player, true).isOk() ?? false;
      },
      get canCheckDiaper() {
        return checkDiaper.activity?.Criteria?.(Player, true).isOk() ?? false;
      },
    },
    raw: {
      sendStatusMessage,
      sendABCLAction,
      updatePlayerClothes,
      queueUpdatePlayerClothes,
      sendUpdateMyData,
      sendDataToAction,
      mentalRegressionBonus,
      mentalRegressionOvertime,
      mentalRegressionOnAccident,
      incontinenceOnAccident,
      incontinenceChanceFormula,
      incontinenceLimitFormula,
      updateDiaperColor,
      getPlayerDiaperSize,
      getPlayerUnderwear,
      getDiaperVerb,
      setDiaperColor,
      isOwned,
      isDiaperLocked,
      isDiaperDirty,
      isDiaper,
      isABCLPlayer,
      isLeaking,
      isWearingBabyClothes,
      hasDiaper,
      utility: {
        getCharacter,
        mixLevels,
        averageColor,
        getCharacterName,
        replace_template,
        isColorable,
        getColor,
        getElement,
      },
      clearData,
      updateData,
      incontinenceCheckThrottle: incontinenceCheck,
      nameTransformationCache,
      getABCLNamePrefix,
      isCaregiver,
    },
  };
}

export const LittlishAPIWrapper = {
  inModSubscreen(): boolean {
    if (!window.LITTLISH_CLUB) return false;
    return window.LITTLISH_CLUB.inModSubscreen();
  },
  isCaregiverOf(parent: Character, child: Character): boolean {
    if (parent.MemberNumber === child.MemberNumber) return false;
    if (ABCLAdmins.includes(parent.MemberNumber ?? -1)) return true;
    if (!window.LITTLISH_CLUB) return false;
    return window.LITTLISH_CLUB.isCaregiverOf(parent, child);
  },
  hasAccessRightTo(parent: Character, child: Character, right: string): boolean {
    if (ABCLAdmins.includes(parent.MemberNumber ?? -1)) return true;
    if (!window.LITTLISH_CLUB) return false;
    return window.LITTLISH_CLUB.hasAccessRightTo(parent, child, right);
  },
  isMommyOf(parent: Character, child: Character): boolean {
    if (parent.MemberNumber === child.MemberNumber) return false;
    if (ABCLAdmins.includes(parent.MemberNumber ?? -1)) return true;
    if (!window.LITTLISH_CLUB) return false;
    return window.LITTLISH_CLUB.isMommyOf(parent, child);
  },
  getMommyOf(child: Character): { name: string; id: number } | null {
    if (!window.LITTLISH_CLUB) return null;
    return window.LITTLISH_CLUB.getMommyOf(child);
  },
  getCaregiversOf(child: Character): number[] {
    if (!window.LITTLISH_CLUB) return [];
    return window.LITTLISH_CLUB.getCaregiversOf(child);
  },
};
