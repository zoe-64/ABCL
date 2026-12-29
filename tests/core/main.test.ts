import { activityNames, commands } from "src/core/actionLoader";
import { ME } from "../utils/game";

describe("after logging in to the real game", () => {
  it("runs against the game code", () => {
    expect(GameVersion).toMatch(/^R\d+/);
    expect(Player.MemberNumber).toBe(ME);
    expect(ServerPlayerIsInChatRoom()).toBeTrue();
  });

  it("publishes its API and settings screen", () => {
    expect((window as any).ABCL.version).toBe(modVersion);
    expect(document.querySelector("#ABCL-settings-page")).not.toBeNull();
    expect(document.querySelector("#ABCL-stats")).not.toBeNull();
    expect(PreferenceExtensionsSettings.ABCL).toBeDefined();
  });

  it("registers every command with the game", () => {
    const tags = Commands.map(command => command.Tag);
    expect(commands).not.toBeEmpty();
    for (const command of commands) expect(tags, command.Tag).toContain(command.Tag);
  });

  it("registers every activity with the game", () => {
    const names = ActivityFemale3DCG.map(activity => activity.Name as string);
    for (const name of activityNames) expect(names, name).toSatisfyAny(candidate => candidate.endsWith(name));
  });
});
