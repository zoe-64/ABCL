import { render } from "@testing-library/preact";
import SharedSettingsPage from "src/screens/Settings/pages/shared-settings";
import { OTHER, addCharacter, chatMessages, littlishClub, sentEvents, toasts } from "../utils/game";
import { choose, isChecked, isLocked, leave, select, toggle, toggleLock } from "../utils/settingsUi";

const CHECKBOXES: [title: string, setting: keyof ModSettings, inverted?: boolean][] = [
  ["Pause Stats", "PauseStats"],
  ["Resume Stats When Diapered", "UnPauseStatsWhenDiapered"],
  ["Wetting Leaks / Puddles", "DisableWettingLeaks", true],
  ["Messy Leaks", "DisableSoilingLeaks", true],
  ["Clothing Stains", "DisableClothingStains", true],
  ["Diaper Stains", "DisableDiaperStains", true],
  ["Accidents by Activities", "AccidentsByActivities"],
  ["Can Change Self", "CanChangeSelf"],
  ["Can Change Diapers", "CanChangeDiapers"],
  ["Can Use Potty/Toilet With Diaper", "CanUseBathroomWithDiaper"],
  ["Can Check Diaper With Restraints", "CanCheckDiaperWithRestraints"],
  ["Can Use Toilet", "CanUseToilet"],
  ["Can Use Potty", "CanUsePotty"],
  ["Incontinence Only Increase", "IncontinenceOnlyIncrease"],
  ["Mental Regression Only Increase", "MentalRegressionOnlyIncrease"],
  ["Force Diapers", "ForceDiapers"],
  ["Force Pacifiers (Experimental)", "ForcePacifiers"],
  ["Prefix Names with Caregiver Titles", "PrefixNamesWithCaregiverTitles"],
  ["Hide Stats", "HideStats"],
  ["Disable Automatic Drooling (at 70% mental regression)", "DisableAutoDrool"],
  ["Disable Weak Legs (at 60% mental regression)", "DisableWeakLegs"],
  ["Disable Automatic Pacifier/Thumb Sucking (at 40% mental regression)", "DisableAutoSucking"],
];

let other: Character;
const setPage = jest.fn();
const open = (character: Character | undefined = other) => render(<SharedSettingsPage setPage={setPage} selectedCharacter={character} />).container;

beforeEach(() => {
  other = addCharacter();
  setPage.mockReset();
  jest.spyOn(window, "InformationSheetLoadCharacter").mockImplementation(() => {});
});

describe("access", () => {
  it("needs a character with ABCL", () => {
    littlishClub({ isCaregiverOf: () => true });
    expect(render(<SharedSettingsPage setPage={setPage} />).container.textContent).toContain("No Character Selected");
    expect(open(addCharacter({ memberNumber: 3000, abcl: false })).textContent).toContain("No ABCL Data");
  });

  it("needs Littlish Club and a relation to the character", () => {
    expect(open().textContent).toContain("Littlish Club not installed");
    littlishClub();
    expect(open().textContent).toContain("Not a Mommy or Caregiver to Robin");
    littlishClub({ isMommyOf: () => true });
    expect(open().querySelector(".ABCL-exit-button")).not.toBeNull();
  });
});

describe("as a caregiver", () => {
  const sent = () => sentEvents().filter(({ event }) => event === "updateSettings");
  beforeEach(() => void littlishClub({ isCaregiverOf: () => true }));

  it("sends nothing without a change", () => {
    leave(open());
    expect(setPage).toHaveBeenCalledWith("menu");
    expect(InformationSheetLoadCharacter).toHaveBeenCalledWith(other);
    expect(sent()).toBeEmpty();
    expect(toasts()).toBeEmpty();
  });

  it.each(CHECKBOXES)("%s sends %s", (title, setting, inverted = false) => {
    const before = other.ABCL!.Settings[setting];
    const page = open();
    expect(isChecked(page, title)).toBe(before !== inverted);
    toggle(page, title);
    leave(page);
    expect(sent()).toHaveLength(1);
    expect(sent()[0]!.target).toBe(OTHER);
    expect({ ...other.ABCL!.Settings, ...sent()[0]!.data.settings }).toEqual({ ...other.ABCL!.Settings, [setting]: !before });
    expect(other.ABCL!.Settings[setting], "only the other client changes it").toBe(before);
    expect(chatMessages()).toEqual(["(local) Updated Robin's settings."]);
    expect(toasts()).toHaveLength(1);
  });

  it.each([
    ...CHECKBOXES.map(([title, setting]) => [title, setting] as const),
    ["Pee Metabolism", "PeeMetabolism"],
    ["Bowel Metabolism", "PoopMetabolism"],
    ["Mental Regression", "MentalRegressionModifier"],
    ["On Diaper Change Prompt", "OnDiaperChange"],
    ["Minigame Difficulty", "MiniGameDifficulty"],
  ] as [string, string][])("%s can be locked", (title, setting) => {
    const page = open();
    expect(isLocked(page, title)).toBeFalse();
    toggleLock(page, title);
    expect(isLocked(page, title)).toBeTrue();
    leave(page);
    const { settingPermissions } = sent()[0]!.data;
    expect({ ...other.ABCL!.SettingPermissions, ...settingPermissions }).toEqual({ ...other.ABCL!.SettingPermissions, [setting]: true });
  });

  it.each([
    ["Pee Metabolism", "PeeMetabolism"],
    ["Bowel Metabolism", "PoopMetabolism"],
    ["Mental Regression", "MentalRegressionModifier"],
  ])("%s sends %s", (title, setting) => {
    const page = open();
    select(page, title, "Slow");
    leave(page);
    expect(sent()[0]!.data.settings[setting]).toBe("Slow");
  });

  it.each([
    ["On Diaper Change Prompt", "OnDiaperChange", "Allow"],
    ["Minigame Difficulty", "MiniGameDifficulty", "Hard"],
  ])("%s sends %s", (title, setting, value) => {
    const page = open();
    choose(page, title, value);
    leave(page);
    expect(sent()[0]!.data.settings[setting]).toBe(value);
  });
});
