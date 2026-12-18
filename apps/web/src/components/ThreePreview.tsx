import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { disposeTree } from "../game/utils";

export interface PreviewContent {
  object: THREE.Object3D;
  update?: (time: number, dt: number) => void;
  /** Optional manual framing overrides. */
  centerY?: number;
  radius?: number;
  height?: number;
}

export interface ThreePreviewProps {
  content: PreviewContent | null;
  className?: string;
  autoRotate?: boolean;
  interactive?: boolean;
  pedestal?: boolean;
  hint?: string | false;
  children?: ReactNode;
}

interface StageOpts {
  autoRotate: boolean;
  interactive: boolean;
  pedestal: boolean;
}

class PreviewStage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  opts: StageOpts;
  yaw = 0.55;
  pitch = 0.16;
  dist = 5;
  minDist = 2;
  maxDist = 12;
  targetY = 1;
  autoRotate: boolean;
  interactive: boolean;
  content: PreviewContent | null = null;
  disposed = false;
  private raf = 0;
  private last = 0;
  private time = 0;
  private dragging: { id: number; x: number; y: number; moved: number } | null = null;
  private pinch: { dist: number } | null = null;
  private pointers = new Map<number, { x: number; y: number }>();
  private holdUntil = 0;
  private pedestalGroup: THREE.Group;
  private resizeObs: ResizeObserver;

  constructor(container: HTMLElement, opts: StageOpts) {
    this.container = container;
    this.opts = opts;
    this.autoRotate = opts.autoRotate;
    this.interactive = opts.interactive;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.style.display = "block";
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.canvas.style.touchAction = "none";
    container.appendChild(this.canvas);

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 90);

    const hemi = new THREE.HemisphereLight("#fff4f9", "#d7c4d2", 1.45);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight("#fff3df", 2.3);
    key.position.set(4.5, 7.5, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 5;
    key.shadow.camera.bottom = -2;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 24;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.03;
    this.scene.add(key);
    const fill = new THREE.DirectionalLight("#f6cfe2", 0.85);
    fill.position.set(-5, 3, 2);
    this.scene.add(fill);
    const rim = new THREE.DirectionalLight("#cdb9ff", 0.7);
    rim.position.set(0, 4, -6);
    this.scene.add(rim);

    // Soft pastel pedestal
    this.pedestalGroup = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.28, 1.42, 0.16, 56),
      new THREE.MeshStandardMaterial({ color: "#fff7fb", roughness: 0.9, metalness: 0 }),
    );
    base.position.y = -0.08;
    base.receiveShadow = true;
    this.pedestalGroup.add(base);
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.28, 0.038, 10, 56),
      new THREE.MeshStandardMaterial({ color: "#f4b6c8", roughness: 0.6 }),
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.005;
    this.pedestalGroup.add(rimRing);
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(1.18, 48),
      new THREE.MeshBasicMaterial({ color: "#ffe9f2", transparent: true, opacity: 0.55, depthWrite: false }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.004;
    this.pedestalGroup.add(glow);
    this.pedestalGroup.visible = opts.pedestal;
    this.scene.add(this.pedestalGroup);

    this.canvas.addEventListener("pointerdown", this.onDown);
    window.addEventListener("pointermove", this.onMove, { passive: true });
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("pointercancel", this.onUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.resize();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  setContent(content: PreviewContent | null): void {
    if (this.content && this.content.object !== content?.object) {
      this.scene.remove(this.content.object);
      disposeTree(this.content.object);
    }
    this.content = content;
    if (!content) return;
    if (!content.object.parent) this.scene.add(content.object);
    content.object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(content.object);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const height = content.height ?? Math.max(0.6, size.y);
    const width = Math.max(size.x, size.z, 0.5);
    this.targetY = content.centerY ?? center.y;
    const fitH = Math.max(height, width * 0.72);
    this.dist = THREE.MathUtils.clamp((fitH / (2 * Math.tan(fovRad / 2))) * 1.5 + width * 0.25, 2.4, 18);
    this.minDist = this.dist * 0.5;
    this.maxDist = this.dist * 2.1;
    this.pitch = 0.15;
    // Scale the pedestal so bigger models sit nicely on it.
    if (this.opts.pedestal) {
      const r = THREE.MathUtils.clamp(Math.max(width * 0.5 + 0.25, 0.7), 1.0, 2.4);
      this.pedestalGroup.scale.set(r / 1.28, 1, r / 1.28);
    }
  }

  private resize(): void {
    const w = this.container.clientWidth || 300;
    const h = this.container.clientHeight || 300;
    if (w < 2 || h < 2) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private onDown = (e: PointerEvent): void => {
    if (!this.interactive) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      const pts = [...this.pointers.values()];
      this.pinch = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1 };
      this.dragging = null;
      return;
    }
    this.dragging = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
  };

  private onMove = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    if (p) {
      p.x = e.clientX;
      p.y = e.clientY;
    }
    if (this.pinch && this.pointers.size >= 2) {
      const pts = [...this.pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      this.dist = THREE.MathUtils.clamp(this.dist * (this.pinch.dist / d), this.minDist, this.maxDist);
      this.pinch = { dist: d };
      this.holdUntil = performance.now() + 2500;
      return;
    }
    if (!this.dragging || e.pointerId !== this.dragging.id) return;
    const dx = e.clientX - this.dragging.x;
    const dy = e.clientY - this.dragging.y;
    this.dragging.x = e.clientX;
    this.dragging.y = e.clientY;
    this.dragging.moved += Math.abs(dx) + Math.abs(dy);
    this.yaw -= dx * 0.009;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.005, -0.12, 0.85);
    this.holdUntil = performance.now() + 2500;
  };

  private onUp = (e: PointerEvent): void => {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (this.dragging && e.pointerId === this.dragging.id) this.dragging = null;
  };

  private onWheel = (e: WheelEvent): void => {
    if (!this.interactive) return;
    e.preventDefault();
    this.dist = THREE.MathUtils.clamp(this.dist * (1 + e.deltaY * 0.001), this.minDist, this.maxDist);
    this.holdUntil = performance.now() + 2500;
  };

  private loop = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    if (this.content?.update) this.content.update(this.time, dt);
    if (this.autoRotate && !this.dragging && !this.pinch && now > this.holdUntil) this.yaw += dt * 0.3;
    const cp = Math.cos(this.pitch);
    this.camera.position.set(Math.sin(this.yaw) * cp * this.dist, this.targetY + Math.sin(this.pitch) * this.dist, Math.cos(this.yaw) * cp * this.dist);
    this.camera.lookAt(0, this.targetY, 0);
    this.renderer.render(this.scene, this.camera);
  };

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onDown);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("pointercancel", this.onUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
    if (this.content) {
      this.scene.remove(this.content.object);
      disposeTree(this.content.object);
    }
    this.content = null;
    disposeTree(this.pedestalGroup);
    this.renderer.dispose();
    this.canvas.remove();
  }
}

export function ThreePreview({ content, className, autoRotate = true, interactive = true, pedestal = true, hint = "Seret untuk memutar · cubit/scroll untuk zoom", children }: ThreePreviewProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<PreviewStage | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const stage = new PreviewStage(el, { autoRotate, interactive, pedestal });
    stageRef.current = stage;
    return () => {
      stageRef.current = null;
      stage.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    stageRef.current?.setContent(content);
  }, [content]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.autoRotate = autoRotate;
    stage.interactive = interactive;
  }, [autoRotate, interactive]);

  return (
    <div className={`preview ${className ?? ""}`} ref={wrapRef}>
      {children}
      {hint && interactive ? <div className="preview-hint">{hint}</div> : null}
    </div>
  );
}
