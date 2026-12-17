import { test, expect } from "bun:test";
import { render } from "preact-render-to-string";
import TodoList from "./TodoList.tsx";

// Every element matching `selector`, as its attributes plus its text. Uses Bun's built-in HTMLRewriter.
function query(html: string, selector: string) {
  const found: { attrs: Record<string, string>; text: string }[] = [];
  new HTMLRewriter()
    .on(selector, {
      element: (el) => void found.push({ attrs: Object.fromEntries(el.attributes), text: "" }),
      text: (chunk) => void (found.at(-1)!.text += chunk.text),
    })
    .transform(html);
  return found;
}

const html = render(
  <TodoList
    todos={[
      { id: 1, text: "Learn Datastar", done: true },
      { id: 2, text: "Build a todo app", done: false },
    ]}
  />,
);

test("renders one item per todo", () => {
  expect(query(html, "li").map((li) => li.text)).toEqual(["Learn Datastar", "Build a todo app"]);
});

test("ticks only the done todos", () => {
  expect(query(html, "input").map((i) => "checked" in i.attrs)).toEqual([true, false]);
});

test("each checkbox posts its own toggle", () => {
  expect(query(html, "input").map((i) => i.attrs["data-on:change"])).toEqual([
    "@post('/todos/1/toggle')",
    "@post('/todos/2/toggle')",
  ]);
});
