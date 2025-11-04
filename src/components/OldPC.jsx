import React, { useEffect, useMemo, useRef, useImperativeHandle, useState } from 'react';
import { Center, Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import MonitorOS from './MonitorOS';

const PLAYER_HEIGHT = 6.8;
const STAND_OFF = 2.8;
const HTML_OFFSET = 0.015;

// Near prompt thresholds
const NEAR_ON = 5.0;
const NEAR_OFF = 6.0;

export default function OldPC({
  projects = [],
  locked = false,
  uiMuted = false,
  controlsRef,
  onTimelineEnd,
  osRef,
  pcActionsRef,
  onOpenProjects, // called when P pressed near monitor
}) {
  const group = useRef(null);
  const { scene } = useGLTF('/models/office.glb');
  const [isNear, setIsNear] = useState(false);

  // hide GLB floor + shadows
  useEffect(() => {
    const FLOOR_NAME_RE = /(floor|ground|plane|carpet)/i;
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (FLOOR_NAME_RE.test(o.name)) {
          o.visible = false;
          o.castShadow = false;
          o.receiveShadow = false;
        }
      }
    });
  }, [scene]);

  // sit model on y=0
  useEffect(() => {
    if (!group.current) return;
    const t = setTimeout(() => {
      const box = new THREE.Box3().setFromObject(group.current);
      const minY = box.min.y;
      group.current.position.y += -minY + 0.001;
    }, 0);
    return () => clearTimeout(t);
  }, [scene]);

  const screenInfo = useMemo(() => {
    let screenMesh = null;
    scene.traverse((o) => {
      if (o.isMesh && /screen|monitor|crt|display/i.test(o.name)) screenMesh = o;
    });
    if (!screenMesh) scene.traverse((o) => { if (!screenMesh && o.isMesh) screenMesh = o; });
    return { screenMesh };
  }, [scene]);

  const getScreenPose = () => {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const forward = new THREE.Vector3(0, 0, 1);
    if (screenInfo.screenMesh) {
      screenInfo.screenMesh.getWorldPosition(pos);
      screenInfo.screenMesh.getWorldQuaternion(quat);
      forward.applyQuaternion(quat).normalize();
    } else {
      pos.set(0, 1.05, 0.72);
      forward.set(0, 0, 1);
    }
    return { pos, forward };
  };

  const snapPlayerInFront = () => {
    const ctl = controlsRef?.current;
    if (!ctl?.getObject) return;

    const { pos: screenPos, forward } = getScreenPose();
    const a = screenPos.clone().add(forward.clone().multiplyScalar(STAND_OFF));
    const b = screenPos.clone().add(forward.clone().multiplyScalar(-STAND_OFF));
    const stand = a.distanceTo(screenPos) >= b.distanceTo(screenPos) ? a : b;

    const player = ctl.getObject();
    player.position.set(stand.x, PLAYER_HEIGHT, stand.z);

    const dx = screenPos.x - player.position.x;
    const dy = screenPos.y - player.position.y;
    const dz = screenPos.z - player.position.z;
    const yaw = Math.atan2(dx, dz);
    const dist = Math.hypot(dx, dz);
    const pitch = -Math.atan2(dy, dist);

    player.rotation.set(0, yaw, 0);
    if (ctl.pitchObject?.rotation) ctl.pitchObject.rotation.x = pitch;
  };

  useImperativeHandle(pcActionsRef, () => ({ snapPlayerInFront }), [controlsRef, screenInfo]);

  useEffect(() => { const t = setTimeout(snapPlayerInFront, 0); return () => clearTimeout(t); }, [screenInfo.screenMesh]);
  useEffect(() => { if (locked) snapPlayerInFront(); }, [locked]);

  // nearness each frame
  useFrame(() => {
    const ctl = controlsRef?.current;
    const obj = ctl?.getObject?.();
    if (!obj) return;

    const { pos: screenPos } = getScreenPose();
    const dx = obj.position.x - screenPos.x;
    const dz = obj.position.z - screenPos.z;
    const dist = Math.hypot(dx, dz);
    setIsNear(prev => (prev ? dist <= NEAR_OFF : dist <= NEAR_ON));
  });

  // key: P to open files when near
  useEffect(() => {
    const onKey = (e) => {
      if (uiMuted) return;     // allow while 'locked'
      if (!isNear) return;
      if (e.key === 'p' || e.key === 'P') onOpenProjects?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isNear, uiMuted, onOpenProjects]);

  const { pos: htmlPos, forward: htmlForward } = getScreenPose();
  const htmlWorldPos = htmlPos.clone().add(htmlForward.clone().multiplyScalar(HTML_OFFSET));

  // Position the small prompt slightly offset from monitor plane
  const promptOffset = htmlForward.clone().multiplyScalar(0.04);
  const promptPos = htmlPos.clone().add(promptOffset).add(new THREE.Vector3(0.08, 0.07, 0));

  return (
    <group ref={group} dispose={null}>
      <Center>
        <primitive object={scene} />
      </Center>

      {/* “Press P” prompt (when near & controls are locked & UI not muted) */}
   {isNear && locked && !uiMuted && (
  <Html
    transform
    distanceFactor={1.0} // smaller value => appears larger on screen
    position={[promptPos.x, promptPos.y, promptPos.z]}
    zIndexRange={[1, 1]}
    style={{ pointerEvents: 'none' }}
  >
    {/* scale wrapper so it's BIG */}
    <div style={{ transform: 'scale(1.9)', transformOrigin: 'left center' }}>
      <div className="p-keycap">
        <span className="p-key">P</span>
        <span className="p-text">Open Files</span>
      </div>
    </div>
  </Html>
)}


      {/* Monitor UI */}
      <Html
        transform
        occlude
        distanceFactor={1.5}
        position={[htmlWorldPos.x, htmlWorldPos.y, htmlWorldPos.z]}
        zIndexRange={[0, 0]}
        style={{ width: 720, height: 480, pointerEvents: uiMuted || locked ? 'none' : 'auto' }}
      >
        <div className="crt-wrap">
          <MonitorOS ref={osRef} projects={projects} onTimelineEnd={onTimelineEnd} />
        </div>
      </Html>
    </group>
  );
}

useGLTF.preload('/models/office.glb');
