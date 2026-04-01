import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Line } from '@react-three/drei';
import * as THREE from 'three';

/* ── Trail ring (closed loop) ─────────────────────────────────────── */
function TrailRing({ radius = 2.8, yOffset = 0 }) {
  const points = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, yOffset, Math.sin(a) * radius));
    }
    return pts;
  }, [radius, yOffset]);
  return <Line points={points} color="#f0c040" lineWidth={0.5} transparent opacity={0.15} />;
}

/* ── Bezier flight arc ────────────────────────────────────────────── */
function FlightArc({ from, to, color }) {
  const points = useMemo(() => {
    const start = new THREE.Vector3(...from).normalize().multiplyScalar(2.05);
    const end   = new THREE.Vector3(...to).normalize().multiplyScalar(2.05);
    const mid   = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(2.8);
    return new THREE.QuadraticBezierCurve3(start, mid, end).getPoints(30);
  }, [from, to]);
  return <Line points={points} color={color} lineWidth={1.5} transparent opacity={0.6} />;
}

/* ── Mini 3-D airplane ────────────────────────────────────────────── */
function Airplane({ orbitRadius = 2.8, speed = 0.4, tilt = 0.3, yOffset = 0 }) {
  const ref = useRef(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime() * speed;
    ref.current.position.set(
      Math.cos(t) * orbitRadius,
      Math.sin(t * 0.5) * tilt + yOffset,
      Math.sin(t) * orbitRadius,
    );
    ref.current.lookAt(
      Math.cos(t + 0.05) * orbitRadius,
      Math.sin((t + 0.05) * 0.5) * tilt + yOffset,
      Math.sin(t + 0.05) * orbitRadius,
    );
  });
  return (
    <group ref={ref} scale={0.12}>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <cylinderGeometry args={[0.3, 0.15, 3.5, 8]} />
        <meshStandardMaterial color="#e0c850" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.75, 0]}>
        <coneGeometry args={[0.3, 0.8, 8]} />
        <meshStandardMaterial color="#f0d060" metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.2, 0]} rotation={[0, 0, Math.PI / 2]}>
        <boxGeometry args={[0.08, 4, 0.8]} />
        <meshStandardMaterial color="#c0a030" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, -1.5, 0.5]} rotation={[0.2, 0, 0]}>
        <boxGeometry args={[0.06, 0.8, 0.6]} />
        <meshStandardMaterial color="#c0a030" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, -1.5, 0.1]} rotation={[0, 0, Math.PI / 2]}>
        <boxGeometry args={[0.06, 1.6, 0.35]} />
        <meshStandardMaterial color="#c0a030" metalness={0.6} roughness={0.4} />
      </mesh>
      <pointLight position={[0, -2, 0]} intensity={2} distance={3} color="#f0c040" />
    </group>
  );
}

/* ── Globe scene ──────────────────────────────────────────────────── */
const ROUTES = [
  { from: [0.5, 1.5, 1.2],  to: [-1.5, 0.8, 1],  color: '#f0c040' },
  { from: [-1, -0.5, 1.8],  to: [1.2, 1, 1],       color: '#22c55e' },
  { from: [1.8, 0, 0.8],    to: [-0.5, -1.5, 1.2], color: '#f0c040' },
  { from: [-1.8, 1, 0.5],   to: [0.8, -1, 1.5],    color: '#22c55e' },
  { from: [0, 1.8, 0.8],    to: [1.5, -0.5, 1.2],  color: '#f0c040' },
];

function Globe() {
  const globeRef  = useRef(null);
  const innerRef  = useRef(null);
  const pointsRef = useRef(null);

  /* Pre-build BufferGeometry — avoids <bufferAttribute> JSX entirely */
  const particleGeo = useMemo(() => {
    const count = 800;
    const arr   = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.acos(2 * Math.random() - 1);
      const r     = 2.05 + Math.random() * 0.1;
      arr[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      arr[i * 3 + 2] = r * Math.cos(phi);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    return geo;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (globeRef.current)  globeRef.current.rotation.y  = t * 0.10;
    if (innerRef.current)  innerRef.current.rotation.y  = t * 0.10;
    if (pointsRef.current) {
      pointsRef.current.rotation.y = t * 0.05;
      pointsRef.current.rotation.x = t * 0.02;
    }
  });

  return (
    <group>
      {/* Wireframe shell */}
      <mesh ref={globeRef}>
        <icosahedronGeometry args={[2, 3]} />
        <meshBasicMaterial color="#1a2744" wireframe transparent opacity={0.3} />
      </mesh>

      {/* Opaque inner sphere */}
      <mesh ref={innerRef}>
        <sphereGeometry args={[1.98, 32, 32]} />
        <meshBasicMaterial color="#0d1520" transparent opacity={0.8} />
      </mesh>

      {/* Gold particle cloud — geometry passed as prop, no bufferAttribute JSX */}
      <points ref={pointsRef} geometry={particleGeo}>
        <pointsMaterial size={0.015} color="#f0c040" transparent opacity={0.6} sizeAttenuation />
      </points>

      {/* Flight arcs */}
      {ROUTES.map((r, i) => (
        <FlightArc key={i} from={r.from} to={r.to} color={r.color} />
      ))}

      {/* Two orbiting planes */}
      <Airplane orbitRadius={2.8} speed={0.40}  tilt={ 0.3} yOffset={ 0.2} />
      <Airplane orbitRadius={3.2} speed={-0.25} tilt={-0.5} yOffset={-0.3} />

      {/* Orbit trail rings */}
      <TrailRing radius={2.8} yOffset={ 0.2} />
      <TrailRing radius={3.2} yOffset={-0.3} />

      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <pointLight position={[5, 5, 5]}   intensity={0.8} color="#f0c040" />
      <pointLight position={[-5, -3, 3]} intensity={0.5} color="#3b82f6" />
    </group>
  );
}

export default function GlobeScene() {
  return (
    <div style={{ width: '100%', height: '100%' }}>
      <Canvas camera={{ position: [0, 0, 5.5], fov: 45 }}>
        <Globe />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate
          autoRotateSpeed={0.5}
          maxPolarAngle={Math.PI * 0.75}
          minPolarAngle={Math.PI * 0.25}
        />
      </Canvas>
    </div>
  );
}
