// Keeps declarative actions behaviour-identical to the hand-written action files they
// replaced: same criteria composition, step order, TextCache keys and command/listener
// registration. See docs/2026-12-29-actions-to-json-plan.md (§5.1).

import { ActivityImageSetting } from "@sugarch/bc-activity-manager";
import { ABCLTarget, CombinedAction, CriteriaResult, PluginServerChatRoomMessage } from "src/types/types";
import { CHECKS, CheckName } from "./actionCheck";
import { ComposePrerequisites, Prerequisiter, Printable, RunAction } from "./actionLoader";
import type { DeclarativeAction, DeclarativeTarget, MessageStep, Step } from "./actionSchema";
import { ACTION_DATA, DataActionId } from "./actions/data";
import { sendDataToAction } from "./hooks";
import { logger } from "./logger";
import { getDiaperVerb, updateDiaperColor } from "./player/diaper";
import { abclPlayer } from "./player/player";
import { getCharacter, replace_template, sendABCLAction, targetInputExtractor } from "./player/playerUtils";
import { syncData } from "./settings";
import { grammar } from "./tracery";

const HOOKS = {
  updateDiaperColor: () => updateDiaperColor(true),
  syncData: () => syncData(),
} satisfies Record<string, () => void>;
export type HookName = keyof typeof HOOKS;

export type DeclarativeListeners = { [K in keyof typeof ACTION_DATA as (typeof ACTION_DATA)[K]["tag"]]: void };

const lazyCheck =
  (name: CheckName) =>
  (player: Character): CriteriaResult =>
    CHECKS[name](player);

function toTarget(t: DeclarativeTarget): ABCLTarget {
  switch (t.mode) {
    case "self":
      return ABCLTarget.Self(t.group, t.label);
    case "others":
      return ABCLTarget.Others(t.group, t.label);
    case "any":
      return ABCLTarget.Any(t.group, t.label, t.label);
  }
}

function sendMessage(m: MessageStep, actor: Character) {
  const target = m.sendToTarget === false ? undefined : actor;
  if (m.kind === "grammar") {
    sendABCLAction(grammar.flatten(`#${m.key}#`, false, Player, actor), undefined, m.type, target);
    return;
  }
  const isSelf = actor.MemberNumber === Player.MemberNumber;
  let text: string = isSelf && m.self !== undefined ? m.self : m.other;
  if (text.includes("{diaper")) {
    const verb = `${getDiaperVerb(Player)}`;
    const sound = verb === "dry" ? "crinkles" : "sloshes";
    text = text.replaceAll("{diaperVerb}", verb).replaceAll("{diaperSound}", sound);
  }
  sendABCLAction(replace_template(text, actor), undefined, m.type, target);
}

function runSteps(steps: readonly Step[], actor: Character) {
  for (const s of steps) {
    switch (s.do) {
      case "message":
        sendMessage(s, actor);
        break;
      case "expressions":
        if (Player.ABCL.Settings.ExpressionsByActivities) for (const e of s.list) CharacterSetFacialExpression(Player, e.group, e.expression, e.timer);
        break;
      case "stat":
        if ("set" in s) abclPlayer.stats[s.stat] = s.set;
        else abclPlayer.stats[s.stat] += s.scaleByRegressionModifier ? s.add * abclPlayer.stats.MentalRegressionModifier : s.add;
        break;
      case "arousal":
        ActivityEffectFlat(s.source === "actor" ? actor : Player, Player, s.amount, s.zone, 1);
        break;
      case "incontinenceAccident":
        if (abclPlayer.stats.Incontinence > Math.random()) s.kind === "wet" ? abclPlayer.attemptWetting() : abclPlayer.attemptSoiling();
        break;
      case "hook":
        HOOKS[s.name]();
        break;
    }
  }
}

function buildDeclarativeAction(id: DataActionId, def: DeclarativeAction) {
  const InsertCriteria = ComposePrerequisites(...def.prerequisites.silent.map(lazyCheck));
  const Criteria = Printable(ComposePrerequisites(InsertCriteria, ...(def.prerequisites.printable ?? []).map(lazyCheck)));
  const perform = (actor: Character) => runSteps(def.steps, actor);
  const request = (target: Character) => {
    if (target.MemberNumber !== Player.MemberNumber) {
      if (def.onRequestToOther) runSteps(def.onRequestToOther, target);
      return sendDataToAction(def.tag, undefined, target.MemberNumber);
    }
    perform(target);
  };
  const image = def.activity.image === undefined ? `${id}.png` : def.activity.image;
  const cmd = def.command;

  const action: CombinedAction = {
    activity: {
      Name: def.activity.name,
      Target: def.activity.targets.map(toTarget),
      MaxProgress: def.activity.maxProgress,
      Prerequisite: [Prerequisiter(InsertCriteria), Prerequisiter(Criteria, true)],
      ...(image !== null && { useImage: <ActivityImageSetting>`${publicURL}/activity/${image}` }),
      run: (_player, _sender, info) => RunAction(info, request),
      Criteria,
    },
    command: cmd && {
      Tag: cmd.tag,
      Description: cmd.description,
      Action: (_args, _msg, parsed) => {
        if (!cmd) return;
        const character = cmd.target === "argument" ? (targetInputExtractor(parsed) ?? Player) : Player;
        if (!Criteria(character).isOk()) return;
        request(character);
      },
    },
    listeners: {
      [def.tag]: ({ Sender }: PluginServerChatRoomMessage) => perform(getCharacter(Sender!) ?? Player),
    } as CombinedAction["listeners"],
  };
  return { action, perform, request, Criteria };
}

export type BuiltAction = ReturnType<typeof buildDeclarativeAction>;

function assertDataValid(): void {
  const tags = new Set<string>();
  const commandTags = new Set<string>();
  for (const [id, def] of Object.entries(ACTION_DATA) as [DataActionId, DeclarativeAction][]) {
    if (tags.has(def.tag)) throw new Error(`[ABCL] Duplicate declarative action tag: "${def.tag}" (${id})`);
    tags.add(def.tag);
    if (def.command) {
      if (commandTags.has(def.command.tag)) throw new Error(`[ABCL] Duplicate declarative command tag: "${def.command.tag}" (${id})`);
      commandTags.add(def.command.tag);
    }
    if (def.prerequisites.silent.length === 0) throw new Error(`[ABCL] Declarative action "${id}" has no silent prerequisites`);
    const messageSteps = def.steps.filter(s => s.do === "message").length;
    if (messageSteps !== 1) throw new Error(`[ABCL] Declarative action "${id}" must have exactly one message step, found ${messageSteps}`);
    const replacedBuildWords = ["public" + "URL", "mod" + "Version", "mod" + "Identifier", "bc" + "Mod" + "Name", "mod" + "Repo"];
    for (const word of replacedBuildWords) {
      if (JSON.stringify(def).includes(word)) throw new Error(`[ABCL] Declarative action "${id}" contains "${word}" in its data`);
    }
  }
}

assertDataValid();

export function assertActionsUnique(all: readonly CombinedAction[]): void {
  const listenerKeys = new Set<string>();
  const commandTags = new Set<string>();
  for (const action of all) {
    for (const key of Object.keys(action.listeners ?? {})) {
      if (listenerKeys.has(key)) throw new Error(`[ABCL] Duplicate action listener key: "${key}"`);
      listenerKeys.add(key);
    }
    if (action.command) {
      if (commandTags.has(action.command.Tag)) throw new Error(`[ABCL] Duplicate command tag: "${action.command.Tag}"`);
      commandTags.add(action.command.Tag);
    }
  }
}

export const dataActions = {} as Record<DataActionId, BuiltAction>;
for (const [id, def] of Object.entries(ACTION_DATA) as [DataActionId, DeclarativeAction][]) {
  dataActions[id] = buildDeclarativeAction(id, def);
}

logger.debug(`Registered ${Object.keys(dataActions).length} declarative actions`);
