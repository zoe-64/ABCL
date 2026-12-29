import { fireEvent, render } from "@testing-library/preact";
import { ButtonGroup } from "src/screens/components/buttonGroup";
import { Checkbox } from "src/screens/components/checkbox";
import { DropDown } from "src/screens/components/dropDown";
import { LockWidget } from "src/screens/components/lockWidget";
import { MetabolismBar } from "src/screens/components/metabolismDropDown";
import { SettingPanel } from "src/screens/components/settingPanel";
import { ValueBar } from "src/screens/components/valueBar";

const images = (container: Element) => [...container.querySelectorAll("img")].map(image => image.alt);

describe("Checkbox", () => {
  it.each([
    [true, false, "checkmark"],
    [false, false, "crossmark"],
    [true, true, "crossmark"],
    [false, true, "checkmark"],
  ])("checked: %s, inverted: %s shows a %s", (checked, inverted, icon) => {
    const { container } = render(<Checkbox checked={checked} setChecked={() => {}} inverted={inverted} showLock={false} />);
    expect(images(container)).toEqual([icon]);
  });

  it("reports the opposite value on click", () => {
    const setChecked = jest.fn();
    const { container } = render(<Checkbox checked={true} setChecked={setChecked} />);
    fireEvent.click(container.firstElementChild!);
    expect(setChecked).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("cannot be changed by its owner when locked, but by a caregiver", () => {
    const setChecked = jest.fn();
    const view = render(<Checkbox checked={true} setChecked={setChecked} locked opaqueLock />);
    fireEvent.click(view.container.firstElementChild!);
    expect(setChecked).not.toHaveBeenCalled();
    view.rerender(<Checkbox checked={true} setChecked={setChecked} locked />);
    fireEvent.click(view.container.firstElementChild!);
    expect(setChecked).toHaveBeenCalledOnce();
  });
});

describe("LockWidget", () => {
  it("shows and toggles the lock", () => {
    const setLocked = jest.fn();
    const view = render(<LockWidget locked={true} setLocked={setLocked} size={2} />);
    expect(images(view.container)).toEqual(["locked"]);
    fireEvent.click(view.container.firstElementChild!);
    expect(setLocked).toHaveBeenLastCalledWith(false);
    view.rerender(<LockWidget locked={false} setLocked={setLocked} size={2} opaque />);
    expect(images(view.container)).toEqual(["unlocked"]);
    fireEvent.click(view.container.firstElementChild!);
    expect(setLocked).toHaveBeenLastCalledWith(true);
  });

  it("does nothing on click when it is only a display", () => {
    const { container } = render(<LockWidget locked={true} size={2} />);
    expect(() => fireEvent.click(container.firstElementChild!)).not.toThrow();
  });
});

describe("ButtonGroup", () => {
  const props = { options: ["Deny", "Ask", "Allow"], value: "Ask" };

  it("marks the selected option and reports a new one", () => {
    const setValue = jest.fn();
    const { getByText } = render(<ButtonGroup {...props} setValue={setValue} />);
    expect(getByText("Ask").dataset.selected).toBe("true");
    expect(getByText("Deny").dataset.selected).toBe("false");
    fireEvent.click(getByText("Allow"));
    expect(setValue).toHaveBeenCalledExactlyOnceWith("Allow");
  });

  it("is disabled when locked", () => {
    const { getByText } = render(<ButtonGroup {...props} setValue={() => {}} locked opaqueLock />);
    expect((getByText("Allow") as HTMLButtonElement).disabled).toBeTrue();
  });
});

describe("DropDown", () => {
  const options = ["a", "b", "c"].map(value => ({ value, children: <span>{value}</span> }));
  const texts = (container: Element) => [...container.querySelectorAll("span")].map(({ textContent }) => textContent);

  it("opens, reports the choice and closes", () => {
    const setValue = jest.fn();
    const { container, getByText } = render(<DropDown options={options} value="b" setValue={setValue} />);
    expect(texts(container)).toEqual(["b"]);
    fireEvent.click(getByText("b"));
    expect(texts(container)).toEqual(["b", "a", "c"]);
    fireEvent.click(getByText("c"));
    expect(setValue).toHaveBeenCalledExactlyOnceWith("c");
    expect(texts(container)).toEqual(["b"]);
  });

  it("closes when clicking elsewhere, but not inside", () => {
    const { container, getByText } = render(<DropDown options={options} value="b" setValue={() => {}} />);
    fireEvent.click(getByText("b"));
    fireEvent.mouseDown(getByText("a"));
    expect(texts(container)).toHaveLength(3);
    fireEvent.mouseDown(document.body);
    expect(texts(container)).toHaveLength(1);
  });

  it("does not open when locked", () => {
    const { container, getByText } = render(<DropDown options={options} value="b" setValue={() => {}} locked opaqueLock />);
    fireEvent.click(getByText("b"));
    expect(texts(container)).toHaveLength(1);
  });
});

it("MetabolismBar offers all speeds", () => {
  const setValue = jest.fn();
  const { container, getByText } = render(<MetabolismBar value="Normal" setValue={setValue} />);
  fireEvent.click(getByText("Normal"));
  expect(images(container).filter(name => !name.includes("lock"))).toEqual(["Normal", "Disabled", "Slow", "Fast", "Faster", "Fastest"]);
  fireEvent.click(getByText("Faster"));
  expect(setValue).toHaveBeenCalledExactlyOnceWith("Faster");
});

it("SettingPanel shows title, description and content", () => {
  const view = render(
    <SettingPanel title="Title" description="Description">
      <i>Content</i>
    </SettingPanel>,
  );
  expect(view.container.textContent).toBe("TitleDescriptionContent");
  view.rerender(<SettingPanel title="Title" />);
  expect(view.container.querySelector("p")).toBeNull();
});

describe("ValueBar", () => {
  const widths = (container: Element) =>
    [".bar-section", ".striped-bar-section", ".striped-section"].map(selector => getComputedStyle(container.querySelector(selector)!).width);

  it("shows the rounded percentage", () => {
    const { container } = render(<ValueBar value={0.456} label="Wetness" />);
    expect(container.textContent).toBe("Wetness46%");
  });

  it("splits the part above the limit into the striped section", () => {
    const { container } = render(<ValueBar value={0.75} label="Bladder" stripedSection={0.5} />);
    expect(widths(container)).toEqual(["50%", "25%", "50%"]);
  });
});
