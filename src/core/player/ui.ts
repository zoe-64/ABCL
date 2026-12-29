import { logger } from "../logger";
import { generateUniqueID, waitForElement } from "../utils";

export const abclStatsWindow = {
  state: 0,
  memberNumber: 0,
  setState: (updater: (v: number) => number) => {
    abclStatsWindow.state = updater(abclStatsWindow.state);
  },
  setMemberNumber: (memberNumber: number) => {
    abclStatsWindow.memberNumber = memberNumber;
  },
  update: () => {
    abclStatsWindow.setState(v => v + 1);
  },
};

export const overlay = document.createElement("div");
overlay.id = `${modIdentifier}-overlay`;

export const resizeElements = () => {
  if (document.getElementById(overlay.id)) ElementPositionFixed(overlay.id, 0, 0, 2000, 1000);
  if (document.getElementById("ABCL-stats-panel")) ElementPositionFixed("ABCL-stats-panel", 1700, 0, 300, 1000);

  const exitButtons = document.querySelectorAll(`.${modIdentifier}-exit-button`);
  for (const exitButton of exitButtons) {
    exitButton.id = exitButton.id || generateUniqueID();
    ElementPositionFixed(exitButton.id, 1815, 75, 90, 90);
  }
};

window.addEventListener("resize", resizeElements);

overlay.classList.add(`ABCL-overlay`);

export const initOverlay = () => {
  document.body.appendChild(overlay);

  const TIMEOUT = 30000;

  waitForElement("#chat-room-div", { childCheck: true, timeout: TIMEOUT })
    .then(() => waitForElement(`.ABCL-overlay`, { timeout: TIMEOUT }))
    .then(() => {
      try {
        document.removeChild(overlay);
        setTimeout(() => {
          document.body.appendChild(overlay);
        }, 1000);
      } catch (err) {
        // this is not an error worth caring about
      }
    })
    .catch(error => logger.warn(`Overlay not initialized: ${error}`));
};
