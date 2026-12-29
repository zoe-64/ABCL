import { render } from "@testing-library/preact";
import { get } from "lodash-es";
import CruelPage from "src/screens/Settings/pages/cruel";
import Intro from "src/screens/Settings/pages/intro";
import MiscPage from "src/screens/Settings/pages/misc";
import StatsPage from "src/screens/Settings/pages/stats";
import { RuleId } from "src/types/definitions";
import { clickButton, littlishClub, toasts } from "../utils/game";
import { choose, isChecked, leave, select, toggle } from "../utils/settingsUi";

const PAGES = { misc: MiscPage, stats: StatsPage, cruel: CruelPage };

type CheckboxCase = [title: string, setting: string, options?: { permission?: string | null; inverted?: boolean; occurrence?: number }];

// permission: null marks settings that nobody can lock.
const CHECKBOXES: Record<keyof typeof PAGES, CheckboxCase[]> = {
  misc: [
    ["Show own badges / bottle icon", "ShowOwnBadges", { permission: null }],
    ["Disable particles", "DisableParticles", { permission: null }],
    ["Diaper usage sounds", "DiaperUsageSounds", { permission: null }],
    ["Use new Minigame (may not stay forever)", "UseNewMiniGame", { permission: null }],
    ["Change Self", "CanChangeSelf"],
    ["Change Diapers", "CanChangeDiapers"],
    ["Using Toilet/Potty with Diaper", "CanUseBathroomWithDiaper"],
    ["Checking Diaper with Restraints", "CanCheckDiaperWithRestraints"],
    ["Using Toilet", "CanUseToilet"],
    ["Using Potty", "CanUsePotty"],
    ["Wetting Diapers", "VisibleMessages.wetDiaper", { permission: "wetDiaper" }],
    ["Wetting Clothes", "VisibleMessages.wetClothing", { permission: "wetClothing" }],
    ["Puddles Formed", "VisibleMessages.puddle", { permission: "puddle" }],
    ["Soiling Diapers", "VisibleMessages.soilDiaper", { permission: "soilDiaper" }],
    ["Soiling Clothes", "VisibleMessages.soilClothing", { permission: "soilClothing" }],
    ["Changing Diapers", "VisibleMessages.changeDiaper", { permission: "changeDiaper" }],
    ["Checking Diapers", "VisibleMessages.checkDiaper", { permission: "checkDiaper" }],
    ["Licking Puddles", "VisibleMessages.lickPuddle", { permission: "lickPuddle" }],
    ["Wiping Puddles", "VisibleMessages.wipePuddle", { permission: "wipePuddle" }],
    ["Using Potty", "VisibleMessages.usePotty", { permission: "usePotty", occurrence: 1 }],
    ["Using Toilet", "VisibleMessages.useToilet", { permission: "useToilet", occurrence: 1 }],
    ["Show Status Messages", "VisibleMessages.statusMessages", { permission: "statusMessages" }],
    ["Show wetness status message", "StatusMessages.Wetness", { permission: null }],
    ["Show soiliness status message", "StatusMessages.Soiliness", { permission: null }],
    ["Show bladder status message", "StatusMessages.Bladder", { permission: null }],
    ["Show bowel status message", "StatusMessages.Bowel", { permission: null }],
    ["Show incontinence status message", "StatusMessages.Incontinence", { permission: null }],
    ["Show puddle size status message", "StatusMessages.PuddleSize", { permission: null }],
    ["Show mental regression status message", "StatusMessages.MentalRegression", { permission: null }],
  ],
  stats: [
    ["Pause Stats", "PauseStats"],
    ["Resume Stats When Diapered", "UnPauseStatsWhenDiapered"],
    ["Wetting Leaks / Puddles", "DisableWettingLeaks", { inverted: true }],
    ["Messy Leaks", "DisableSoilingLeaks", { inverted: true }],
    ["Clothing Stains", "DisableClothingStains", { inverted: true }],
    ["Diaper Stains", "DisableDiaperStains", { inverted: true }],
    ["Accidents by Activities", "AccidentsByActivities"],
    ["Expressions by Activities (Experimental)", "ExpressionsByActivities"],
  ],
  cruel: [
    ["Incontinence Only Increase", "IncontinenceOnlyIncrease"],
    ["Mental Regression Only Increase", "MentalRegressionOnlyIncrease"],
    ["Force Diapers", "ForceDiapers"],
    ["Force Pacifiers (Experimental)", "ForcePacifiers"],
    ["Prefix Names with Caregiver Titles", "PrefixNamesWithCaregiverTitles"],
    ["Hide Stats", "HideStats"],
    ["Disable Automatic Drooling (at 70% mental regression)", "DisableAutoDrool"],
    ["Disable Weak Legs (at 60% mental regression)", "DisableWeakLegs"],
    ["Disable Automatic Pacifier/Thumb Sucking (at 40% mental regression)", "DisableAutoSucking"],
  ],
};

const settings = () => Player.ABCL.Settings;
const permissions = () => Player.ABCL.SettingPermissions as Record<string, boolean>;
const open = (Page: (typeof PAGES)[keyof typeof PAGES] | typeof Intro) => {
  const setPage = jest.fn();
  return { page: render(<Page setPage={setPage} />).container, setPage };
};

describe.each(Object.keys(PAGES) as (keyof typeof PAGES)[])("%s page", name => {
  const Page = PAGES[name];

  it("changes nothing when it is only opened and closed", () => {
    const before = structuredClone(Player.ABCL);
    const { page, setPage } = open(Page);
    leave(page);
    expect(Player.ABCL).toEqual(before);
    expect(setPage).toHaveBeenCalledExactlyOnceWith("menu");
  });

  describe.each(CHECKBOXES[name])("%s", (title, setting, { permission = setting, inverted = false, occurrence } = {}) => {
    it(`changes only ${setting}, when leaving the page`, () => {
      const before = structuredClone(settings());
      const value = get(before, setting) as boolean;
      const { page } = open(Page);
      expect(isChecked(page, title, occurrence)).toBe(value !== inverted);
      toggle(page, title, occurrence);
      expect(isChecked(page, title, occurrence)).toBe(value === inverted);
      expect(settings(), "not saved yet").toEqual(before);
      leave(page);
      expect(get(settings(), setting)).toBe(!value);
      toggle(open(Page).page, title, occurrence);
      const changed = Object.keys(before).filter(key => JSON.stringify(get(before, key)) !== JSON.stringify(get(settings(), key)));
      expect(changed).toEqual([setting.split(".")[0]]);
    });

    if (permission) {
      it("cannot be changed when a caregiver locked it", () => {
        permissions()[permission] = true;
        const before = isChecked(open(Page).page, title, occurrence);
        const { page } = open(Page);
        toggle(page, title, occurrence);
        expect(isChecked(page, title, occurrence)).toBe(before);
      });

      it("can be changed again without a caregiver", () => {
        permissions()[permission] = true;
        littlishClub();
        const { page } = open(Page);
        const before = isChecked(page, title, occurrence);
        toggle(page, title, occurrence);
        expect(isChecked(page, title, occurrence)).toBe(!before);
      });
    }
  });
});

describe("stats page", () => {
  it.each([
    ["Pee Metabolism", "PeeMetabolism"],
    ["Bowel Metabolism", "PoopMetabolism"],
    ["Mental Regression", "MentalRegressionModifier"],
  ] as const)("%s sets %s", (title, setting) => {
    const { page } = open(StatsPage);
    select(page, title, "Fastest");
    leave(page);
    expect(settings()[setting]).toBe("Fastest");
  });

  it.each([
    ["On Diaper Change Prompt", "OnDiaperChange", "Allow"],
    ["Minigame Difficulty", "MiniGameDifficulty", "Impossible"],
  ] as const)("%s sets %s", (title, setting, value) => {
    const { page } = open(StatsPage);
    choose(page, title, value);
    leave(page);
    expect(settings()[setting]).toBe(value);
  });

  describe("reset", () => {
    beforeEach(() => {
      Player.ExtensionSettings.ABCL = "data";
    });

    it("asks before it deletes the data", () => {
      const { page } = open(StatsPage);
      clickButton("Reset Settings", page);
      expect(Player.ExtensionSettings.ABCL).toBe("data");
      clickButton("Cancel", toasts()[0]);
      expect(Player.ExtensionSettings.ABCL).toBe("data");
    });

    it("deletes the data when confirmed", () => {
      clickButton("Reset Settings", open(StatsPage).page);
      clickButton("Reset", toasts()[0]);
      expect(Player.ExtensionSettings.ABCL).not.toBe("data");
    });

    it("can be prevented by Littlish Club", () => {
      littlishClub({ getCaregiversOf: () => [1], isRuleActive: (_, rule) => (rule as unknown) === RuleId.DISABLE_RESET_SETTINGS_BUTTON });
      clickButton("Reset Settings", open(StatsPage).page);
      expect(toasts()).toHaveLength(1);
      expect(toasts()[0]!.textContent).toContain("your mommy prevents you");
    });
  });
});

describe("introduction", () => {
  beforeEach(() => {
    jest.spyOn(window, "InformationSheetLoadCharacter").mockImplementation(() => {});
  });

  it("changes nothing when it is only opened and closed", () => {
    const before = structuredClone(Player.ABCL);
    leave(open(Intro).page);
    expect(Player.ABCL).toEqual(before);
    expect(InformationSheetLoadCharacter).toHaveBeenCalledWith(Player);
  });

  it.each([
    ["Messing / Soiling / Scat", "PoopMetabolism", "DisableSoilingLeaks"],
    ["Wetting / Pee", "PeeMetabolism", "DisableWettingLeaks"],
  ] as const)("%s turns %s and the leaks off", (title, metabolism, leaks) => {
    const { page } = open(Intro);
    toggle(page, title);
    leave(page);
    expect([settings()[metabolism], settings()[leaks]]).toEqual(["Disabled", true]);

    const again = open(Intro).page;
    expect(isChecked(again, title)).toBeFalse();
    toggle(again, title);
    leave(again);
    expect(settings()[metabolism]).toBe("Normal");
  });

  it.each([
    ["Accidents By Activities", "AccidentsByActivities"],
    ["Change Self", "CanChangeSelf"],
    ["Use new Minigame (may not stay forever)", "UseNewMiniGame"],
  ] as const)("%s changes %s", (title, setting) => {
    const before = settings()[setting];
    const { page } = open(Intro);
    toggle(page, title);
    leave(page);
    expect(settings()[setting]).toBe(!before);
  });

  it.each([
    ["Diaper Change Prompt", "OnDiaperChange", "Deny"],
    ["Minigame Difficulty", "MiniGameDifficulty", "Easy"],
  ] as const)("%s sets %s", (title, setting, value) => {
    const { page } = open(Intro);
    choose(page, title, value);
    leave(page);
    expect(settings()[setting]).toBe(value);
  });
});
