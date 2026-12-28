"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CinematicScene } from "@/components/cinematic-scene";

const reducedIntroDuration = 1400;

function saveIntroSessionState(value: "playing" | "seen") {
  try {
    window.sessionStorage.setItem("nysh-intro-seen", value);
  } catch (error) {
    console.error("Unable to save NYSH intro session state.", error);
  }
}

function ReducedMotionStage() {
  return (
    <div className="nysh-intro__reduced" aria-hidden="true">
      <div className="nysh-intro__reduced-content">
        <p>NETAJI YUVA SENE · HOLUR</p>
        <h1>
          <span>NYSH</span>
          <span>COMMUNITY</span>
        </h1>
        <div className="nysh-intro__reduced-portrait">
          <Image
            src="/IMAGES/e109b1f6-74dd-478c-be3b-8b367ee73e4c_compressed_52.jpg"
            alt=""
            fill
            priority
            sizes="(max-width: 600px) 46vw, 240px"
          />
        </div>
      </div>
    </div>
  );
}

export function CinematicIntro() {
  const pathname = usePathname();
  const [status, setStatus] = useState<"checking" | "playing" | "leaving" | "complete">("checking");
  const [run, setRun] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [reducedRun, setReducedRun] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [portraitWaiting, setPortraitWaiting] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const skipButton = useRef<HTMLButtonElement>(null);
  const statusRef = useRef(status);
  statusRef.current = status;

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const completeIntro = () => {
      document.documentElement.dataset.nyshIntro = "complete";
      statusRef.current = "complete";
      setStatus("complete");
    };
    const startIntro = document.documentElement.dataset.nyshIntro === "pending";

    setReducedMotion(motionQuery.matches);
    setReducedRun(motionQuery.matches);
    if (startIntro && pathname === "/") {
      setStatus("playing");
    } else {
      completeIntro();
    }

    const onMotionPreferenceChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
      if (event.matches) completeIntro();
    };
    motionQuery.addEventListener("change", onMotionPreferenceChange);
    return () => motionQuery.removeEventListener("change", onMotionPreferenceChange);
  }, [pathname]);

  useEffect(() => {
    const updateVisibility = () => setPageVisible(document.visibilityState === "visible");
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    if (status !== "playing") return;

    skipButton.current?.focus();
    if (!reducedRun) return;
    const timeout = window.setTimeout(() => {
      saveIntroSessionState("seen");
      document.documentElement.dataset.nyshIntro = "revealing";
      statusRef.current = "leaving";
      setStatus("leaving");
    }, reducedIntroDuration);
    return () => window.clearTimeout(timeout);
  }, [status, run, reducedRun]);

  useEffect(() => {
    if (status !== "leaving") return;

    const timeout = window.setTimeout(() => {
      document.documentElement.dataset.nyshIntro = "complete";
      statusRef.current = "complete";
      setStatus("complete");
    }, reducedRun ? 1 : 850);
    return () => window.clearTimeout(timeout);
  }, [status, reducedRun]);

  useEffect(() => {
    if (pathname !== "/" && status === "playing") {
      document.documentElement.dataset.nyshIntro = "complete";
      statusRef.current = "complete";
      setStatus("complete");
    }
  }, [pathname, status]);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const handlePortraitWait = useCallback((waiting: boolean) => {
    setPortraitWaiting(waiting);
  }, []);

  const handleSceneComplete = useCallback(() => {
    if (statusRef.current !== "playing") return;
    saveIntroSessionState("seen");
    document.documentElement.dataset.nyshIntro = "revealing";
    statusRef.current = "leaving";
    setStatus("leaving");
  }, []);

  const skipIntro = () => {
    saveIntroSessionState("seen");
    document.documentElement.dataset.nyshIntro = "complete";
    statusRef.current = "complete";
    setStatus("complete");
  };

  const replayIntro = () => {
    if (reducedMotion || pathname !== "/") return;

    saveIntroSessionState("playing");
    document.documentElement.dataset.nyshIntro = "pending";
    statusRef.current = "playing";
    setReducedRun(false);
    setSceneReady(false);
    setPortraitWaiting(false);
    setRun((current) => current + 1);
    setStatus("playing");
  };

  const isActive = status === "playing" || status === "leaving";
  const isPlaying = status === "playing";

  return (
    <>
      <div
        className={`nysh-intro${status === "playing" ? " is-playing" : ""}${status === "leaving" ? " is-leaving" : ""}${sceneReady ? " is-scene-ready" : ""}${portraitWaiting ? " is-portrait-waiting" : ""}${!pageVisible ? " is-paused" : ""}`}
        data-intro-status={status}
        role={isPlaying ? "dialog" : undefined}
        aria-modal={isPlaying ? true : undefined}
        aria-hidden={!isPlaying}
        aria-label={isPlaying ? "NYSH cinematic introduction" : undefined}
        key={run}
        onKeyDown={(event) => {
          if (event.key === "Escape" && isPlaying) skipIntro();
          if (event.key === "Tab" && isPlaying) {
            event.preventDefault();
            skipButton.current?.focus();
          }
        }}
      >
        <div className="nysh-intro__beam" aria-hidden="true" />
        <div className="nysh-intro__point" aria-hidden="true" />
        <div className="nysh-intro__noise" aria-hidden="true" />
        {isActive && reducedRun ? <ReducedMotionStage /> : null}
        {isActive && !reducedRun ? (
          <CinematicScene
            run={run}
            onReady={handleSceneReady}
            onPortraitWait={handlePortraitWait}
            onComplete={handleSceneComplete}
          />
        ) : null}
        <span className="nysh-intro__identity" aria-hidden="true">
          NYSH · NETAJI YUVA SENE · HOLUR
        </span>

        {isPlaying ? (
          <button
            className="nysh-intro__skip"
            onClick={skipIntro}
            ref={skipButton}
            type="button"
          >
            Skip intro <span aria-hidden="true">↗</span>
          </button>
        ) : null}
      </div>

      {status === "complete" && pathname === "/" && !reducedMotion ? (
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
