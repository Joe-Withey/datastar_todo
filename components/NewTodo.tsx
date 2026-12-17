// $saving is true while this input's POST is in flight (until the ack).
// data-preserve-attr stops /subscribe's morph from undoing what the signal set.
export default function NewTodo() {
  return (
    <>
      <input
        type="text"
        placeholder="What needs doing?"
        data-bind:new-todo=""
        data-indicator:saving=""
        data-attr:disabled="$saving"
        data-preserve-attr="disabled"
        data-on:keydown="evt.key === 'Enter' && $newTodo.trim() && @post('/todos')"
      />
      <small data-show="$saving" data-preserve-attr="style" style="display: none" aria-busy="true">
        Saving…
      </small>
    </>
  );
}
