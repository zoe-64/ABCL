import { assertActionsUnique } from "src/core/actionBuilder";
import { ComposePrerequisites, DoCheckIf, Prerequisiter, Printable, RunAction, actions, activites } from "src/core/actionLoader";
import { CriteriaResult } from "src/types/types";
import { ME, OTHER, addCharacter, chatMessages } from "../utils/game";

const ok = () => CriteriaResult.ok();
const err = (message: string) => () => CriteriaResult.err(message);

it("ComposePrerequisites returns the first failure and skips the rest", () => {
  const last = jest.fn(ok);
  expect(ComposePrerequisites(ok, ok)(Player).isOk()).toBeTrue();
  expect(ComposePrerequisites(ok, err("first"), err("second"), last)(Player).toMessage()).toBe("first");
  expect(last).not.toHaveBeenCalled();
});

it("Prerequisiter checks the acted character and passes extra arguments", () => {
  const criteria = jest.fn((_character: Character, silent?: boolean) => CriteriaResult.OkIf(!!silent, "no"));
  const other = addCharacter();
  const run = (f: ReturnType<typeof Prerequisiter>) => f("" as ActivityPrerequisite, Player, other, {} as AssetGroup);
  expect(run(Prerequisiter(criteria, true))).toBeTrue();
  expect(run(Prerequisiter(criteria))).toBeFalse();
  expect(criteria).toHaveBeenCalledWith(other, true);
});

it("Printable prints failures unless silent", () => {
  Printable(ok)(Player);
  Printable(err("quiet"))(Player, true);
  expect(chatMessages()).toBeEmpty();
  expect(Printable(err("loud"))(Player).isErr()).toBeTrue();
  expect(chatMessages()).toEqual(["(local) loud"]);
});

it("DoCheckIf only runs the check when the condition holds", () => {
  const check = err("failed");
  expect(DoCheckIf(true, check)(Player).isErr()).toBeTrue();
  expect(DoCheckIf(false, check)(Player).isOk()).toBeTrue();
  expect(DoCheckIf(character => character.IsPlayer(), check)(Player).isErr()).toBeTrue();
  expect(DoCheckIf(character => character.IsPlayer(), check)(addCharacter()).isOk()).toBeTrue();
});

describe("RunAction", () => {
  const run = (SourceCharacter: number, TargetCharacter: number) => {
    const action = jest.fn((target: Character, extra: string) => `${target.MemberNumber} ${extra}`);
    return RunAction({ SourceCharacter, TargetCharacter } as any, action, "extra");
  };

  it("runs what the player does", () => {
    addCharacter();
    expect(run(ME, ME)).toBe(`${ME} extra`);
    expect(run(ME, OTHER)).toBe(`${OTHER} extra`);
  });

  it("ignores what others do to the player, which arrives as a packet instead", () => {
    addCharacter();
    expect(run(OTHER, ME)).toBeUndefined();
  });
});

describe("registration", () => {
  it("rejects duplicate listeners and commands", () => {
    const listener = { listeners: { "lick-puddle": () => {} } };
    const command = { command: { Tag: "pee" } };
    expect(() => assertActionsUnique(actions)).not.toThrow();
    expect(() => assertActionsUnique([listener, listener])).toThrow('Duplicate action listener key: "lick-puddle"');
    expect(() => assertActionsUnique([command, command])).toThrow('Duplicate command tag: "pee"');
  });

  const labels = activites.flatMap(({ Name, Target }) =>
    Target.flatMap(({ ItemGroup, mode }) => {
      const sides = { self: ["ChatSelf"], others: ["ChatOther"], any: ["ChatSelf", "ChatOther"] }[mode.type];
      const groups = ItemGroup === "ItemVulva" ? ["ItemVulva", "ItemPenis"] : [ItemGroup];
      return sides.flatMap(side => groups.map(group => `${side}-${group}-${Name}`));
    }),
  );

  it.each(labels)("%s has a label and no message of its own", key => {
    const { cache } = ActivityDictionaryLoad();
    expect(cache[`Label-${key}`]).toBeTruthy();
    expect(cache[key]).toBe("¶¶¶");
  });
});
