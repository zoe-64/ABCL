import { addCharacter, chatMessages, runCommand } from "../utils/game";

const menu = () => document.querySelector("#abcl-timeout-menu");
const value = (id: string) => document.querySelector<HTMLInputElement>(`#abcl-timeout-${id}`)!.value;

it("opens an empty menu without arguments", () => {
  runCommand("timeout");
  expect(menu()).not.toBeNull();
  expect([value("target"), value("duration"), value("sentence")]).toEqual(["", "60", ""]);
});

it("prefills the menu", () => {
  const other = addCharacter();
  runCommand("timeout", "robin", "90", "I", "will", "behave");
  expect([value("target"), value("duration"), value("sentence")]).toEqual([String(other.MemberNumber), "90", "I will behave"]);
  expect([value("success-reduction"), value("failure-addition")]).toEqual(["15", "5"]);
});

it.each([
  [["robin"], "Usage: /timeout"],
  [["nobody", "60", "text"], 'No character found matching "nobody".'],
  [["robin", "soon", "text"], "Timeout duration must be a positive number of seconds."],
  [["robin", "-5", "text"], "Timeout duration must be a positive number of seconds."],
  [["robin", "60"], "Timeout sentences cannot be empty."],
])("rejects %j", (args, message) => {
  addCharacter();
  runCommand("timeout", ...args);
  expect(chatMessages()).toEqual([expect.stringContaining(message)]);
  expect(menu()).toBeNull();
});
