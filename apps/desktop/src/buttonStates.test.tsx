import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import { StartScreen } from "./StartScreen";

const style = (el: Element) => getComputedStyle(el);

function resolved(property: "color" | "backgroundColor", token: string): string {
  const el = document.createElement("span");
  el.style[property] = `var(${token})`;
  document.body.append(el);
  const value = style(el)[property];
  el.remove();
  return value;
}

function Buttons() {
  return (
    <div>
      <button type="button" className="btn primary" disabled>
        Create
      </button>
      <button type="button" className="btn secondary" disabled>
        Cancel
      </button>
      <button type="button" className="btn danger">
        Empty Trash
      </button>
      <button type="button" className="btn secondary">
        Choose…
      </button>
    </div>
  );
}

test("a disabled button takes the disabled fill and label instead of dimming", async () => {
  await render(<Buttons />);
  for (const name of ["Create", "Cancel"]) {
    const el = page.getByRole("button", { name }).element();
    expect(style(el).opacity).toBe("1");
    expect(style(el).color).toBe(resolved("color", "--lz-text-disabled"));
    expect(style(el).backgroundColor).toBe(resolved("backgroundColor", "--lz-bg-disabled"));
    expect(style(el).cursor).toBe("default");
  }
});

test("buttons press by the press token, and a disabled button never does", async () => {
  await render(<Buttons />);
  expect(style(document.documentElement).getPropertyValue("--lz-scale-press").trim()).toBe("0.97");
  const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]);
  const press = rules.find(
    (rule) => rule instanceof CSSStyleRule && rule.selectorText.startsWith(".btn:active"),
  ) as CSSStyleRule;
  expect(press.selectorText).toContain(":not([disabled])");
  expect(press.style.transform).toBe("scale(var(--lz-scale-press))");
});

test("the danger button hovers to the danger hover colour", async () => {
  await render(<Buttons />);
  const danger = page.getByRole("button", { name: "Empty Trash" });
  expect(style(danger.element()).color).toBe(resolved("color", "--lz-danger"));
  await danger.hover();
  expect(style(danger.element()).color).toBe(resolved("color", "--lz-danger-hover"));
});

test("the danger hover and disabled label resolve in the dark theme too", async () => {
  document.documentElement.setAttribute("data-theme", "dark");
  try {
    await render(<Buttons />);
    const danger = page.getByRole("button", { name: "Empty Trash" });
    await danger.hover();
    expect(style(danger.element()).color).toBe(resolved("color", "--lz-danger-hover"));
    expect(resolved("color", "--lz-danger-hover")).toBe("rgb(245, 163, 156)");
    expect(style(page.getByRole("button", { name: "Create" }).element()).color).toBe(
      "rgb(154, 160, 171)",
    );
  } finally {
    document.documentElement.removeAttribute("data-theme");
  }
});

test("the first recent row has no standing fill and Enter opens a focused row", async () => {
  const onOpenRecent = vi.fn();
  await render(
    <StartScreen
      recent={["/a/One", "/a/Two"]}
      onNew={vi.fn()}
      onOpen={vi.fn()}
      onOpenRecent={onOpenRecent}
    />,
  );
  const first = page.getByRole("button", { name: /One/ }).element();
  expect(style(first).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  for (let i = 0; i < 6 && document.activeElement !== first; i++) await userEvent.tab();
  expect(document.activeElement).toBe(first);
  expect(style(first).outlineStyle).toBe("solid");
  await userEvent.keyboard("{Enter}");
  expect(onOpenRecent).toHaveBeenCalledWith("/a/One");
});
