import { ABCLOwner } from "src/constants";
import { nameTransformationCache } from "src/core/hooks";
import { ME, OTHER, addCharacter, chatMessages, createData, littlishClub, receiveEvent, sentEvents, toasts } from "../utils/game";

const abcl = () => Player.ABCL;

describe("sharing data", () => {
  it("answers a request for data only to the one who asked", () => {
    addCharacter();
    receiveEvent("init");
    expect(sentEvents()).toEqual([
      { event: "sync", target: OTHER, data: expect.objectContaining({ Settings: abcl().Settings, Stats: abcl().Stats, Version: modVersion }) },
    ]);
  });

  it("asks everyone for their data after entering a room", () => {
    ChatRoomMessage({ Sender: ME, Type: "Action", Content: "ServerEnter", Dictionary: [] } as any);
    expect(sentEvents()).toContainEqual({ event: "init", data: undefined, target: undefined });
  });

  it("stores the data of other players and prefixes their name", () => {
    const other = addCharacter({ abcl: false });
    const { Settings, Stats, SettingPermissions } = createData();
    Stats.PuddleSize.value = 10;
    receiveEvent("sync", { Settings, Stats, SettingPermissions, Version: "9.9.9" });
    expect(other.ABCL).toEqual({ Settings, Stats, SettingPermissions, Version: "9.9.9" });
    expect(nameTransformationCache.get("Robin")).toBe("🍼 ");
  });

  it("ignores the player's own data coming back", () => {
    const before = abcl();
    receiveEvent("sync", { Settings: {}, Stats: {}, SettingPermissions: {}, Version: "0" }, ME);
    expect(abcl()).toBe(before);
  });
});

describe("remote settings", () => {
  const change = (sender = OTHER) =>
    receiveEvent("updateSettings", { settings: { PauseStats: true, HideStats: true }, settingPermissions: { PauseStats: true } }, sender);
  const isChanged = () => abcl().Settings.PauseStats && abcl().Settings.HideStats && abcl().SettingPermissions.PauseStats;

  it.each<[string, Partial<LITTLISH_CLUB_API>]>([
    ["mommy", { isMommyOf: () => true }],
    ["caregiver", { isCaregiverOf: () => true }],
  ])("can be changed by a %s with the access right", (_, relation) => {
    addCharacter();
    const hasAccessRightTo = jest.fn(() => true);
    littlishClub({ ...relation, hasAccessRightTo });
    change();
    expect(isChanged()).toBeTrue();
    expect(hasAccessRightTo).toHaveBeenCalledWith(expect.objectContaining({ MemberNumber: OTHER }), Player, "MANAGE_ABCL_SETTINGS");
    expect(chatMessages()).toEqual([`(local) Robin (${OTHER}) updated your settings: PauseStats: false -> true\nHideStats: false -> true`]);
    expect(toasts()).toHaveLength(1);
  });

  it("keep all other values", () => {
    addCharacter();
    littlishClub({ isMommyOf: () => true, hasAccessRightTo: () => true });
    const before = structuredClone(abcl().Settings);
    change();
    expect(abcl().Settings).toEqual({ ...before, PauseStats: true, HideStats: true });
  });

  it.each<[string, Partial<LITTLISH_CLUB_API> | null]>([
    ["strangers", { hasAccessRightTo: () => true }],
    ["caregivers without the access right", { isCaregiverOf: () => true }],
    ["anyone without Littlish Club", null],
  ])("cannot be changed by %s", (_, api) => {
    addCharacter();
    if (api) littlishClub(api);
    change();
    expect(isChanged()).toBeFalse();
    expect(chatMessages()).toBeEmpty();
    expect(toasts()).toBeEmpty();
  });

  it("only tells when an admin tries it without Littlish Club", () => {
    addCharacter({ memberNumber: ABCLOwner, name: "Zoe" });
    change(ABCLOwner);
    expect(isChanged()).toBeFalse();
    expect(toasts()[0]!.textContent).toContain("you don't have Littlish Club installed");
    littlishClub();
    change(ABCLOwner);
    expect(isChanged()).toBeTrue();
  });
});
