import { useEffect, useState } from "react";

export function DialogBox({ text, onDone }: { text: string; onDone?: () => void }) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    setShown("");
    let i = 0;
    const id = setInterval(() => {
      i++;
      setShown(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(id);
        onDone?.();
      }
    }, 22);
    return () => clearInterval(id);
  }, [text]);

  return (
    <div className="dialog-box w-full h-full flex items-center">
      <div className="flex-1 leading-relaxed text-shadow-pixel">{shown}</div>
      <span className="ml-2 text-pkmn-gold text-2xl animate-blink">▾</span>
    </div>
  );
}
