// The start page of the device tests, in React: a button for each test, and this device's results so far.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { HOW, asText, costTitle, costs, device, minutes, n, saved, type Costs, type Report } from "./report";
import { PART_MINUTES, partQueue } from "./parts";
import { countOf } from "./tanks";

const ALL = "40.low,40.high,125.low,125.high";
type How = Report["how"];
/** the page that runs a test: the version before the move has a folder of its own */
const gameAt = (how: How, more: Record<string, string>) => `${how === "moved" ? "" : "before/"}game.html?${new URLSearchParams({ how, ...more })}`;

// ---- pieces
const Row = ({ children }: { children: ReactNode }) => <div className="v3row">{children}</div>;
const Test = ({ title, about, children }: { title: string; about: string; children: ReactNode }) => (
  <section><h2>{title}</h2><p>{about}</p>{children}</section>
);
/** open the game with a full tank, just to look at it */
const Look = ({ how, tank = "40", gfx = "high", children }: { how: How; tank?: string; gfx?: string; children: ReactNode }) => <a href={gameAt(how, { tank, gfx })}>{children}</a>;
/** measure the tanks in `queue`, one after the other */
function Measure({ how, queue, min, main, children }: { how: How; queue: string; min: string; main?: boolean; children: ReactNode }) {
  const go = () => {
    const [first, ...rest] = queue.split(","), [tank, gfx, part] = first.split(".");
    location.href = gameAt(how, { tank, gfx, min, ...(part ? { part, set: String(Date.now()) } : {}), ...(rest.length ? { queue: rest.join(",") } : {}) });
  };
  return <button className={main ? "main" : undefined} onClick={go}>{children}</button>;
}
const Minutes = ({ value, pick }: { value: string; pick(min: string): void }) => (
  <Row>
    {[["3", "3 minutes each"], ["10", "10 minutes"], ["20", "20 minutes"]].map(([min, label]) => (
      <label key={min}><input type="radio" name="min" checked={min === value} onChange={() => pick(min)} />{label}</label>
    ))}
  </Row>
);

// ---- results
const Heads = ({ of }: { of: string[] }) => <tr>{of.map((t) => <th key={t}>{t}</th>)}</tr>;
/** one result; it opens to its minutes */
function Result({ of: r }: { of: Report }) {
  const [open, setOpen] = useState(false);
  const full = r.kept && r.pets === countOf(r.tank).pets;
  const cells = [HOW[r.how], `${r.tank} gal`, r.gfx === "low" ? "Low" : "High", device(r), n(r.minutes), n(r.total.fps), n(r.total.slowest), n(r.total.low)];
  return (
    <>
      <tr className={full ? undefined : "bad"}>
        {cells.map((c, i) => <td key={i}>{c}</td>)}
        <td>{r.total.hitches} <button aria-expanded={open} onClick={() => setOpen(!open)}>By minute</button></td>
      </tr>
      {open && (
        <tr>
          <td colSpan={9}>
            <table>
              <tbody>
                <Heads of={["Minute", "Average fps", "Slowest 1%", "Longest frame", "Game's work", "Sharpness"]} />
                {minutes(r).map((m) => <tr key={m.m}><td>{m.m}</td><td>{n(m.fps)}</td><td>{n(m.slowest)}</td><td>{n(m.worst, 0)} ms</td><td>{n(m.work)} ms</td><td>{n(m.sharp, 2)}</td></tr>)}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
}
/** one cost test */
const Cost = ({ of: c }: { of: Costs }) => (
  <>
    <p>{costTitle(c)}</p>
    <div className="v3scroll">
      <table>
        <tbody>
          <Heads of={["Left out", "Average fps", "A frame takes", "Longest frame", "Saves"]} />
          {c.rows.map((r, i) => <tr key={i} className={r.ok ? undefined : "bad"}><td>{r.name}</td><td>{n(r.fps)}</td><td>{n(r.ms)} ms</td><td>{n(r.worst, 0)} ms</td><td>{saved(r.saves)}</td></tr>)}
        </tbody>
      </table>
    </div>
  </>
);
function Results({ all }: { all: Report[] }) {
  const [copied, setCopied] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    const text = box.current!;
    text.hidden = false;
    text.select();
    let ok = false;
    try {
      // (over Wi-Fi an iPhone only allows the older way)
      if (navigator.clipboard) await navigator.clipboard.writeText(text.value), (ok = true);
      else ok = document.execCommand("copy");
    } catch { /* the text is there to copy by hand */ }
    setCopied(ok ? "Copied" : "Copy the text below");
  };
  if (!all.length) return <p>None yet.</p>;
  return (
    <>
      {costs(all).reverse().map((c, i) => <Cost key={i} of={c} />)}
      <div className="v3scroll" hidden={all.every((r) => r.part)}>
        <table>
          <tbody>
            <Heads of={["Test", "Tank", "Quality", "Device", "Minutes", "Average fps", "Slowest 10 s", "Slowest 1%", "Hitches"]} />
            {all.filter((r) => !r.part).map((r, i) => <Result key={r.when + i} of={r} />).reverse()}
          </tbody>
        </table>
      </div>
      <Row><button onClick={copy}>{copied || "Copy all as text"}</button></Row>
      <textarea ref={box} readOnly hidden aria-label="Results as text" value={asText(all)} />
    </>
  );
}

// ---- the page
function Menu({ results }: { results: Report[] }) {
  const [min, setMin] = useState("3");
  useEffect(() => {
    if (results.length && location.hash === "#results") document.getElementById("results")!.scrollIntoView();
  }, []);
  return (
    <main>
      <h1>Vivaria device tests</h1>
      <p>These run beside the game and can't reach your saved game. The frame rates only mean something on the real laptop and iPhone.</p>
      <Test title="1. Speed test" about="Measures the game with a full tank, as it was before step 3 moved it into React Three Fiber. Leave the page alone while it runs: the results come back here by themselves. On a laptop, plug in the charger. On an iPhone, set Auto-Lock to Never first (Settings, Display & Brightness).">
        <Minutes value={min} pick={setMin} />
        <Row><Measure how="today" queue={ALL} min={min} main>Run all four</Measure></Row>
        <Row>{ALL.split(",").map((one) => <Measure key={one} how="today" queue={one} min={min}>{one.replace(".low", " gal, Low").replace(".high", " gal, High")}</Measure>)}</Row>
      </Test>
      <Test title="2. Look test" about="Reflections and soft shading beside today's look. Drag the line in the middle, and follow a pet to see it close up.">
        <Row><Look how="look">40 gal, High</Look><Look how="look" tank="125">125 gal, High</Look><Look how="look" gfx="low">40 gal, Low</Look></Row>
        <p>And what it costs:</p>
        <Row><Measure how="look" queue={ALL} min={min}>Measure the new look</Measure></Row>
      </Test>
      <Test title="3. Touch test" about="A fish pushing through a plant whose leaves bend and come back.">
        <Row><a href="touch.html">Open</a></Row>
      </Test>
      <Test title="4. React Three Fiber test" about="React Three Fiber is the library that lets React run the 3D tank. It should look just like the version before the move.">
        <Row><Look how="fiber">Look at it</Look><Look how="today">Look at it before the move</Look></Row>
        <Row><Measure how="fiber" queue={ALL} min={min}>Measure it</Measure></Row>
      </Test>
      <Test title="5. After the move" about="The game as it is now, running in React Three Fiber (step 3). It should be as fast as test 1, and look the same.">
        <Row><Look how="moved">Look at it</Look><Look how="today">Look at it before the move</Look></Row>
        <Row><Measure how="moved" queue={ALL} min={min} main>Measure it</Measure></Row>
      </Test>
      <Test title="6. What each part costs" about="The game as it is now on Low, measured 13 times for half a minute, each time with one thing left out or done the old way (it will look odd). Leave it alone for about 10 minutes: the results come back here by themselves. Plug in the charger and keep the window in front.">
        <Row>
          <Measure how="moved" queue={partQueue("40")} min={PART_MINUTES} main>40 gal, Low</Measure>
          <Measure how="moved" queue={partQueue("125")} min={PART_MINUTES}>125 gal, Low</Measure>
        </Row>
      </Test>
      <section id="results"><h2>Results</h2><Results all={results} /></section>
    </main>
  );
}

const results = (await (await fetch("/results")).json()) as Report[];
createRoot(document.getElementById("root")!).render(<Menu results={results} />);
