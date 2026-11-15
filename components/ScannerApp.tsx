"use client";

import { useState } from "react";
import UploadPanel from "@/components/UploadPanel";
import CameraCapture from "@/components/CameraCapture";
import ScanningState from "@/components/ScanningState";
import ConfirmSkinType from "@/components/ConfirmSkinType";
import Dashboard from "@/components/Dashboard";
import type { PredictionResult } from "@/lib/model";
import type { AcneDetectionResult } from "@/lib/acneModel";
import type { Point } from "@/lib/landmarks";
import { analyzeAcne, analyzeSkin, type FaceBox } from "@/lib/inferenceApi";
import type { SkinClass } from "@/lib/constants";

type Mode = "upload" | "camera";
type Stage =
  | "idle"
  | "scanning-skin"
  | "confirm-skin"
  | "scanning-acne"
  | "dashboard"
  | "error"
  | "no-face"
  | "not-human-skin";

export default function ScannerApp({ userId }: { userId: string }) {
  const [mode, setMode] = useState<Mode>("upload");
  const [stage, setStage] = useState<Stage>("idle");
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [skinResult, setSkinResult] = useState<PredictionResult | null>(null);
  const [confirmedSkinType, setConfirmedSkinType] = useState<SkinClass | null>(null);
  const [acneResult, setAcneResult] = useState<AcneDetectionResult | null>(null);
  const [faceBoxPx, setFaceBoxPx] = useState<FaceBox | null>(null);
  const [landmarks, setLandmarks] = useState<Point[] | null>(null);
  const [skinInferenceMs, setSkinInferenceMs] = useState(0);
  const [acneInferenceMs, setAcneInferenceMs] = useState(0);
  const [analysisWarning, setAnalysisWarning] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleImageReady(dataUrl: string) {
    setImageSrc(dataUrl);
    setStage("scanning-skin");
    setErrorMsg(null);
    setSkinResult(null);
    setConfirmedSkinType(null);
    setAcneResult(null);

    setAnalysisWarning(null);
    try {
      const analysis = await analyzeSkin(dataUrl);
      setSkinInferenceMs(analysis.skinInferenceMs);
      setFaceBoxPx(analysis.faceBoxPx);
      if (analysis.status === "no_face") {
        setStage("no-face");
        return;
      }
      if (analysis.status === "not_human_skin") {
        setStage("not-human-skin");
        return;
      }
      if (!analysis.skinResult) {
        throw new Error("The AI service returned an incomplete skin analysis.");
      }
      setSkinResult(analysis.skinResult);
      setStage("confirm-skin");
    } catch (err) {
      console.error("Skin analysis request failed:", err);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "The AI service could not process that photo. Please try again."
      );
      setStage("error");
    }
  }

  async function proceedToAcneScan(finalType: SkinClass) {
    setConfirmedSkinType(finalType);
    setStage("scanning-acne");

    if (!imageSrc) {
      setErrorMsg("Something went wrong — please scan the photo again.");
      setStage("error");
      return;
    }

    try {
      const analysis = await analyzeAcne(imageSrc, faceBoxPx);
      setAcneInferenceMs(analysis.acneInferenceMs);
      setAcneResult(analysis.acneResult);
      setLandmarks(analysis.landmarks);
      setAnalysisWarning(analysis.landmarkWarning);
      setStage("dashboard");
    } catch (err) {
      console.error("Acne analysis request failed:", err);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "The AI service could not process that photo. Please try again."
      );
      setStage("error");
    }
  }

  function reset() {
    setStage("idle");
    setImageSrc(null);
    setSkinResult(null);
    setConfirmedSkinType(null);
    setAcneResult(null);
    setSkinInferenceMs(0);
    setAcneInferenceMs(0);
    setAnalysisWarning(null);
    setErrorMsg(null);
    setFaceBoxPx(null);
    setLandmarks(null);
  }

  if (stage === "confirm-skin" && skinResult && imageSrc) {
    return (
      <ConfirmSkinType
        imageSrc={imageSrc}
        skinResult={skinResult}
        onContinue={proceedToAcneScan}
        onStartOver={reset}
      />
    );
  }

  if (
    stage === "dashboard" &&
    skinResult &&
    confirmedSkinType &&
    acneResult &&
    imageSrc
  ) {
    return (
      <Dashboard
        imageSrc={imageSrc}
        skinResult={skinResult}
        confirmedSkinType={confirmedSkinType}
        acneResult={acneResult}
        landmarks={landmarks}
        analysisWarning={analysisWarning}
        skinInferenceMs={skinInferenceMs}
        acneInferenceMs={acneInferenceMs}
        userId={userId}
        onReset={reset}
      />
    );
  }

  return (
    <section className="scanner-start scanner-page max-w-5xl mx-auto px-6 pt-16 pb-8 grid md:grid-cols-2 gap-14 items-start">
      <div className="scanner-intro">
        <div className="scanner-hero-portrait" aria-hidden="true">
          <img src="/images/scan-hero-portrait.webp" alt="" />
        </div>
        <p className="scanner-eyebrow font-mono text-xs uppercase tracking-wider text-muted mb-4">
          Healthy skin. Confident you.
        </p>
        <h1 className="scanner-title font-display text-[2.6rem] sm:text-5xl leading-[1.08]">
          Scan your skin.<br />
          Get personalized <span className="scanner-title-accent">care.</span>
        </h1>
        <p className="scanner-description mt-5 text-[17px] leading-relaxed text-ink/75 max-w-md">
          Upload a clear photo or use your camera to analyze your skin type
          and acne, then explore personalized skincare recommendations.
        </p>

        <ol className="scanner-flow" aria-label="Analysis steps">
          <li><span>01</span> Add a photo</li>
          <li><span>02</span> Confirm skin type</li>
          <li><span>03</span> Review results</li>
        </ol>

        <div className="scanner-benefits" aria-label="SkinWISE features">
          <div className="scanner-benefit-card">
            <span className="scanner-benefit-icon scanner-benefit-icon-analysis" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M12 3.5 14 9l5.5 2-5.5 2-2 5.5-2-5.5-5.5-2L10 9l2-5.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" fill="currentColor" />
              </svg>
            </span>
            <span><strong>AI-assisted analysis</strong><small>Skin type and acne review</small></span>
          </div>
          <div className="scanner-benefit-card">
            <span className="scanner-benefit-icon scanner-benefit-icon-routine" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M12 3 20 6v5.2c0 4.4-3 7.8-8 9.8-5-2-8-5.4-8-9.8V6l8-3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                <path d="m8.5 12 2.3 2.3 4.8-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span><strong>Personalized routine</strong><small>Based on your scan results</small></span>
          </div>
          <div className="scanner-benefit-card">
            <span className="scanner-benefit-icon scanner-benefit-icon-weather" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <circle cx="8" cy="8" r="3" stroke="currentColor" strokeWidth="1.7" />
                <path d="M8 2v1.5M8 12.5V14m6-6h-1.5M3.5 8H2m10.2-4.2-1.1 1.1m-6.2 6.2-1.1 1.1m13.4 5.3H9.5a3.5 3.5 0 1 1 .6-7 5 5 0 0 1 9.4 1.8 2.4 2.4 0 0 1-.6 4.8Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span><strong>Current weather</strong><small>Local conditions when available</small></span>
          </div>
        </div>
      </div>

      <div className="scanner-controls">
        {stage === "idle" && (
          <>
            <div className="scanner-mode-switch flex gap-1 mb-4 rounded-full bg-line/60 p-1 w-fit" role="group" aria-label="Photo source">
              {(["upload", "camera"] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className={`scanner-mode-button focus-ring rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    mode === m ? "bg-ink text-paper" : "text-ink/60 hover:text-ink"
                  }`}
                >
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    {m === "upload" ? (
                      <>
                        <rect x="3.5" y="4.5" width="17" height="15" rx="2" stroke="currentColor" strokeWidth="1.7" />
                        <circle cx="9" cy="9" r="1.5" stroke="currentColor" strokeWidth="1.6" />
                        <path d="m5 17 5-5 3 3 2-2 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                      </>
                    ) : (
                      <>
                        <path d="M8 6.5 9.2 4h5.6L16 6.5h2.5A2.5 2.5 0 0 1 21 9v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2.5 2.5 0 0 1 2.5-2.5H8Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                        <circle cx="12" cy="12.5" r="3.2" stroke="currentColor" strokeWidth="1.7" />
                      </>
                    )}
                  </svg>
                  {m === "upload" ? "Upload Photo" : "Use Camera"}
                </button>
              ))}
            </div>

            {mode === "upload" ? (
              <UploadPanel onImageReady={handleImageReady} />
            ) : (
              <CameraCapture onImageReady={handleImageReady} />
            )}
            <div className="scanner-weather-note" role="note">
              <span className="scanner-weather-note-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="M7.5 18h9.8a3.7 3.7 0 0 0 .4-7.4A5.4 5.4 0 0 0 7.5 9.2 4.4 4.4 0 0 0 7.5 18Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                  <path d="m9.5 14 1.7 1.7 3.5-3.7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span>
                <strong>Current weather context</strong>
                <span>Your photo is analyzed, and recommendations use current weather at your location when available.</span>
              </span>
              <span className="scanner-weather-note-art" aria-hidden="true">
                <svg viewBox="0 0 48 48" fill="none">
                  <circle cx="18" cy="18" r="8" stroke="currentColor" strokeWidth="2.5" />
                  <path d="M18 3v4m0 22v4m15-15h-4M7 18H3m25.6-10.6-2.8 2.8M10.2 25.8l-2.8 2.8m21.2 0-2.8-2.8m-15.6-15.6L7.4 8.4M22 37h14a6 6 0 0 0 0-12h-.4A8 8 0 0 0 20 28.5 4.3 4.3 0 0 0 22 37Z" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
            <div className="scanner-photo-recency" role="note">
              <span className="scanner-photo-recency-icon" aria-hidden="true">!</span>
              <p>For best results, upload a recent photo taken today.</p>
            </div>
            <div className="scanner-tips">
              <p>Get the clearest result</p>
              <ul>
                <li>Face the camera straight on in soft, even light.</li>
                <li>Keep your face clear of filters, makeup, and obstructions.</li>
                <li>Use a sharp, close-up photo with your full face in frame.</li>
              </ul>
            </div>
            <div className="scanner-privacy" role="note">
              <svg className="scanner-privacy-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3.5 19 6v5.1c0 4.5-2.9 7.8-7 9.4-4.1-1.6-7-4.9-7-9.4V6l7-2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                <path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p><strong>Private by design.</strong> Your photo is processed by the configured SkinWISE analysis service and is not saved to your account.</p>
            </div>
          </>
        )}

        {stage === "scanning-skin" && imageSrc && (
          <ScanningState imageSrc={imageSrc} message="Reading skin texture & tone…" />
        )}

        {stage === "scanning-acne" && imageSrc && (
          <ScanningState imageSrc={imageSrc} message="Scanning for acne lesions…" />
        )}

        {stage === "no-face" && imageSrc && (
          <div className="animate-fadeUp rounded-2xl border border-line bg-panel panel-elevated p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row gap-6 items-start">
              <img
                src={imageSrc}
                alt="Uploaded photo"
                className="w-full sm:w-32 h-32 object-cover rounded-xl border border-line opacity-60"
              />
              <div className="flex-1">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  Scan result
                </p>
                <h3 className="font-display text-2xl mt-1 text-ink">
                  This isn&rsquo;t a face
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-ink/75">
                  No face was detected in this photo, so the skin type can&rsquo;t
                  be read. Please upload or capture a clear, well-lit frontal
                  face photo.
                </p>
              </div>
            </div>
            <button
              onClick={reset}
              className="focus-ring mt-6 text-sm font-medium underline underline-offset-4 text-ink/70 hover:text-ink"
            >
              Try another photo
            </button>
          </div>
        )}

        {stage === "not-human-skin" && imageSrc && (
          <div className="animate-fadeUp rounded-2xl border border-line bg-panel panel-elevated p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row gap-6 items-start">
              <img
                src={imageSrc}
                alt="Uploaded photo"
                className="w-full sm:w-32 h-32 object-cover rounded-xl border border-line opacity-60"
              />
              <div className="flex-1">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  Scan result
                </p>
                <h3 className="font-display text-2xl mt-1 text-ink">
                  This doesn&rsquo;t look like human skin
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-ink/75">
                  Something face-shaped was detected, but the skin tone in
                  the photo doesn&rsquo;t match human skin colouring closely
                  enough to analyse. Please upload or capture a clear photo
                  of your own face.
                </p>
              </div>
            </div>
            <button
              onClick={reset}
              className="focus-ring mt-6 text-sm font-medium underline underline-offset-4 text-ink/70 hover:text-ink"
            >
              Try another photo
            </button>
          </div>
        )}

        {stage === "error" && (
          <div className="rounded-2xl border border-line bg-panel panel-elevated p-8 text-center">
            <p className="text-sm text-ink/80">{errorMsg}</p>
            <p className="mt-2 text-xs text-muted">
              Please upload a JPG, PNG, or WebP image.
            </p>
            <button
              onClick={reset}
              className="focus-ring mt-4 text-sm font-medium underline underline-offset-4"
            >
              Try again
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
