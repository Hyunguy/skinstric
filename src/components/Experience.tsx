"use client";
import { useEffect, useRef, useState } from "react";
import { FiCamera, FiImage, FiX, FiAperture } from "react-icons/fi";
import {
  Scores,
  validText,
  ranked,
  percent,
  submitPhase,
  readImage,
} from "@/lib/analysis";
type Step =
  | "home"
  | "name"
  | "location"
  | "thanks"
  | "upload"
  | "camera"
  | "review"
  | "select"
  | "summary";
const categories = ["race", "age", "gender"] as const;
const label = (s: string) => (s === "gender" ? "Sex" : s);
function Diamond() {
  return (
    <div className="diamonds" aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
  );
}
function Arrow({ back = false }: { back?: boolean }) {
  return (
    <span className="arrow" aria-hidden="true">
      <span>{back ? "◀" : "▶"}</span>
    </span>
  );
}
export default function Experience() {
  const [step, setStep] = useState<Step>("home"),
    [restored, setRestored] = useState(false),
    [name, setName] = useState(""),
    [location, setLocation] = useState(""),
    [image, setImage] = useState(""),
    [scores, setScores] = useState<Scores | null>(null),
    [selected, setSelected] = useState<Record<string, string>>({}),
    [category, setCategory] = useState<keyof Scores>("race"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [modal, setModal] = useState<"camera" | "about" | "code" | null>(null),
    [confirmed, setConfirmed] = useState(false),
    [cameraReady, setCameraReady] = useState(false);
  useEffect(() => {
    if (!modal) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModal(null);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [modal]);
  const file = useRef<HTMLInputElement>(null),
    video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    input = useRef<HTMLInputElement>(null);
  function stopCamera() {
    // Release the webcam as soon as we leave the capture screen.
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setCameraReady(false);
  }
  function go(next: Step) {
    if (next !== "camera") stopCamera();
    // Going home starts a fresh test; back buttons keep the current progress.
    if (next === "home") {
      setName("");
      setLocation("");
      setImage("");
      setScores(null);
      setSelected({});
      setCategory("race");
      setConfirmed(false);
      setModal(null);
      try {
        sessionStorage.removeItem("skinstric");
      } catch {}
    }
    setError("");
    setStep(next);
    history.replaceState(null, "", next === "home" ? "/" : `/?step=${next}`);
  }
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("skinstric") || "null");
      if (saved) {
        setName(saved.name || "");
        setLocation(saved.location || "");
        setScores(saved.scores || null);
        setSelected(saved.selected || {});
        const route = new URLSearchParams(window.location.search).get("step");
        if (saved.scores && (route === "summary" || route === "select"))
          setStep(route);
        else if (saved.name && saved.location && route && route !== "home")
          setStep("upload");
      }
    } catch {}
    setRestored(true);
    return () => stream.current?.getTracks().forEach((t) => t.stop());
  }, []);
  useEffect(() => {
    // Wait for saved data before writing, otherwise refresh can erase the results.
    if (!restored) return;
    if (!name && !location && !scores) return;
    try {
      sessionStorage.setItem(
        "skinstric",
        JSON.stringify({ name, location, scores, selected }),
      );
    } catch {}
  }, [restored, name, location, scores, selected]);
  useEffect(() => {
    if (step === "name" || step === "location") input.current?.focus();
  }, [step]);
  useEffect(() => {
    if (step === "camera" && video.current && stream.current) {
      video.current.srcObject = stream.current;
      video.current
        .play()
        .catch(() => setError("Tap the camera preview to start it."));
    }
  }, [step, cameraReady]);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = step === "name" ? name : location;
    if (!validText(value)) {
      setError(
        "Use letters and normal punctuation, with no numbers (2–80 characters).",
      );
      return;
    }
    setError("");
    if (step === "name") {
      setName(name.trim());
      go("location");
      return;
    }
    setBusy(true);
    try {
      await submitPhase("One", {
        name: name.trim(),
        location: location.trim(),
      });
      setLocation(location.trim());
      go("thanks");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to submit. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function analyze(data: string) {
    setBusy(true);
    setError("");
    setConfirmed(false);
    try {
      const result = await submitPhase("Two", { image: data.split(",")[1] });
      setScores(result.data);
      setSelected(
        Object.fromEntries(
          categories.map((c) => [c, ranked(result.data[c])[0][0]]),
        ),
      );
      go("select");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to analyze this image. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function upload(chosen?: File) {
    if (!chosen) return;
    setError("");
    try {
      const data = await readImage(chosen);
      setImage(data);
      await analyze(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      if (file.current) file.current.value = "";
    }
  }
  async function camera() {
    setModal(null);
    setBusy(true);
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          "Camera access is unavailable. Please use the gallery instead.",
        );
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      go("camera");
      setCameraReady(true);
    } catch (e) {
      setError(
        (e as { name?: string }).name === "NotAllowedError"
          ? "Camera permission was denied. Allow it in your browser or use the gallery."
          : "The camera is unavailable. Check that it is connected, or use the gallery.",
      );
    } finally {
      setBusy(false);
    }
  }
  function capture() {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    setImage(c.toDataURL("image/jpeg", 0.88));
    go("review");
  }
  const current = scores ? selected[category] : "",
    value = scores ? scores[category][current] || 0 : 0;
  return (
    <div
      className={`experience ${step === "camera" || step === "review" ? "camera-view" : ""}`}
    >
      <header>
        <button className="brand" onClick={() => go("home")}>
          SKINSTRIC
        </button>
        <span className="section-label">
          [ {step === "home" ? "INTRO" : "ANALYSIS"} ]
        </span>
        <button className="code" onClick={() => setModal("code")}>
          ENTER CODE
        </button>
      </header>
      <main>
        {step === "home" && (
          <section className="landing">
            <div className="edge left" />
            <div className="edge right" />
            <h1>
              Sophisticated
              <br />
              skincare
            </h1>
            <button
              className="discover nav-action"
              onClick={() => setModal("about")}
            >
              <Arrow back />
              DISCOVER A.I.
            </button>
            <button className="take-test nav-action" onClick={() => go("name")}>
              TAKE TEST
              <Arrow />
            </button>
            <p className="intro-copy">
              SKINSTRIC DEVELOPED AN A.I. THAT CREATES A<br />
              HIGHLY-PERSONALISED ROUTINE TAILORED TO
              <br />
              WHAT YOUR SKIN NEEDS.
            </p>
          </section>
        )}
        {(step === "name" || step === "location" || step === "thanks") && (
          <>
            <p className="eyebrow">TO START ANALYSIS</p>
            <section className="center">
              <Diamond />
              {busy ? (
                <div className="processing" role="status">
                  Processing submission<span className="dots">...</span>
                </div>
              ) : step === "thanks" ? (
                <div className="thanks">
                  <h2>Thank you!</h2>
                  <p>Proceed for the next step</p>
                </div>
              ) : (
                <form onSubmit={submit} noValidate>
                  <label htmlFor="entry">CLICK TO TYPE</label>
                  <input
                    ref={input}
                    id="entry"
                    aria-label={step === "name" ? "Your name" : "Your location"}
                    placeholder={
                      step === "name"
                        ? "Introduce Yourself"
                        : "Where are you from?"
                    }
                    value={step === "name" ? name : location}
                    maxLength={80}
                    autoComplete={step === "name" ? "name" : "address-level2"}
                    onChange={(e) => {
                      (step === "name" ? setName : setLocation)(e.target.value);
                      setError("");
                    }}
                    aria-invalid={!!error}
                  />
                  <button className="sr-only" type="submit">
                    Submit
                  </button>
                </form>
              )}
            </section>
            <footer>
              <button
                className="nav-action"
                disabled={busy}
                onClick={() => go(step === "location" ? "name" : "home")}
              >
                <Arrow back />
                BACK
              </button>
              {step === "thanks" ? (
                <button className="nav-action" onClick={() => go("upload")}>
                  PROCEED
                  <Arrow />
                </button>
              ) : (
                !busy && (
                  <button
                    className="nav-action"
                    onClick={() => input.current?.form?.requestSubmit()}
                  >
                    PROCEED
                    <Arrow />
                  </button>
                )
              )}
            </footer>
          </>
        )}
        {step === "upload" && (
          <>
            <p className="eyebrow">TO START ANALYSIS</p>
            <section className="upload-choices">
              <button
                disabled={busy}
                className="upload-choice"
                onClick={() => setModal("camera")}
              >
                <Diamond />
                <FiAperture />
                <span>
                  ALLOW A.I.
                  <br />
                  TO SCAN YOUR FACE
                </span>
              </button>
              <button
                disabled={busy}
                className="upload-choice"
                onClick={() => file.current?.click()}
              >
                <Diamond />
                <FiImage />
                <span>
                  ALLOW A.I.
                  <br />
                  ACCESS GALLERY
                </span>
              </button>
            </section>
            <input
              ref={file}
              className="sr-only"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => upload(e.target.files?.[0])}
              aria-label="Upload image"
            />
            {image && (
              <aside className="preview">
                Preview
                <img src={image} alt="Selected image" />
              </aside>
            )}
            <p className="simulation">
              Coursework demo · Images produce randomized sample results, not an
              assessment of your identity or skin.
            </p>
            <footer>
              <button
                className="nav-action"
                disabled={busy}
                onClick={() => go("thanks")}
              >
                <Arrow back />
                BACK
              </button>
              {image && error && (
                <button className="nav-action" onClick={() => analyze(image)}>
                  TRY AGAIN
                  <Arrow />
                </button>
              )}
            </footer>
          </>
        )}
        {(step === "camera" || step === "review") && (
          <>
            <div className="camera-background">
              {step === "camera" ? (
                <video
                  ref={video}
                  autoPlay
                  playsInline
                  muted
                  onClick={() => video.current?.play()}
                  onLoadedMetadata={() => setCameraReady(true)}
                />
              ) : (
                <img src={image} alt="Captured photo preview" />
              )}
            </div>
            <p className="camera-title">
              {step === "camera" ? "TO TAKE A PICTURE" : "GREAT SHOT!"}
            </p>
            {step === "camera" ? (
              <>
                <div className="face-guide" aria-hidden="true" />
                <p className="camera-tips">
                  TO GET BETTER RESULTS MAKE SURE TO HAVE
                  <br />
                  <span>
                    ◇ NEUTRAL EXPRESSION　 ◇ FRONTAL POSE　 ◇ ADEQUATE LIGHTING
                  </span>
                </p>
                <button
                  className="shutter"
                  disabled={!cameraReady}
                  onClick={capture}
                  aria-label="Take picture"
                >
                  <FiCamera />
                </button>
              </>
            ) : (
              <div className="review-actions">
                <button onClick={camera} disabled={busy}>
                  RETAKE
                </button>
                <button
                  className="dark"
                  disabled={busy}
                  onClick={() => analyze(image)}
                >
                  USE THIS PHOTO
                </button>
              </div>
            )}
            <footer>
              <button
                className="nav-action"
                disabled={busy}
                onClick={() => go("upload")}
              >
                <Arrow back />
                BACK
              </button>
            </footer>
          </>
        )}
        {step === "select" && (
          <>
            <p className="eyebrow">A.I. ANALYSIS</p>
            <p className="analysis-intro">
              A.I. HAS ESTIMATED THE FOLLOWING.
              <br />
              FIX ESTIMATED INFORMATION IF NEEDED.
            </p>
            <section className="category-diamonds">
              <button
                className="category-tile active"
                onClick={() => go("summary")}
              >
                <span>DEMOGRAPHICS</span>
              </button>
              <button className="category-tile cosmetic" disabled>
                <span>
                  COSMETIC
                  <br />
                  CONCERNS
                </span>
              </button>
              <button className="category-tile skin" disabled>
                <span>
                  SKIN TYPE
                  <br />
                  DETAILS
                </span>
              </button>
              <button className="category-tile weather" disabled>
                <span>WEATHER</span>
              </button>
            </section>
            <footer>
              <button className="nav-action" onClick={() => go("upload")}>
                <Arrow back />
                BACK
              </button>
              <button className="nav-action" onClick={() => go("summary")}>
                GET SUMMARY
                <Arrow />
              </button>
            </footer>
          </>
        )}
        {step === "summary" && (
          <section className="summary">
            <p className="eyebrow">A.I. ANALYSIS</p>
            <h1>DEMOGRAPHICS</h1>
            <p className="subtitle">PREDICTED RACE & AGE</p>
            {scores ? (
              <>
                <div className="results">
                  <nav aria-label="Demographic category">
                    {categories.map((c) => (
                      <button
                        key={c}
                        className={category === c ? "selected" : ""}
                        onClick={() => setCategory(c)}
                      >
                        <span>{selected[c]}</span>
                        <strong>{label(c)}</strong>
                      </button>
                    ))}
                  </nav>
                  <div className="confidence">
                    <h2>
                      {current}
                      {category === "age" ? " y.o." : ""}
                    </h2>
                    <svg
                      viewBox="0 0 240 240"
                      aria-label={`${percent(value)} percent confidence`}
                    >
                      <circle className="track" cx="120" cy="120" r="110" />
                      <circle
                        className="progress"
                        cx="120"
                        cy="120"
                        r="110"
                        pathLength="100"
                        strokeDasharray={`${value * 100} 100`}
                      />
                      <text x="120" y="130" textAnchor="middle">
                        {percent(value)}
                        <tspan baselineShift="super" fontSize="12">
                          %
                        </tspan>
                      </text>
                    </svg>
                  </div>
                  <div className="score-list">
                    <div className="list-heading">
                      <span>{label(category)}</span>
                      <span>A.I. CONFIDENCE</span>
                    </div>
                    {ranked(scores[category]).map(([key, score]) => (
                      <button
                        key={key}
                        className={current === key ? "selected" : ""}
                        aria-pressed={current === key}
                        onClick={() => {
                          setSelected({ ...selected, [category]: key });
                          setConfirmed(false);
                        }}
                      >
                        <span className="radio-mark">
                          {current === key ? "◆" : "◇"}
                        </span>
                        <span>{key}</span>
                        <span>{percent(score)}%</span>
                      </button>
                    ))}
                  </div>
                </div>
                <p className="result-note" role="status">
                  {confirmed
                    ? "Your selections have been saved for this session."
                    : "If A.I. estimate is wrong, select the correct one."}{" "}
                  <span>Simulated results.</span>
                </p>
                <div className="result-actions">
                  <button
                    onClick={() => {
                      setSelected(
                        Object.fromEntries(
                          categories.map((c) => [c, ranked(scores[c])[0][0]]),
                        ),
                      );
                      setConfirmed(false);
                    }}
                  >
                    RESET
                  </button>
                  <button className="dark" onClick={() => setConfirmed(true)}>
                    CONFIRM
                  </button>
                </div>
              </>
            ) : (
              <p>
                No analysis found.{" "}
                <button onClick={() => go("upload")}>Upload an image</button>
              </p>
            )}
            <footer>
              <button className="nav-action" onClick={() => go("select")}>
                <Arrow back />
                BACK
              </button>
              <button className="nav-action" onClick={() => go("home")}>
                HOME
                <Arrow />
              </button>
            </footer>
          </section>
        )}
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {busy && (step === "upload" || step === "review") && (
          <div className="busy-overlay" role="status">
            <Diamond />
            <p>
              ANALYZING IMAGE<span className="dots">...</span>
            </p>
          </div>
        )}
      </main>
      {modal && (
        <div className="modal-scrim" onClick={() => setModal(null)}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              modal === "camera" ? "Camera permission" : "Information"
            }
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              aria-label="Close"
              onClick={() => setModal(null)}
            >
              <FiX />
            </button>
            {modal === "camera" ? (
              <>
                <h2>ALLOW A.I. TO ACCESS YOUR CAMERA</h2>
                <p>
                  Your camera will open for a photo preview. Only the photo you
                  choose to use is sent to the coursework API.
                </p>
                <div>
                  <button onClick={() => setModal(null)}>DENY</button>
                  <button className="dark" onClick={camera}>
                    ALLOW
                  </button>
                </div>
              </>
            ) : modal === "about" ? (
              <>
                <h2>Discover the experience</h2>
                <p>
                  Explore the interface with a photo from your gallery or
                  camera. This coursework API returns randomized demographic
                  scores; it does not identify you or assess your skin.
                </p>
                <button
                  className="dark"
                  onClick={() => {
                    setModal(null);
                    go("name");
                  }}
                >
                  TAKE TEST
                </button>
              </>
            ) : (
              <>
                <h2>No code needed</h2>
                <p>This internship demonstration is open to explore.</p>
                <button
                  className="dark"
                  onClick={() => {
                    setModal(null);
                    go("name");
                  }}
                >
                  ENTER EXPERIENCE
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
