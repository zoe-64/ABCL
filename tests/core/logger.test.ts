import { logger } from "src/core/logger";

it.each([
  ["info", "INFO", "log"],
  ["debug", "DEBUG", "debug"],
  ["warn", "WARN", "warn"],
  ["error", "ERROR", "error"],
] as const)("%s() is recorded and printed", (method, level, output) => {
  const print = jest.spyOn(console, output).mockImplementation(() => {});
  logger[method]("message");
  expect(logger.getLogs().at(-1)).toMatchObject({ level, message: "message", version: modVersion });
  expect(print).toHaveBeenCalledWith("%cABCL:", expect.any(String), expect.objectContaining({ message: "message" }));
});

it("keeps the last 100 entries", () => {
  for (let i = 0; i < 150; i++) logger.info(i);
  expect(logger.getLogs()).toHaveLength(100);
  expect(logger.getLogs()[0]!.message).toBe(50);
});
