"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Scroll reveal driven by CSS animation rather than a JS animation loop.
 *
 * This matters for reliability: a JS/rAF-driven fade leaves the element pinned
 * at opacity 0 whenever the frame loop is suspended (backgrounded tab, heavy
 * main thread), which shows the visitor a blank section. IntersectionObserver
 * fires independently of rAF and CSS animations advance on the document
 * timeline, so content always ends up visible.
 *
 * Belt and braces: `.reveal-init` also carries a delayed fail-safe animation
 * that forces the element visible even if the observer never fires at all.
 */
export default function Reveal({ children, delay = 0, className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) {
      el.classList.remove("reveal-init");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          el.style.animationDelay = `${delay}s`;
          el.classList.add("reveal-in");
          el.classList.remove("reveal-init");
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -48px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div ref={ref} className={`reveal-init ${className ?? ""}`}>
      {children}
    </div>
  );
}
