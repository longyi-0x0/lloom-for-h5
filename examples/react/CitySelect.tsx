import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./city.css";

export default function CitySelect({ value, expanded }: { value: string; expanded: boolean }) {
  const [city, setCity] = useState(value);
  const [open, setOpen] = useState(expanded);
  const trigger = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!open) return;
    const align = () => {
      const rect = trigger.current!.getBoundingClientRect();
      setPosition({ left: rect.left + scrollX, top: rect.bottom + scrollY + 8 });
    };
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    align();
    window.addEventListener("resize", align);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("resize", align);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  return <div style={{ height: open ? 176 : 40 }}>
    <button ref={trigger} className="city" aria-expanded={open} onClick={() => setOpen(!open)}>
      {city}<svg width="16" height="10" aria-hidden><path d="M1 1l6 6 6-6" fill="none" stroke="#69728a" strokeWidth="1.6" /></svg>
    </button>
    {open && createPortal(<div className="cities" style={position}>
      {["北京", "上海", "广州"].map(name =>
        <button key={name} aria-pressed={name === city} onClick={() => {
          setCity(name); setOpen(false); trigger.current?.focus();
        }}>{name}{city === name && <span aria-hidden>✓</span>}</button>)}
    </div>, document.body)}
  </div>;
}
