"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

const GUIDE_SESSION_KEY = "veritally-demo-guide-enabled";
const GUIDE_CHANGE_EVENT = "veritally-demo-guide-change";

function subscribeToGuide(onChange: () => void) {
  window.addEventListener(GUIDE_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(GUIDE_CHANGE_EVENT, onChange);
}

function getGuideSnapshot() {
  try {
    return sessionStorage.getItem(GUIDE_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

function getServerGuideSnapshot() {
  return false;
}

const steps = [
  {
    title: "01 · START FROM ZERO",
    text: "A rental begins with a documented vehicle baseline. The rental currently shown on Overview is already settled, so start a fresh run from Check-Out.",
    action: "Open Check-Out and press New Check-Out to start a fresh run without altering the settled rental."
  },
  {
    title: "02 · CHECK-OUT BASELINE",
    text: "Enter the vehicle, a 0.03 SOL demo deposit, the tariff and starting odometer/fuel. Add all five T0 evidence views.",
    action: "Demo shortcut: reuse D:\\Hackaton\\veritally-submission-assets\\demo-evidence.png in each photo slot. Real inspections should use distinct views.",
  },
  {
    title: "03 · OPEN THE ESCROW",
    text: "Create escrow and register Check-Out. The program opens a PDA, stores the baseline hash and holds the deposit; the backend sponsors transaction fees.",
    action: "This sends a public transaction on Solana Devnet. Devnet SOL is test SOL, not real funds.",
  },
  {
    title: "04 · CHECK-IN EVIDENCE",
    text: "Select the new active rental, then capture the five T1 return views and enter the final odometer/fuel readings.",
    action: "Use the same sample image in all five slots for this walkthrough, then run Analyze Check-In.",
  },
  {
    title: "05 · REVIEW THE INSPECTION",
    text: "The inspection service creates a tariff-based draft. Review each finding and approve or reject it; check the proposed retention and refund.",
    action: "Gemini can fall back to deterministic demo analysis if the model is unavailable.",
  },
  {
    title: "06 · SETTLE & VERIFY",
    text: "Confirm settlement to split the escrow, then verify the audit act. VeriTally recomputes its SHA-256 hash and compares it with the on-chain commitment.",
    action: "A matching hash confirms the bundle matches the record on Solana Devnet.",
  },
] as const;

export function DemoGuide() {
  const pathname = usePathname();
  const sessionEnabled = useSyncExternalStore(subscribeToGuide, getGuideSnapshot, getServerGuideSnapshot);
  const enabled = pathname === "/tutorial" || sessionEnabled;
  const [stepIndex, setStepIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(true);
  const step = steps[stepIndex];

  useEffect(() => {
    if (pathname !== "/tutorial") return;
    try {
      sessionStorage.setItem(GUIDE_SESSION_KEY, "true");
      window.dispatchEvent(new Event(GUIDE_CHANGE_EVENT));
    } catch {
      // The guide still works on /tutorial if session storage is unavailable.
    }
  }, [pathname]);

  function finishGuide() {
    setIsOpen(false);
  }

  if (!enabled) return null;

  if (!isOpen) {
    return (
      <button
        type="button"
        className="demo-guide-trigger"
        onClick={() => setIsOpen(true)}
      >
        Open demo guide
      </button>
    );
  }

  return (
    <aside className="demo-guide" aria-live="polite" aria-label="VeriTally demo tutorial">
      <div className="demo-guide-header">
        <span className="demo-guide-brand">VERITALLY · DEMO GUIDE</span>
        <button type="button" className="demo-guide-hide" onClick={() => setIsOpen(false)}>
          Hide
        </button>
      </div>
      <p className="demo-guide-step">{step.title}</p>
      <p className="demo-guide-copy">{step.text}</p>
      <p className="demo-guide-action">{step.action}</p>
      <div className="demo-guide-controls">
        <button
          type="button"
          className="demo-guide-back"
          disabled={stepIndex === 0}
          onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
        >
          ← Back
        </button>
        <span className="demo-guide-count">{stepIndex + 1} / {steps.length}</span>
        <button
          type="button"
          className="demo-guide-next"
          onClick={() => {
            if (stepIndex === steps.length - 1) finishGuide();
            else setStepIndex((current) => current + 1);
          }}
        >
          {stepIndex === steps.length - 1 ? "Finish ✓" : "Next →"}
        </button>
      </div>
    </aside>
  );
}
