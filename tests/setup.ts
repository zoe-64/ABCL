import * as matchers from "jest-extended";
// Must stay the first src import: the modules import each other in cycles that only resolve from this entry point.
import "src/main";
import { syncData } from "src/core/settings";
import { bootMod, resetGame } from "./utils/game";

expect.extend(matchers);

// Captured here because tests may replace the export with a spy.
const pendingSync = syncData;

// Each test starts on a later day so that cooldowns held in module scope never leak from one test into the next.
const DAY = 24 * 60 * 60 * 1000;
let now = new Date("2030-01-01T12:00:00Z").getTime();
const startFakeClock = () => jest.useFakeTimers({ now: (now += DAY), doNotFake: ["nextTick", "queueMicrotask", "performance"] });

beforeAll(async () => {
  startFakeClock();
  await bootMod();
});

beforeEach(async () => {
  startFakeClock();
  await resetGame();
});

afterEach(() => {
  pendingSync.cancel();
  jest.clearAllTimers();
  Reflect.deleteProperty(window, "LITTLISH_CLUB");
  const requests = blockedRequests.splice(0);
  expect(requests, "tests must not reach the network").toEqual([]);
});
