import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Html, PointerLockControls, useProgress } from '@react-three/drei';
import OldPC from './components/OldPC';
import MovementControls from './components/MovementControls';
import { projects } from './data/projects';
import * as THREE from 'three';
import './index.css';

/** Loader overlay — MUST live inside <Canvas> */
function CRTLoaderOverlay() {
  const { progress } = useProgress();
  if (progress >= 100) return null;
  return (
    <Html fullscreen>
      <div className="crt-loading">
        <div className="crt-scanlines"></div>
        <div className="crt-text">
          <p className="typewriter">Initializing system...</p>
          <p>Loading Assets: {Math.floor(progress)}%</p>
        </div>
      </div>
    </Html>
  );
}

/** Sets a callback when loading hits 100 (inside <Canvas>) */
function ProgressWatcher({ onReady }) {
  const { progress } = useProgress();
  useEffect(() => {
    if (progress >= 100) onReady?.();
  }, [progress, onReady]);
  return null;
}

/** Watches distance & fires callbacks (inside <Canvas>) */
function BoundaryWatcher({
  controlsRef,
  onWarn,
  onFar,
  warnRadius = 10,
  farRadius = 20,
  cooldownMs = 3000,
  officeCenter = new THREE.Vector3(0, 0, 0),
  disabled = false, // <-- NEW: pause while menus open
}) {
  const lastWarnAt = useRef(0);
  const farLatched = useRef(false);

  useFrame(() => {
    if (disabled) return; // pause when files menu is open

    const ctl = controlsRef.current;
    const obj = ctl?.getObject?.();
    if (!obj) return;

    const p = obj.position;
    const dx = p.x - officeCenter.x;
    const dz = p.z - officeCenter.z;
    const dist = Math.hypot(dx, dz);

    const now = performance.now();
    if (dist > warnRadius && now - lastWarnAt.current > cooldownMs) {
      lastWarnAt.current = now;
      onWarn(dist);
    }
    if (dist > farRadius && !farLatched.current) {
      farLatched.current = true;
      onFar(dist);
      setTimeout(() => {
        farLatched.current = false;
      }, cooldownMs * 2);
    }
  });

  return null;
}

export default function App() {
  const controlsRef = useRef(null);
  const osRef = useRef(null);
  const pcActionsRef = useRef(null);

  const [locked, setLocked] = useState(false);
  const [timelineDone, setTimelineDone] = useState(false);
  const [warnText, setWarnText] = useState(null);
  const [snapFx, setSnapFx] = useState(false);

  // Projects window state + selection
  const [showFiles, setShowFiles] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const wasLockedRef = useRef(false);
  const fileButtonsRef = useRef([]);

  // ✅ Use ONLY the projects that exist now in projects.ts
  const fileItems = useMemo(() => projects.map((p) => p.title), []);

  const warnings = useMemo(
    () => [
      'SYSTEM BREACH: return immediately.',
      'The dark is watching you.',
      "You shouldn't be here...",
      'Unknown entity detected in your path.',
      'Signal corrupted... turn back.',
      'They can see you now.',
      "Memory leak... they're coming.",
      'Return to the terminal before it\'s too late.',
    ],
    []
  );
  const pickWarning = () => warnings[Math.floor(Math.random() * warnings.length)];

  // Show Explore overlay only when timeline is done, not locked, AND not in files menu
  const showOverlay = timelineDone && !locked && !showFiles;
  const enterWorld = () => controlsRef.current?.lock();

  // Warn / Far logic
  const handleWarn = () => {
    setWarnText(pickWarning());
    osRef.current?.glitchNow?.();
    setTimeout(() => setWarnText(null), 2500);
  };
  const handleFar = () => {
    osRef.current?.glitchNow?.();
    setSnapFx(true);
    setTimeout(() => {
      pcActionsRef.current?.snapPlayerInFront?.();
    }, 1000);
    setTimeout(() => setSnapFx(false), 1400);
  };

  // --- OPEN/CLOSE PROJECTS (freeze world + keyboard nav) ---
  const openFiles = () => {
    // remember if we were locked, then unlock so the cursor is free
    wasLockedRef.current = !!controlsRef.current?.isLocked;
    controlsRef.current?.unlock?.();
    setSelectedIndex(0);
    setShowFiles(true);
  };

  const closeFiles = () => {
    setShowFiles(false);
    // re-lock if we were locked before opening
    if (wasLockedRef.current) controlsRef.current?.lock?.();
  };

  // Auto-focus the selected button when opening or changing selection
  useEffect(() => {
    if (!showFiles) return;
    const btn = fileButtonsRef.current[selectedIndex];
    btn?.focus?.();
  }, [showFiles, selectedIndex]);

  // Keyboard navigation while files are open
  useEffect(() => {
    if (!showFiles) return;
    const cols = 2; // 2x2 grid

    const onKey = (e) => {
      // prevent game movement while menu open
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        setSelectedIndex((i) => Math.min(fileItems.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        setSelectedIndex((i) => Math.max(0, i - cols));
      } else if (e.key === 'ArrowDown') {
        setSelectedIndex((i) => Math.min(fileItems.length - 1, i + cols));
      } else if (e.key === 'Enter' || e.key === ' ') {
        const btn = fileButtonsRef.current[selectedIndex];
        if (btn) btn.click();
      } else if (e.key === 'Escape') {
        closeFiles();
      }
    };

    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [showFiles, selectedIndex, fileItems.length]);

  // ✅ open hosted URL from projects.ts
  const onOpenItem = (label) => {
    const project = projects.find((p) => p.title === label);
    const url = project?.link;

    if (url) window.open(url, '_blank');
    closeFiles();
  };

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', zIndex: 0 }}>
      {showOverlay && (
        <div
          id="explore-overlay"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 999999,
            background: 'rgba(0,0,0,0.75)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            pointerEvents: 'auto',
          }}
        >
          <div style={{ textAlign: 'center', maxWidth: 520, padding: 24 }}>
            <h1 style={{ marginBottom: 12 }}>Explore</h1>
            <p>
              Move: <b>W A S D</b> / Arrows
            </p>
            <p>
              Look: <b>Mouse</b> (click to lock)
            </p>
            <button
              onClick={enterWorld}
              style={{ marginTop: 16, padding: '10px 18px', fontWeight: 700, border: 'none', cursor: 'pointer' }}
            >
              Click to Enter
            </button>
          </div>
        </div>
      )}

      {/* creepy warning flash */}
      {warnText && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 24,
            display: 'grid',
            placeItems: 'center',
            pointerEvents: 'none',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              padding: '12px 18px',
              fontFamily: '"Courier New", monospace',
              fontSize: 18,
              color: '#0f8',
              background: 'rgba(0,0,0,0.85)',
              border: '1px solid rgba(0,255,156,.35)',
              textShadow: '0 0 6px rgba(0,255,156,.6), 0 0 12px rgba(0,255,156,.4)',
              boxShadow: '0 0 18px rgba(0,255,156,.2)',
              filter: 'contrast(1.15)',
              animation: 'warn-glitch 0.8s steps(2,end) infinite, warn-pop 200ms ease-out',
            }}
          >
            {warnText}
          </div>
        </div>
      )}

      {/* GLITCH return FX overlay */}
      {snapFx && (
        <div className="fx-glitch-wrap">
          <div className="fx-glitch-cover" />
          <div className="fx-scanlines" />
          <div className="fx-text">
            <span>SIGNAL LOST</span>
          </div>
        </div>
      )}

      {/* Files window (keyboard navigable) */}
      {showFiles && (
        <div className="files-overlay" onClick={closeFiles}>
          <div className="files-win" onClick={(e) => e.stopPropagation()}>
            <div className="files-title">
              <span>PROJECT ARCHIVE</span>
              <button onClick={closeFiles}>✕</button>
            </div>
            <div className="files-body">
              {fileItems.map((label, i) => (
                <button
                  key={label}
                  ref={(el) => (fileButtonsRef.current[i] = el)}
                  className={`file-item ${i === selectedIndex ? 'selected' : ''}`}
                  onClick={() => onOpenItem(label)}
                >
                  📁 {label}
                </button>
              ))}
            </div>
            <div className="files-status">Use ← ↑ ↓ → then Enter — Esc to close</div>
          </div>
        </div>
      )}

      {/* All drei/r3f things belong below */}
      <Canvas camera={{ position: [0, 1.6, 6], fov: 60 }} style={{ position: 'absolute', inset: 0 }}>
        {/* Loader & readiness */}
        <CRTLoaderOverlay />
        <ProgressWatcher onReady={() => setTimelineDone(true)} />

        <Suspense fallback={null}>
          <OldPC
            projects={projects}
            locked={locked}
            controlsRef={controlsRef}
            uiMuted={showOverlay}
            onTimelineEnd={() => setTimelineDone(true)}
            osRef={osRef}
            pcActionsRef={pcActionsRef}
            onOpenProjects={openFiles} // opens + freezes world
          />
        </Suspense>

        <PointerLockControls
          ref={controlsRef}
          makeDefault
          onLock={() => setLocked(true)}
          onUnlock={() => setLocked(false)}
        />

        <BoundaryWatcher
          controlsRef={controlsRef}
          onWarn={handleWarn}
          onFar={handleFar}
          warnRadius={10}
          farRadius={20}
          cooldownMs={3000}
          disabled={showFiles} // <-- pause warnings/glitches while menu is open
        />

        {/* Freeze movement while files open by setting speed=0 */}
        <MovementControls controlsRef={controlsRef} speed={showFiles ? 0 : 3.0} />
        <ambientLight intensity={0.6} />
<directionalLight position={[5, 10, 5]} intensity={1} />
      </Canvas>
    </div>
  );
}
