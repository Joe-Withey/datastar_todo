// Makes adding a todo take 2s, to show off the loading state in NewTodo.
export default function SlowToggle({ slow }: { slow: boolean }) {
  return (
    <label>
      <input type="checkbox" checked={slow} data-on:change="@post('/slow')" />
      Simulate slowness
    </label>
  );
}
