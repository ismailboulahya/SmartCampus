import { useEffect, useRef, useState } from "react";

/** Barre de progression 3px en haut de page à chaque changement de route. */
export default function NavigationProgress({ path }) {
  const [bar, setBar] = useState({ visible: false, width: 0 });
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    setBar({ visible: true, width: 8 });
    const raf = requestAnimationFrame(() => setBar({ visible: true, width: 85 }));
    const done = setTimeout(() => setBar({ visible: true, width: 100 }), 400);
    const hide = setTimeout(() => setBar({ visible: false, width: 0 }), 750);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(done);
      clearTimeout(hide);
    };
  }, [path]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[9999] h-[3px] bg-brand-600 shadow-[0_0_8px_rgba(30,123,55,0.6)] transition-[width,opacity] duration-200 ease-out"
      style={{ width: bar.width + "%", opacity: bar.visible ? 1 : 0 }}
    />
  );
}
