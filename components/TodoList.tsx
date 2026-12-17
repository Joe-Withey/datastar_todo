export type Todo = { id: number; text: string; done: boolean };

export default function TodoList({ todos }: { todos: Todo[] }) {
  return (
    <ul id="todo-list">
      {todos.map((todo) => (
        <li key={todo.id}>
          <input
            type="checkbox"
            checked={todo.done}
            data-on:change={`@post('/todos/${todo.id}/toggle')`}
          />
          {todo.text}
        </li>
      ))}
    </ul>
  );
}
