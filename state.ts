import type { Todo } from "./components/TodoList.tsx";

export const filters = ["all", "active", "completed"] as const;
export type Filter = (typeof filters)[number];
export type State = { todos: Todo[]; filter: Filter; slow: boolean };

export const state: State = {
  todos: [
    { id: 1, text: "Learn Datastar", done: false },
    { id: 2, text: "Build a todo app", done: false },
  ],
  filter: "all",
  slow: false,
};

let nextId = state.todos.length + 1;

export function addTodo(text: string) {
  state.todos.push({ id: nextId++, text, done: false });
  notify();
}

export function toggleTodo(id: number) {
  const todo = state.todos.find((t) => t.id === id);
  if (!todo) return false;
  todo.done = !todo.done;
  notify();
  return true;
}

export const isFilter = (f: unknown): f is Filter => filters.includes(f as Filter);

export function setFilter(filter: Filter) {
  if (state.filter === filter) return;
  state.filter = filter;
  notify();
}

export function toggleSlow() {
  state.slow = !state.slow;
  notify();
}

const listeners = new Set<() => void>();

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Call after changing `state` to push the new render to every subscriber.
export function notify() {
  for (const fn of listeners) fn();
}
