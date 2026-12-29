import { chatMessages, runCommand } from "../utils/game";

const mockFetch = (status = 204) => jest.spyOn(window, "fetch").mockResolvedValue(new Response(null, { status }));

it("sends the wish and confirms it", async () => {
  const fetch = mockFetch();
  runCommand("abcl-wish", "more", "ducks");
  await jest.advanceTimersByTimeAsync(0);
  expect(JSON.parse(String(fetch.mock.calls[0]![1]!.body)).embeds[0].description).toBe("more ducks");
  expect(chatMessages()).toEqual([expect.stringMatching(/^\(local\) Wish received\. ./)]);
});

it("asks for a wish when there is none", () => {
  const fetch = mockFetch();
  runCommand("abcl-wish");
  expect(chatMessages()).toHaveLength(1);
  expect(fetch).not.toHaveBeenCalled();
});

it("limits the length to 4,000 characters", async () => {
  const fetch = mockFetch();
  runCommand("abcl-wish", "x".repeat(4001));
  expect(chatMessages()).toEqual(["(local) Your wish must be 4,000 characters or fewer."]);
  expect(fetch).not.toHaveBeenCalled();
  runCommand("abcl-wish", "x".repeat(4000));
  await jest.advanceTimersByTimeAsync(0);
  expect(fetch).toHaveBeenCalledOnce();
});

it("tells when sending failed", async () => {
  mockFetch(500);
  runCommand("abcl-wish", "ducks");
  await jest.advanceTimersByTimeAsync(0);
  expect(chatMessages()).toEqual(["(local) The diaper goddess is having technical issues right now~"]);
});
