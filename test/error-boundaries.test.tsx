import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AppError from "@/app/(app)/error";
import GlobalError from "@/app/global-error";
import { RecoveryScreen } from "@/components/recovery-screen";

vi.mock("@/app/globals.css", () => ({}));
vi.mock("@/lib/fonts", () => ({ uiFont: { variable: "ui-var" }, codeFont: { variable: "code-var" } }));

/** Depth-first search of an element tree for the first element of a type, without a DOM. */
function find(node: ReactNode, type: unknown): ReactElement<{ onClick?: () => void }> | null {
  if (!isValidElement<{ children?: ReactNode }>(node)) return null;
  if (node.type === type) return node as ReactElement<{ onClick?: () => void }>;
  const kids = Array.isArray(node.props.children) ? node.props.children : [node.props.children];
  for (const kid of kids) {
    const hit = find(kid, type);
    if (hit) return hit;
  }
  return null;
}

describe("error boundaries", () => {
  it("shows one plain sentence, Try again and a link to the stock list, and no error text", () => {
    const html = renderToStaticMarkup(<RecoveryScreen retry={() => {}} />);
    expect(html).toContain("Something went wrong");
    expect(html).toContain("Try again");
    expect(html).toMatch(/<a [^>]*href="\/stock"[^>]*>Go to stock<\/a>/);
    expect(html).toContain("bg-accent");
  });

  it("Try again calls retry, the callback that re-fetches", () => {
    const retry = vi.fn();
    const button = find(RecoveryScreen({ retry }), "button");
    expect(button).not.toBeNull();
    button!.props.onClick!();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("the app boundary never prints the thrown error's message", () => {
    const error = Object.assign(new Error("connect ECONNREFUSED db.internal:5432"), { digest: "abc" });
    const html = renderToStaticMarkup(AppError({ error, retry: () => {} }));
    expect(html).not.toContain("ECONNREFUSED");
    expect(html).not.toContain("abc");
    expect(html).toContain("Try again");
  });

  it("the global boundary brings its own html and body, and wires retry through", () => {
    const retry = vi.fn();
    const tree = GlobalError({ error: new Error("boom"), retry });
    expect(isValidElement(tree) && tree.type).toBe("html");
    expect((tree as ReactElement<{ className: string }>).props.className).toContain("ui-var code-var");
    const screen = find(tree, RecoveryScreen as never) as unknown as ReactElement<{ retry: () => void }> | null;
    screen?.props.retry();
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
