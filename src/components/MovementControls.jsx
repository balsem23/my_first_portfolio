import { useEffect, useRef } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * Keyboard + mouse-look movement when pointer is locked.
 * Props:
 *  - controlsRef: ref to <PointerLockControls> (to read .isLocked)
 *  - speed?: number (units per second)
 */
export default function MovementControls({ controlsRef, speed = 3 }) {
  const keys = useRef({})
  const { camera } = useThree()
  const dir = useRef(new THREE.Vector3())
  const right = useRef(new THREE.Vector3())

  useEffect(() => {
    const down = (e) => { keys.current[e.code] = true }
    const up = (e) => { keys.current[e.code] = false }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  useFrame((_, delta) => {
    if (!controlsRef.current || !controlsRef.current.isLocked) return

    // Forward vector (ignore vertical tilt for walking)
    camera.getWorldDirection(dir.current)
    dir.current.y = 0
    dir.current.normalize()

    // Right vector
    right.current.crossVectors(dir.current, camera.up).normalize()

    const v = new THREE.Vector3()

    if (keys.current['KeyW'] || keys.current['ArrowUp'])   v.add(dir.current)
    if (keys.current['KeyS'] || keys.current['ArrowDown']) v.addScaledVector(dir.current, -1)
    if (keys.current['KeyD'] || keys.current['ArrowRight']) v.add(right.current)
    if (keys.current['KeyA'] || keys.current['ArrowLeft'])  v.addScaledVector(right.current, -1)

    if (v.lengthSq() > 0) {
      v.normalize().multiplyScalar(speed * delta)
      camera.position.add(v)
    }
  })

  return null
}
