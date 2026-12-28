"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

const introStorageKey = "nysh-intro-seen";
const introDuration = 14200;

const particles = Array.from({ length: 24 }, (_, index) => ({
  left: `${(index * 47 + 13) % 100}%`,
  top: `${(index * 31 + 9) % 100}%`,
  delay: `${(index % 8) * -0.7}s`,
}));

function ExtrudedWord({
  text,
  className,
  stagger = 110,
  delayStart = 0,
}: {
  text: string;
  className: string;
  stagger?: number;
  delayStart?: number;
}) {
  return (
    <span className={className} aria-hidden="true">
      {Array.from(text).map((letter, index) => (
        <span
          className="nysh-intro__letter"
          key={`${letter}-${index}`}
          style={{ animationDelay: `${delayStart + index * stagger}ms` }}
        >
          {Array.from({ length: 9 }, (_, depth) => (
            <span
              className="nysh-intro__letter-side"
              key={depth}
              style={{ transform: `translateZ(${-depth * 2}px)` }}
            >
              {letter}
            </span>
          ))}
          <span className="nysh-intro__letter-face">{letter}</span>
        </span>
      ))}
    </span>
  );
}

export function CinematicIntro() {
  const [status, setStatus] = useState<"checking" | "playing" | "leaving" | "complete">("checking");
  const [run, setRun] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const initialized = useRef(false);
  const skipButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReducedMotion(prefersReducedMotion);
    let alreadySeen = true;

    try {
      alreadySeen = window.sessionStorage.getItem(introStorageKey) === "seen";
    } catch {
      alreadySeen = true;
    }

    if (prefersReducedMotion || alreadySeen) {
      setStatus("complete");
      return;
    }

    try {
      window.sessionStorage.setItem(introStorageKey, "seen");
    } catch {
      // Keep the intro available for this visit when session storage is disabled.
    }
    setStatus("playing");
  }, []);

  useEffect(() => {
    if (status !== "playing") return;

    skipButton.current?.focus();
    const timeout = window.setTimeout(() => setStatus("leaving"), introDuration);
    return () => window.clearTimeout(timeout);
  }, [status, run]);

  useEffect(() => {
    if (status !== "leaving") return;

    const timeout = window.setTimeout(() => setStatus("complete"), 850);
    return () => window.clearTimeout(timeout);
  }, [status]);

  const skipIntro = () => setStatus("leaving");

  const replayIntro = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    try {
      window.sessionStorage.setItem(introStorageKey, "seen");
    } catch {
      // Replay remains available for the current page when storage is disabled.
    }
    setRun((current) => current + 1);
    setStatus("playing");
  };

  return (
    <>
      {status === "playing" || status === "leaving" ? (
        <div
          className={`nysh-intro${status === "leaving" ? " is-leaving" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label="NYSH cinematic introduction"
          key={run}
          onKeyDown={(event) => {
            if (event.key === "Escape") skipIntro();
            if (event.key === "Tab") {
              event.preventDefault();
              skipButton.current?.focus();
            }
          }}
        >
          <div className="nysh-intro__atmosphere" aria-hidden="true" />
          <div className="nysh-intro__light" aria-hidden="true" />
          <div className="nysh-intro__particles" aria-hidden="true">
            {particles.map((particle, index) => (
              <i
                className="nysh-intro__particle"
                key={index}
                style={{
                  left: particle.left,
                  top: particle.top,
                  animationDelay: particle.delay,
                }}
              />
            ))}
          </div>
          <div className="nysh-intro__static" aria-hidden="true" />

          <div className="nysh-intro__stage" aria-hidden="true">
            <div className="nysh-intro__initial">
              <ExtrudedWord text="NYSH" className="nysh-intro__nysh-word" />
              <span className="nysh-intro__rule" />
              <span className="nysh-intro__caption">A COMMUNITY BUILT ON COURAGE</span>
            </div>

            <div className="nysh-intro__portrait">
              <Image
                src="/IMAGES/e109b1f6-74dd-478c-be3b-8b367ee73e4c_compressed_52.jpg"
                alt=""
                fill
                priority
                sizes="(max-width: 700px) 90vw, 48vw"
                className="nysh-intro__portrait-image"
              />
            </div>

            <div className="nysh-intro__community">
              <span className="nysh-intro__eyebrow">UNITED IN PURPOSE · HOLUR, KARNATAKA</span>
              <ExtrudedWord
                text="COMMUNITY"
                className="nysh-intro__community-word"
                stagger={55}
                delayStart={5000}
              />
              <span className="nysh-intro__tribute">IN THE SPIRIT OF NETAJI SUBHAS CHANDRA BOSE</span>
            </div>

            <span className="nysh-intro__signature">NETAJI YUVA SENE · EST. 2018</span>
          </div>

          <button
            className="nysh-intro__skip"
            onClick={skipIntro}
            ref={skipButton}
            type="button"
          >
            Skip intro <span aria-hidden="true">↗</span>
          </button>
        </div>
      ) : null}

      {status === "complete" && !reducedMotion ? (
        <button
          className="nysh-replay"
          onClick={replayIntro}
          type="button"
          aria-label="Replay NYSH cinematic introduction"
        >
          <RotateCcw aria-hidden="true" size={15} />
          Replay intro
        </button>
      ) : null}
    </>
  );
}
