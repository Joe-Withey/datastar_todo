// Makes this tab's adds take 2s, to show off the loading state in NewTodo.
// $slow is a client signal, sent with every @post; the server never stores it.
export default function SlowToggle() {
  return (
    <label>
      <input type="checkbox" data-bind:slow="" />
      Simulate slowness
    </label>
  );
}
