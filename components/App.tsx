import type { State } from "../state.ts";
import NewTodo from "./NewTodo.tsx";
import TodoList from "./TodoList.tsx";
import Filters from "./Filters.tsx";
import SlowToggle from "./SlowToggle.tsx";

// /subscribe re-renders this whole thing on every change and morphs it in by id.
// The data-init stays identical in every render, so the morph never restarts it.
export default function App({ state }: { state: State }) {
  const todos = state.todos.filter((t) =>
    state.filter === "active" ? !t.done : state.filter === "completed" ? t.done : true,
  );
  return (
    <div id="subscribe" data-init="@get('/subscribe')">
      <header style="display: flex; justify-content: space-between; align-items: center">
        <h1>Datastar Todo</h1>
        <SlowToggle slow={state.slow} />
      </header>
      <Filters current={state.filter} left={state.todos.filter((t) => !t.done).length} />
      <NewTodo />
      <TodoList todos={todos} />
    </div>
  );
}
