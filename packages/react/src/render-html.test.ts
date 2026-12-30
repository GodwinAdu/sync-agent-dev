// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { renderMarkdown } from "./customer-chat-components";
import { renderChecklist } from "./chat";

function parse(html: string): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = html;
  return el;
}

describe("text from the model or the database can't add code to the page", () => {
  it.each([
    "[x](javascript:alert(1))",
    "[x](JavaScript:alert(1))",
    "[x](data:text/html,hi)",
    "[x](//evil.example)",
  ])("leaves %s as plain text", (text) => {
    expect(parse(renderMarkdown(text)).querySelector("a")).toBeNull();
  });

  it("keeps a quote inside the link address", () => {
    const link = parse(renderMarkdown('[x](https://a.example/"onmouseover="alert(1)//)')).querySelector("a")!;
    expect(link.getAttributeNames().sort()).toEqual(["href", "rel", "target"]);
  });

  it("still renders normal links", () => {
    const link = parse(renderMarkdown("[Docs](https://a.example/?a=1&b=2)")).querySelector("a")!;
    expect(link.getAttribute("href")).toBe("https://a.example/?a=1&b=2");
  });

  it("escapes every kind of checklist line", () => {
    const img = '<img src=x onerror="alert(1)">';
    const el = parse(renderChecklist(`${img}\n- [ ] ${img}\n- [x] ${img}`)!.html);
    expect(el.querySelector("img")).toBeNull();
    expect(el.textContent).toContain(img);
  });
});
