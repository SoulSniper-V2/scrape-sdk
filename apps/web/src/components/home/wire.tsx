"use client";

import type { CSSProperties, MouseEvent } from "react";
import { wireGradient } from "@/lib/cable";

export interface WireProps {
  name: string;
  color: string;
  on: string;
  index: number;
  /** Where the wire was cut, in px from its left end. */
  cutAt?: number;
  reason?: string;
  active: boolean;
  /** Page text that travels down the wire while it is the one in use. */
  text: string;
  onToggle(x: number): void;
}

const BENDS = [-8, 5, -5, 8, -7, 5, 7, -6, 6, -8];

/** A loose end. Each piece bends a little more than the one before it, so the wire curls. */
function Tip({ left }: { left: number }) {
  return <i className="wire-tip" data-end={left === 1 || undefined}>{left > 1 ? <Tip left={left - 1} /> : null}</i>;
}

/** One conductor. Click to cut it where you clicked; click again to mend it. */
export function Wire({ name, color, on, index, cutAt, reason, active, text, onToggle }: WireProps) {
  const cut = cutAt !== undefined;
  const style = {
    "--wire": wireGradient(color, "to bottom"),
    "--on": on,
    "--x": `${cutAt ?? 0}px`,
    "--bend-l": `${BENDS[index % BENDS.length]}deg`,
    "--bend-r": `${BENDS[(index + 3) % BENDS.length]}deg`,
    "--i": index,
  } as CSSProperties;

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    // Keyboard clicks report 0,0: cut those a little right of the label.
    const x = event.detail === 0 ? Math.min(box.width * 0.36, 420) : event.clientX - box.left;
    onToggle(Math.max(70, Math.min(box.width - 70, x)));
  }

  return (
    <button
      type="button"
      className="wire"
      data-cut={cut || undefined}
      data-active={active || undefined}
      aria-pressed={cut}
      aria-label={cut ? `Mend ${name}` : `Cut ${name}`}
      onClick={toggle}
      style={style}
    >
      {cut ? (
        <>
          <span className="wire-half wire-l"><Tip left={5} /></span>
          <span className="wire-half wire-r"><Tip left={5} /></span>
        </>
      ) : (
        <span className="wire-body">
          {active ? (
            <span className="wire-text" aria-hidden="true">
              <span>{text}</span>
              <span>{text}</span>
            </span>
          ) : null}
        </span>
      )}
      <span className="sleeve">
        {name}
        {cut && reason ? <b>{reason}</b> : null}
      </span>
    </button>
  );
}
