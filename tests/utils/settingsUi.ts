import { fireEvent } from "@testing-library/preact";

const icon = (parent: Element) => parent.querySelector("img")!.alt;

/** The panel with the given title. Pass `occurrence` when a page uses a title more than once. */
export const panel = (page: Element, title: string, occurrence = 0) => {
  const headings = [...page.querySelectorAll("h2")].filter(heading => heading.textContent === title);
  if (!headings[occurrence]) throw new Error(`No panel "${title}" (#${occurrence})`);
  // Everything but the title and description is in the last child: the control, followed by its lock.
  const [control, lock] = headings[occurrence].parentElement!.lastElementChild!.children;
  return { control: control!, lock };
};

export const isChecked = (page: Element, title: string, occurrence?: number) => icon(panel(page, title, occurrence).control) === "checkmark";
export const toggle = (page: Element, title: string, occurrence?: number) => fireEvent.click(panel(page, title, occurrence).control);

export const toggleLock = (page: Element, title: string) => fireEvent.click(panel(page, title).lock!);
export const isLocked = (page: Element, title: string) => icon(panel(page, title).lock!) === "locked";

/** Picks an option of a button group. */
export const choose = (page: Element, title: string, option: string) => {
  const button = [...panel(page, title).control.querySelectorAll("button")].find(({ textContent }) => textContent === option);
  if (!button) throw new Error(`No option "${option}" in "${title}"`);
  fireEvent.click(button);
};

/** Picks an entry of a drop-down menu. */
export const select = (page: Element, title: string, option: string) => {
  const { control } = panel(page, title);
  fireEvent.click(control.firstElementChild!);
  const entry = control.querySelector(`[data-selected] img[alt="${option}"]`);
  if (!entry) throw new Error(`No entry "${option}" in "${title}"`);
  fireEvent.click(entry);
};

export const leave = (page: Element) => fireEvent.click(page.querySelector(".ABCL-exit-button")!);
