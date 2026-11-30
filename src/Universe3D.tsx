import React, { useEffect, useRef } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';

export const Universe3D: React.FC<{ chapter: number; progress: number }> = ({ chapter, progress }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020206, 0.015);

    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Ambient & Point Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);
    const pointLight = new THREE.PointLight(0xff8800, 4, 120);
    pointLight.position.set(0, 0, 0);
    scene.add(pointLight);

    // 1. Background 3D Starfield (2,500 Stars)
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(2500 * 3);
    for (let i = 0; i < 2500 * 3; i++) {
      starPos[i] = (Math.sin(i * 12.9898) * 43758.5453 - Math.floor(Math.sin(i * 12.9898) * 43758.5453) - 0.5) * 180;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.45, transparent: true, opacity: 0.85 });
    const stars = new THREE.Points(starGeo, starMat);
    stars.rotation.y = frame * 0.0015;
    scene.add(stars);

    // CHAPTER 1: 3D Cosmic Warp Rings & Deep Space Fly-Through
    if (chapter === 1) {
      camera.position.set(Math.sin(frame * 0.01) * 3, Math.cos(frame * 0.01) * 2, 28 - progress * 14);
      camera.lookAt(0, 0, 0);
      for (let r = 0; r < 12; r++) {
        const ringGeo = new THREE.TorusGeometry(4 + r * 1.4, 0.06, 16, 100);
        const ringMat = new THREE.MeshBasicMaterial({ color: r % 2 === 0 ? 0xff7b00 : 0x3a86ff, transparent: true, opacity: 0.45 });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.z = -r * 4 + ((frame * 0.15) % 4);
        ring.rotation.z = frame * 0.01 * (r % 2 === 0 ? 1 : -1);
        scene.add(ring);
      }
    }

    // CHAPTER 2: Giant Blue Star Collapse & Supernova Shockwave
    if (chapter === 2) {
      const angle = frame * 0.012;
      camera.position.set(Math.sin(angle) * 24, 6, Math.cos(angle) * 24);
      camera.lookAt(0, 0, 0);

      const starScale = Math.max(0.4, 3.8 - progress * 3.2);
      const starMesh = new THREE.Mesh(
        new THREE.SphereGeometry(starScale, 32, 32),
        new THREE.MeshBasicMaterial({ color: progress > 0.6 ? 0xff4500 : 0x4cc9f0 })
      );
      scene.add(starMesh);

      // Expanding Shockwave Rings
      for (let s = 0; s < 4; s++) {
        const waveRadius = ((progress * 18 + s * 4) % 16) + 1;
        const wave = new THREE.Mesh(
          new THREE.RingGeometry(waveRadius, waveRadius + 0.35, 64),
          new THREE.MeshBasicMaterial({ color: 0xffaa00, side: THREE.DoubleSide, transparent: true, opacity: Math.max(0, 1 - waveRadius / 16) })
        );
        wave.rotation.x = Math.PI / 2.3 + s * 0.2;
        scene.add(wave);
      }
    }

    // CHAPTER 3: Interstellar Volumetric Black Hole + Orbiting 3D Camera
    if (chapter === 3) {
      const camAngle = -0.5 + progress * 1.2;
      camera.position.set(Math.sin(camAngle) * 22, 5 + Math.sin(frame * 0.02) * 2, Math.cos(camAngle) * 22);
      camera.lookAt(0, 0, 0);

      // Pitch Black Core
      const core = new THREE.Mesh(new THREE.SphereGeometry(3.4, 48, 48), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      scene.add(core);

      // Glowing Photon Ring
      const photon = new THREE.Mesh(
        new THREE.TorusGeometry(3.65, 0.12, 24, 100),
        new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
      );
      photon.lookAt(camera.position);
      scene.add(photon);

      // Multi-layered Volumetric Accretion Disk
      for (let d = 0; d < 7; d++) {
        const disk = new THREE.Mesh(
          new THREE.TorusGeometry(4.6 + d * 0.85, 0.38 - d * 0.04, 16, 120),
          new THREE.MeshBasicMaterial({
            color: d < 2 ? 0xffdd77 : d < 5 ? 0xff6b00 : 0xd00000,
            transparent: true,
            opacity: 0.72 - d * 0.08
          })
        );
        disk.rotation.x = Math.PI / 2.25;
        disk.rotation.z = frame * (0.03 - d * 0.002);
        scene.add(disk);
      }
    }

    // CHAPTER 4: 3D Spacetime Fabric Gravity Well (Einstein Grid)
    if (chapter === 4) {
      camera.position.set(0, 14, 24 - progress * 6);
      camera.lookAt(0, -3, 0);

      const gridGeo = new THREE.PlaneGeometry(36, 36, 48, 48);
      const pos = gridGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const dist = Math.sqrt(x * x + y * y);
        const depth = -14 / (dist * 0.45 + 1.1);
        pos.setZ(i, depth + Math.sin(dist - frame * 0.08) * 0.25);
      }
      gridGeo.computeVertexNormals();
      const gridMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, wireframe: true, transparent: true, opacity: 0.55 });
      const gridMesh = new THREE.Mesh(gridGeo, gridMat);
      gridMesh.rotation.x = -Math.PI / 2;
      scene.add(gridMesh);

      const mass = new THREE.Mesh(new THREE.SphereGeometry(1.5, 32, 32), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      mass.position.set(0, -6, 0);
      scene.add(mass);
    }

    // CHAPTER 5: 3D Milky Way Spiral Galaxy & Sagittarius A*
    if (chapter === 5) {
      camera.position.set(Math.sin(frame * 0.008) * 18, 16 - progress * 6, Math.cos(frame * 0.008) * 24);
      camera.lookAt(0, 0, 0);

      const galGeo = new THREE.BufferGeometry();
      const galCount = 4000;
      const galPos = new Float32Array(galCount * 3);
      const galCol = new Float32Array(galCount * 3);
      for (let i = 0; i < galCount; i++) {
        const radius = (i / galCount) * 18;
        const spinAngle = radius * 0.65 + (i % 4) * ((Math.PI * 2) / 4) + frame * 0.004;
        galPos[i * 3] = Math.cos(spinAngle) * radius;
        galPos[i * 3 + 1] = Math.sin(i) * (0.6 - radius * 0.02);
        galPos[i * 3 + 2] = Math.sin(spinAngle) * radius;

        galCol[i * 3] = 1.0;
        galCol[i * 3 + 1] = Math.max(0.35, 1.0 - radius / 18);
        galCol[i * 3 + 2] = Math.min(1.0, 0.4 + radius / 18);
      }
      galGeo.setAttribute('position', new THREE.BufferAttribute(galPos, 3));
      galGeo.setAttribute('color', new THREE.BufferAttribute(galCol, 3));
      const galMat = new THREE.PointsMaterial({ size: 0.28, vertexColors: true });
      scene.add(new THREE.Points(galGeo, galMat));
    }

    renderer.render(scene, camera);
    return () => {
      renderer.dispose();
    };
  }, [frame, chapter, progress, width, height]);

  return <div ref={mountRef} style={{ position: 'absolute', inset: 0 }} />;
};
