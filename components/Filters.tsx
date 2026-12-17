import { filters, type Filter } from "../state.ts";

// Real links, but clicking stays on the page: update the querystring, then post.
export default function Filters({ current, left }: { current: Filter; left: number }) {
  return (
    <nav>
      <ul>
        <li>{left} left</li>
      </ul>
      <ul>
        {filters.map((f) => (
          <li key={f}>
            <a
              href={`?filter=${f}`}
              aria-current={f === current ? "page" : undefined}
              data-on:click={`evt.preventDefault(); history.replaceState(null, '', el.href); @post('/filter/${f}')`}
            >
              {f}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
