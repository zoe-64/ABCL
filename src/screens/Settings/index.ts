import { syncData } from "../../core/settings";
import { ModName } from "../../types/definitions";
import { getElement } from "src/core/utils";
import renderApp from "../App";
import { resizeElements } from "src/core/player/ui";

export const initSettingsScreen = async () => {
  renderApp();
  PreferenceRegisterExtensionSetting({
    Identifier: modIdentifier,
    ButtonText: `${ModName} Settings`,
    Image: `${publicURL}/abcl.png`,
    run: () => {},
    click: () => {},
    exit: () => {
      getElement(document.body, "#ABCL-settings-page").classList.add(`ABCL-hidden`);
      syncData();
      return true;
    },
    load: () => {
      getElement(document.body, "#ABCL-settings-page").classList.remove(`ABCL-hidden`);
      resizeElements();
    },
  });
};

export const inModSubscreen = () => {
  if (!document.getElementById(`ABCL-settings-page`)) return false;
  if (!document.getElementById(`ABCL-settings-page`)?.classList.contains("ABCL-hidden")) return true;
  return false;
};
