import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * 首屏三棱镜 H —— 三根圆角金属条拼出的 H, 加一圈细环与浮尘。
 * 不依赖任何图片或 HDR 文件: 反光来自 three 自带的 RoomEnvironment。
 * 交互: 按住拖动旋转; 松手后缓慢自转; 尊重 prefers-reduced-motion。
 */
export function HeroScene({ theme }: { theme: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isDark = theme !== 'light';

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      // 没有 WebGL 时退回纯 CSS 光晕, 不影响页面。
      el.dataset.fallback = '1';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    camera.position.set(0, 0.25, 8.6);
    camera.lookAt(0, 0, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.05).texture;
    scene.environment = envTex;

    // 灯光: 一盏主光 + 紫 / 青两盏勾边, 金属表面就有了"发布会灯光"的层次。
    const key = new THREE.DirectionalLight(0xffffff, isDark ? 1.5 : 1.9);
    key.position.set(3.5, 4.5, 5);
    const rimA = new THREE.PointLight(0x8b7bff, isDark ? 60 : 28, 18, 1.6);
    rimA.position.set(-3.6, 1.8, 2.6);
    const rimB = new THREE.PointLight(0x4fd1c5, isDark ? 45 : 20, 18, 1.6);
    rimB.position.set(3.2, -2.2, 2.2);
    scene.add(key, rimA, rimB);

    const group = new THREE.Group();
    scene.add(group);

    const metal = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(isDark ? 0x8b7cff : 0x6553e8),
      metalness: 0.86,
      roughness: 0.16,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      iridescence: 0.9,
      iridescenceIOR: 1.35,
      envMapIntensity: isDark ? 1.45 : 1.2,
    });

    const bar = new RoundedBoxGeometry(0.62, 2.62, 0.62, 10, 0.29);
    const cross = new RoundedBoxGeometry(1.66, 0.62, 0.62, 10, 0.29);
    const left = new THREE.Mesh(bar, metal);
    const right = new THREE.Mesh(bar, metal);
    const mid = new THREE.Mesh(cross, metal);
    left.position.x = -0.86;
    right.position.x = 0.86;
    group.add(left, right, mid);

    const gem = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 48, 32),
      new THREE.MeshPhysicalMaterial({
        color: 0x7ff0e2,
        emissive: 0x2fd9c6,
        emissiveIntensity: 1.5,
        roughness: 0.12,
        metalness: 0.1,
        clearcoat: 1,
      }),
    );
    gem.position.set(0, 0, 0.42);
    group.add(gem);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.014, 8, 220),
      new THREE.MeshBasicMaterial({ color: isDark ? 0xa79bff : 0x7f6cf0, transparent: true, opacity: isDark ? 0.55 : 0.45 }),
    );
    halo.rotation.x = 1.24;
    halo.rotation.y = 0.28;
    const halo2 = halo.clone();
    halo2.material = halo.material.clone();
    halo2.material.opacity = 0.22;
    halo2.rotation.set(0.72, -0.5, 0.4);
    halo2.scale.setScalar(1.28);
    group.add(halo, halo2);

    // 浮尘: 一层小点, 慢慢绕 H 转动。
    const COUNT = 110;
    const positions = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i += 1) {
      const r = 2.05 + Math.random() * 1.6;
      const a = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 3.4;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(a) * r * 0.7 - 0.3;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: isDark ? 0xc6bcff : 0x7a68e8,
        size: 0.038,
        transparent: true,
        opacity: isDark ? 0.75 : 0.55,
        depthWrite: false,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
        sizeAttenuation: true,
      }),
    );
    scene.add(dust);

    const resize = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // 拖拽旋转
    let targetY = -0.55;
    let targetX = 0.16;
    let curY = targetY;
    let curX = targetX;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('is-dragging');
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetY += (e.clientX - lastX) * 0.011;
      targetX = Math.max(-1.1, Math.min(1.1, targetX + (e.clientY - lastY) * 0.008));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      el.releasePointerCapture?.(e.pointerId);
      el.classList.remove('is-dragging');
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);

    let visible = true;
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    }, { threshold: 0.02 });
    io.observe(el);

    const clock = new THREE.Clock();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!visible) return;
      const t = clock.elapsedTime;
      if (!dragging && !reduced) targetY += dt * 0.24;
      curY += (targetY - curY) * (reduced ? 1 : 0.075);
      curX += (targetX - curX) * (reduced ? 1 : 0.075);
      group.rotation.set(curX, curY, 0);
      group.position.y = reduced ? 0 : Math.sin(t * 0.75) * 0.09;
      halo.rotation.z = t * 0.08;
      halo2.rotation.z = -t * 0.05;
      dust.rotation.y = t * 0.035;
      (gem.material as THREE.MeshPhysicalMaterial).emissiveIntensity = reduced ? 1.4 : 1.35 + Math.sin(t * 2.1) * 0.35;
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = (mesh as unknown as { material?: THREE.Material }).material;
        if (mat) {
          for (const m of Array.isArray(mat) ? mat : [mat]) m.dispose();
        }
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentElement === el) el.removeChild(renderer.domElement);
    };
  }, [theme]);

  return <div className="hero-scene" ref={host} />;
}
