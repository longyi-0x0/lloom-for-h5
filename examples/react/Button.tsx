import { useState, type ReactNode } from "react";

export function Button({ children, disabled }: { children: ReactNode; disabled: boolean }) {
  const [confirmed, setConfirmed] = useState(false);
  return <button type="button" disabled={disabled} onClick={() => setConfirmed(!confirmed)} style={{
    width: 120, height: 40, border: 0, borderRadius: 8,
    background: "#604bef", color: "#fff", fontSize: 14, opacity: disabled ? 0.5 : 1,
  }}>{confirmed ? "已确认" : children}</button>;
}
