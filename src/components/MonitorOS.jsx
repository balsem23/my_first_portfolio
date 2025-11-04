import React, { forwardRef, useImperativeHandle, useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';

const PHASES = { BOOT: 'boot', DESKTOP: 'desktop', CORRUPT: 'corrupt', OVERRIDE: 'override' };

const MonitorOS = forwardRef(function MonitorOS(
  { styleWidth = 720, styleHeight = 480, projects = [], onTimelineEnd, devShort = false },
  ref
) {
  const [phase, setPhase] = useState(PHASES.BOOT);
  const [openId, setOpenId] = useState(null);
  const [hintText, setHintText] = useState('');
  const [fakeMouse, setFakeMouse] = useState({ x: 40, y: 40, show: false });
  const [renameTick, setRenameTick] = useState(0);

  const bootTimer = useRef(null);
  const corruptTimer = useRef(null);
  const renameTimer = useRef(null);
  const cursorTimer = useRef(null);

  useImperativeHandle(ref, () => ({
    glitchNow: () => setPhase(PHASES.CORRUPT),
    reset: () => setPhase(PHASES.BOOT),
  }), []);

  const icons = useMemo(() => ([
    { id: 'bemyear', title: 'Be My Ear', icon: '🗂️' },
    { id: 'restaurant', title: 'Food Delivery', icon: '🍔' },
    { id: 'games', title: 'Games', icon: '🕹️' },
    { id: 'three', title: '3D', icon: '📦' },
  ]), []);

  const itemsByFolder = useMemo(() => ({
    bemyear: projects.filter(p => p.id === 'bemyear'),
    restaurant: projects.filter(p => p.id === 'restaurant'),
    games: projects.filter(p => p.kind === 'game'),
    three: projects.filter(p => p.kind === '3d'),
  }), [projects]);

  // boot → desktop
  useEffect(() => {
    if (phase !== PHASES.BOOT) return;
    bootTimer.current = window.setTimeout(() => {
      setPhase(PHASES.DESKTOP);
      onTimelineEnd?.();
      startAmbientTimers();
    }, 1500);
    return () => { if (bootTimer.current) clearTimeout(bootTimer.current); };
  }, [phase]); // eslint-disable-line

  function startAmbientTimers() {
    const renameEvery = () => Math.floor(15000 + Math.random() * 15000);
    const runRename = () => {
      setRenameTick(t => t + 1);
      renameTimer.current = window.setTimeout(runRename, renameEvery());
    };
    renameTimer.current = window.setTimeout(runRename, renameEvery());

    const cursorEvery = () => Math.floor(25000 + Math.random() * 15000);
    const runCursor = () => {
      animateFakeCursor(1200 + Math.random() * 600);
      cursorTimer.current = window.setTimeout(runCursor, cursorEvery());
    };
    cursorTimer.current = window.setTimeout(runCursor, cursorEvery());

    const ms = devShort ? 20000 : Math.floor(120000 + Math.random() * 60000);
    corruptTimer.current = window.setTimeout(() => setPhase(PHASES.CORRUPT), ms);
  }

  useEffect(() => {
    return () => {
      [bootTimer, corruptTimer, renameTimer, cursorTimer].forEach(r => r.current && clearTimeout(r.current));
    };
  }, []);

  function onOpenFolder(id) { setOpenId(id); }

  function animateFakeCursor(durationMs) {
    setFakeMouse(s => ({ ...s, show: true }));
    const start = performance.now();
    const startX = 30 + Math.random() * (styleWidth - 120);
    const startY = 30 + Math.random() * (styleHeight - 90);
    const endX = 30 + Math.random() * (styleWidth - 80);
    const endY = 30 + Math.random() * (styleHeight - 60);
    const ease = (t) => t < 0.5 ? 2*t*t : -1 + (4 - 2*t)*t;

    function step(now) {
      const t = Math.min(1, (now - start) / durationMs);
      const e = ease(t);
      const x = startX + (endX - startX) * e;
      const y = startY + (endY - startY) * e;
      setFakeMouse({ x, y, show: true });
      if (t < 1) requestAnimationFrame(step);
      else setFakeMouse(s => ({ ...s, show: false }));
    }
    requestAnimationFrame(step);
  }

  // corrupt → override
  useEffect(() => {
    if (phase === PHASES.CORRUPT) {
      const t = window.setTimeout(() => setPhase(PHASES.OVERRIDE), 2200);
      return () => clearTimeout(t);
    }
  }, [phase]);

  // rename hints
  useEffect(() => {
    if (phase !== PHASES.DESKTOP) return;
    const phrases = [
      'README → DON’T LOOK BEHIND YOU',
      'index.html → index?.html',
      'notes.txt → help_me.txt',
      'demo.exe → demon.exe',
    ];
    const msg = phrases[Math.floor(Math.random() * phrases.length)];
    setHintText(msg);
    const t = window.setTimeout(() => setHintText(''), 2800);
    return () => clearTimeout(t);
  }, [renameTick, phase]);

  return (
    <Html transform style={{ width: styleWidth, height: styleHeight, pointerEvents: 'auto' }} className="monitor-root">
      {phase === PHASES.BOOT && <BootScreen />}

      {phase === PHASES.DESKTOP && (
        <Desktop icons={icons} onOpen={onOpenFolder} hintText={hintText}>
          {openId && (
            <Window title={(icons.find(i => i.id === openId) || {}).title || 'Folder'} onClose={() => setOpenId(null)}>
              <FolderGrid items={itemsByFolder[openId] || []} />
            </Window>
          )}
          {fakeMouse.show && (
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              <div
                style={{
                  position: 'absolute',
                  transform: `translate(${fakeMouse.x}px, ${fakeMouse.y}px)`,
                  width: 0, height: 0,
                  borderLeft: '8px solid transparent',
                  borderRight: '8px solid transparent',
                  borderBottom: '18px solid #fff',
                  filter: 'drop-shadow(0 0 4px rgba(0,255,156,0.6))'
                }}
              />
            </div>
          )}
        </Desktop>
      )}

      {phase === PHASES.CORRUPT && <CorruptingDesktop />}
      {phase === PHASES.OVERRIDE && <OverrideScreen />}
    </Html>
  );
});

export default MonitorOS;

/* UI bits */
function BootScreen() {
  return (
    <div className="os boot">
      <div className="bios">
        <p>RetroPortfolio BIOS v1.3</p>
        <p>CPU: 80486DX @ 66MHz</p>
        <p>MEMORY: 16,384 KB OK</p>
        <p>Booting RetroPortfolio OS...</p>
        <p>Loading user profile...</p>
        <p>Accessing project archive...</p>
        <p className="blink">_</p>
      </div>
      <div className="scanlines" />
    </div>
  );
}

function Desktop({ icons, onOpen, hintText, children }) {
  return (
    <div className="os desktop">
      <div className="wallpaper" />
      <div className="icons">
        {icons.map(ic => (
          <button key={ic.id} className="icon" title={ic.title} onClick={() => onOpen(ic.id)}>
            <span className="big">{ic.icon}</span>
            <span className="label">{ic.title}</span>
          </button>
        ))}
      </div>
      <div className={`hint ${hintText ? 'show' : ''}`}>{hintText}</div>
      <div className="taskbar"><span>RetroPortfolio OS</span><span className="clock">🕒</span></div>
      {children}
      <div className="scanlines" />
    </div>
  );
}

function Window({ title, onClose, children }) {
  return (
    <div className="win">
      <div className="win-title">
        <span>{title}</span>
        <button onClick={onClose}>✕</button>
      </div>
      <div className="win-body">{children}</div>
    </div>
  );
}

function FolderGrid({ items = [] }) {
  if (!items.length) return <div className="empty">No items yet.</div>;
  return (
    <div className="grid">
      {items.map(it => (
        <div className="card" key={it.id}>
          {it.cover && <img src={it.cover} alt={it.title} />}
          <div className="meta">
            <div className="title">{it.title}</div>
            {it.desc && <div className="desc">{it.desc}</div>}
            {(it.kind === 'game' || it.kind === '3d') && (
              <div style={{ height: 120, background: '#0e0e0e', marginBottom: 8, display: 'grid', placeItems: 'center' }}>
                <span style={{ opacity: 0.8, fontSize: 12 }}>
                  {it.kind === 'game' ? 'Mini preview (embed/canvas here)' : '3D render loop / GIF'}
                </span>
              </div>
            )}
            <div className="row">
              {it.link && <a href={it.link} target="_blank" rel="noreferrer">Live</a>}
              {it.repo && <a href={it.repo} target="_blank" rel="noreferrer">Code</a>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function CorruptingDesktop() {
  return (
    <div className="os desktop" style={{ filter: 'contrast(1.2) saturate(1.15)' }}>
      <div className="wallpaper" />
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#cfe',
        textShadow: '0 0 8px rgba(0,255,156,.35)', animation: 'glitch-skew 1.6s infinite' }}>
        <div style={{ textAlign: 'center', fontFamily: '"Courier New", monospace' }}>
          <div style={{ fontSize: 18, marginBottom: 10 }}>…corrupting archive…</div>
          <div style={{ fontSize: 12, opacity: .8 }}>icons duplicating, text scrambling, system freezing</div>
        </div>
      </div>
      <div className="scanlines" />
    </div>
  );
}

function OverrideScreen() {
  return (
    <div className="os boot" style={{ background: '#000', color: '#0f8' }}>
      <div className="bios" style={{ color: '#0f8' }}>
        <p>SYSTEM OVERRIDE.</p>
        <p>YOU SHOULDN’T HAVE SEEN THIS.</p>
        <p className="blink">_</p>
      </div>
      <div className="scanlines" />
    </div>
  );
}
