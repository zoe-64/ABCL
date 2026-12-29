import {
  TimeoutLinesGame,
  beginTimeoutPunishment,
  clearActiveTimeout,
  getActiveTimeout,
  openTimeoutPunishmentMenu,
  requestTimeoutPunishment,
} from "src/core/minigames/timeoutLines";
import { ME, OTHER, addCharacter, chatMessages, clickButton, publicMessages, receiveEvent, sentEvents } from "../utils/game";

const SENTENCE = "I will behave";
const field = (id: string) => document.querySelector<HTMLInputElement>(`#abcl-timeout-${id}`)!;
const menu = () => document.querySelector<HTMLElement>("#abcl-timeout-menu");
const prompt = () => document.querySelector<HTMLElement>(`#abcl-timeout-prompt-${ME}`);
const game = () => document.querySelector<HTMLElement>("#abcl-timeout-lines-minigame");
const timer = () => field("timer").textContent;
const status = () => field("status").textContent;
const type = (text: string) => {
  field("input").value = text;
  field("input").dispatchEvent(new Event("input"));
};

afterEach(() => clearActiveTimeout(ME));

describe("menu", () => {
  const send = (values: Record<string, string>) => {
    for (const [id, value] of Object.entries(values)) field(id).value = value;
    clickButton("Send punishment", menu()!);
  };
  const valid = { target: String(OTHER), duration: "60", sentence: SENTENCE, "success-reduction": "10", "failure-addition": "5" };

  beforeEach(() => {
    addCharacter();
    openTimeoutPunishmentMenu();
  });

  it("lists everyone but the player", () => {
    expect([...document.querySelectorAll("#abcl-timeout-target option")].map(option => option.textContent)).toEqual(["Select a target", "Robin"]);
  });

  it("opens only once and can be closed", () => {
    openTimeoutPunishmentMenu();
    expect(document.querySelectorAll("#abcl-timeout-menu")).toHaveLength(1);
    clickButton("Close", menu()!);
    expect(menu()).toBeNull();
  });

  it("asks the target", () => {
    send(valid);
    expect(menu()).toBeNull();
    expect(sentEvents()).toEqual([
      {
        event: "request",
        target: OTHER,
        data: { senderMemberNumber: ME, targetMemberNumber: OTHER, durationSeconds: 60, sentence: SENTENCE, successReduction: 10, failureAddition: 5 },
      },
    ]);
    expect(chatMessages()).toEqual(["(local) Punishment sent to Robin. They need to accept it."]);
  });

  it.each([
    ["target", "", "Please select a valid target for the timeout."],
    ["duration", "0", "Duration must be a positive number of seconds."],
    ["sentence", "   ", "The sentence cannot be blank."],
    ["success-reduction", "0", "Success reduction must be a positive number of seconds."],
    ["failure-addition", "-1", "Failure addition must be a positive number of seconds."],
  ])("rejects an invalid %s", (id, value, message) => {
    send({ ...valid, [id]: value });
    expect(chatMessages()).toEqual([`(local) ${message}`]);
    expect(menu()).not.toBeNull();
    expect(sentEvents()).toBeEmpty();
  });

  it("does not allow pasting the sentence", () => {
    for (const name of ["paste", "copy", "cut"]) {
      const event = new Event(name, { cancelable: true });
      field("sentence").dispatchEvent(event);
      expect(event.defaultPrevented, name).toBeTrue();
    }
  });
});

describe("being punished", () => {
  const request = { senderMemberNumber: OTHER, targetMemberNumber: ME, durationSeconds: 60, sentence: SENTENCE, successReduction: 10, failureAddition: 5 };
  beforeEach(() => void addCharacter());

  it("has to be accepted", () => {
    receiveEvent("request", request);
    expect(prompt()!.textContent).toContain(SENTENCE);
    expect(game()).toBeNull();
    clickButton("Accept", prompt()!);
    expect(prompt()).toBeNull();
    expect(game()).not.toBeNull();
    expect(getActiveTimeout(ME)).toMatchObject({ durationSeconds: 60, sentence: SENTENCE });
    expect(sentEvents()).toEqual([{ event: "accept", target: OTHER, data: request }]);
  });

  it("can be declined", () => {
    receiveEvent("request", request);
    clickButton("Decline", prompt()!);
    expect([prompt(), game()]).toEqual([null, null]);
    expect(sentEvents()).toEqual([{ event: "decline", target: OTHER, data: { senderMemberNumber: OTHER, targetMemberNumber: ME } }]);
    expect(chatMessages()).toEqual(["(local) You turned down the timeout lines punishment from Robin."]);
  });

  it("asks only once at a time", () => {
    receiveEvent("request", request);
    receiveEvent("request", request);
    expect(document.querySelectorAll(`[id="abcl-timeout-prompt-${ME}"]`)).toHaveLength(1);
  });

  it.each<[string, Partial<Record<keyof typeof request, unknown>>]>([
    ["meant for someone else", { targetMemberNumber: OTHER }],
    ["in someone else's name", { senderMemberNumber: 3000 }],
    ["with a blank sentence", { sentence: "  " }],
    ["with something else as a sentence", { sentence: { html: "<b>" } }],
    ["with a very long sentence", { sentence: "x".repeat(501) }],
    ["with a negative duration", { durationSeconds: -1 }],
    ["with a text as duration", { durationSeconds: "60" }],
    ["without a reduction", { successReduction: undefined }],
  ])("ignores requests %s", (_, change) => {
    receiveEvent("request", { ...request, ...change });
    expect(prompt()).toBeNull();
  });

  it.each(["accept", "decline"])("tells the sender about the answer (%s)", answer => {
    receiveEvent(answer, { senderMemberNumber: ME, targetMemberNumber: OTHER });
    receiveEvent(answer, { senderMemberNumber: 3000, targetMemberNumber: OTHER });
    expect(chatMessages()).toEqual([`(local) Robin ${answer === "accept" ? "accepted" : "declined"} the timeout punishment.`]);
  });

  it("does not start on behalf of others", () => {
    const other = addCharacter({ memberNumber: 3000 });
    beginTimeoutPunishment(other, 60, SENTENCE);
    expect(game()).toBeNull();
    requestTimeoutPunishment(other, 60, SENTENCE);
    clickButton("Accept");
    clickButton("Decline");
    expect(sentEvents()).toBeEmpty();
  });
});

describe("writing lines", () => {
  beforeEach(() => beginTimeoutPunishment(Player, 60, SENTENCE, 25, 5));

  it("counts down and ends with the time", () => {
    expect(timer()).toBe("01:00");
    jest.advanceTimersByTime(1000);
    expect(timer()).toBe("00:59");
    jest.advanceTimersByTime(59_000);
    expect(status()).toBe("Finished.");
    expect(publicMessages()).toHaveLength(1);
    expect(publicMessages()[0]).toContain("failed the timeout writing punishment");
    expect(getActiveTimeout(ME)).toBeUndefined();
    jest.advanceTimersByTime(2500);
    expect(game()).toBeNull();
  });

  it("gets shorter with each line until it is over", () => {
    type(SENTENCE);
    expect([timer(), field("input").value]).toEqual(["00:35", ""]);
    type(SENTENCE.toUpperCase());
    expect(timer()).toBe("00:10");
    type(SENTENCE);
    expect(status()).toBe("Completed.");
    expect(publicMessages()[0]).toContain("completed the timeout writing punishment");
    expect(field("input").disabled).toBeTrue();
    expect(chatMessages().at(-1)).toContain("You made it through the punishment");
  });

  it("gets longer with a mistake", () => {
    type("I will");
    expect(timer()).toBe("01:00");
    expect(document.querySelector(".timeout-line-typed")!.textContent).toBe("I will");
    expect(document.querySelector(".timeout-line-ghost")!.textContent).toBe(" behave");
    type("I will not");
    expect([timer(), field("input").value]).toEqual(["01:05", ""]);
    expect(status()).toBe("Mistake! +5 seconds. Start over.");
  });

  it("can be stopped early", () => {
    clickButton("I am done waiting", game()!);
    expect(publicMessages()[0]).toContain("stopped the timeout punishment early");
    expect(getActiveTimeout(ME)).toBeUndefined();
    jest.advanceTimersByTime(60_000);
    expect(publicMessages()).toHaveLength(1);
  });

  it("does not run twice at once", () => {
    beginTimeoutPunishment(Player, 60, "Something else");
    expect(document.querySelectorAll("#abcl-timeout-lines-minigame")).toHaveLength(1);
    expect(getActiveTimeout(ME)!.sentence).toBe(SENTENCE);
  });

  it("does not allow pasting", () => {
    for (const name of ["paste", "copy", "cut", "contextmenu", "drop"]) {
      const event = new Event(name, { cancelable: true });
      field("input").dispatchEvent(event);
      expect(event.defaultPrevented, name).toBeTrue();
    }
  });
});

it("corrects invalid values", () => {
  const { targetMemberNumber, durationSeconds, sentence, successReduction, failureAddition } = new TimeoutLinesGame(undefined, 1, "  ", 0, -3);
  expect([targetMemberNumber, durationSeconds, sentence, successReduction, failureAddition]).toEqual([ME, 5, "I will be good.", 1, 1]);
});
