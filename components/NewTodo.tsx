export default function NewTodo() {
  return (
    <input
      type="text"
      placeholder="What needs doing?"
      data-bind:new-todo=""
      data-on:keydown="evt.key === 'Enter' && $newTodo.trim() && @post('/todos')"
    />
  );
}
