import { syncData } from "src/core/settings";
import { chatMessages, doActivity, offeredActivities, publicMessages, runCommand } from "../utils/game";

const isPaused = () => Player.ABCL.Settings.PauseStats;

it("toggles the stats and saves", () => {
  doActivity("Pause Stats", "ItemPelvis");
  expect(isPaused()).toBeTrue();
  runCommand("pause-stats");
  expect(isPaused()).toBeFalse();
  expect(chatMessages()).toEqual(["(local) Tester paused their ABCL stats.", "(local) Tester resumed their ABCL stats."]);
  Player.ExtensionSettings = {};
  syncData.flush();
  expect(Player.ExtensionSettings.ABCL).toBeString();
});

it("is announced to others when that is enabled", () => {
  Player.ABCL.Settings.VisibleMessages.pauseStats = true;
  runCommand("pause-stats");
  expect(publicMessages()).toEqual(["Tester paused their ABCL stats."]);
});

it("can be forbidden by a caregiver", () => {
  Player.ABCL.SettingPermissions.PauseStats = true;
  expect(offeredActivities("ItemPelvis")).not.toContain("Pause Stats");
  runCommand("pause-stats");
  expect(isPaused()).toBeFalse();
  expect(chatMessages()).toEqual(["(local) Your parent(s) don't allow you to pause your stats"]);
});
