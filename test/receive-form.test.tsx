// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const receiveUnit = vi.fn();
vi.mock("@/app/(app)/stock/receive/actions", () => ({ receiveUnit }));

const { ReceiveForm } = await import("@/components/receive-form");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const sites = [
  { id: 1, name: "Millbrook" },
  { id: 2, name: "Eastgate" },
  { id: 3, name: "Riverside Warehouse" },
];

let container: HTMLDivElement;
let root: Root;

const field = <T extends HTMLElement>(id: string) => container.querySelector<T>(`#${id}`)!;

function change(element: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(element, value);
  element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

beforeEach(() => {
  receiveUnit.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("ReceiveForm after a refused submit", () => {
  it("keeps what was typed and chosen, and shows the error", async () => {
    receiveUnit.mockResolvedValue({ error: "Enter a cost and a price." });
    act(() => root.render(<ReceiveForm sites={sites} defaultSiteId={3} />));

    act(() => {
      change(field<HTMLInputElement>("title"), "Walnut sideboard, 4-door");
      change(field<HTMLSelectElement>("category"), "Storage");
      change(field<HTMLSelectElement>("condition"), "graded_b");
      change(field<HTMLSelectElement>("site"), "1");
      change(field<HTMLInputElement>("cost"), "145");
    });

    await act(async () => {
      container.querySelector("form")!.requestSubmit();
    });

    expect(receiveUnit).toHaveBeenCalledTimes(1);
    const sent = receiveUnit.mock.calls[0]![1] as FormData;
    expect(Object.fromEntries(sent)).toMatchObject({
      title: "Walnut sideboard, 4-door",
      category: "Storage",
      condition: "graded_b",
      cost: "145",
      site: "1",
    });
    expect(container.querySelector('[role="alert"]')?.textContent).toBe("Enter a cost and a price.");
    expect(field<HTMLInputElement>("title").value).toBe("Walnut sideboard, 4-door");
    expect(field<HTMLSelectElement>("category").value).toBe("Storage");
    expect(field<HTMLSelectElement>("condition").value).toBe("graded_b");
    expect(field<HTMLSelectElement>("site").value).toBe("1");
    expect(field<HTMLInputElement>("cost").value).toBe("145");
  });
});
