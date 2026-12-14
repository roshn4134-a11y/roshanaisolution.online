import { RopeNode, computeCordPullState, stepVerletRope } from './logic';

export interface PullCordOptions {
  button: HTMLButtonElement;
  cordPath: SVGPathElement;
  handleGroup: SVGGElement;
  getReducedMotion: () => boolean;
  onActivate: () => void;
  onTensionTick?: (progress: number) => void;
}

export class PullCordController {
  private readonly button: HTMLButtonElement;
  private readonly cordPath: SVGPathElement;
  private readonly handleGroup: SVGGElement;
  private readonly getReducedMotion: () => boolean;
  private readonly onActivate: () => void;
  private readonly onTensionTick?: (progress: number) => void;

  private readonly anchorX = 32;
  private readonly anchorY = 6;
  private readonly baseLength = 56;
  private readonly threshold = 34;
  private readonly nodeCount = 8;
  private readonly segmentLength: number;
  private readonly nodes: RopeNode[] = [];

  private pullY = 0;
  private pullX = 0;
  private dragging = false;
  private startX = 0;
  private startY = 0;
  private triggeredInDrag = false;
  private pointerDownMoved = false;
  private tensionStage = 0;
  private rafId = 0;
  private lastTs = 0;
  private ambientWind = 0;

  constructor(options: PullCordOptions) {
    this.button = options.button;
    this.cordPath = options.cordPath;
    this.handleGroup = options.handleGroup;
    this.getReducedMotion = options.getReducedMotion;
    this.onActivate = options.onActivate;
    this.onTensionTick = options.onTensionTick;

    this.segmentLength = this.baseLength / (this.nodeCount - 1);
    for (let i = 0; i < this.nodeCount; i += 1) {
      const y = this.anchorY + i * this.segmentLength;
      this.nodes.push({ x: this.anchorX, y, oldX: this.anchorX, oldY: y });
    }

    this.bindEvents();
    this.renderRope();
  }

  private bindEvents(): void {
    this.button.addEventListener('pointerdown', this.handlePointerDown);
    this.button.addEventListener('pointermove', this.handlePointerMove);
    this.button.addEventListener('pointerup', this.handlePointerUp);
    this.button.addEventListener('pointercancel', this.handlePointerCancel);
    this.button.addEventListener('pointerenter', this.handlePointerEnter);
    this.button.addEventListener('click', this.handleClick);
  }

  private handlePointerEnter = (e: PointerEvent): void => {
    if (this.getReducedMotion() || this.dragging) return;
    const rect = this.button.getBoundingClientRect();
    const dir = e.clientX < rect.left + rect.width * 0.5 ? 1 : -1;
    for (let i = 2; i < this.nodes.length; i += 1) {
      this.nodes[i].oldX -= dir * 2.1 * (i / this.nodes.length);
    }
    this.startLoop();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.dragging = true;
    this.triggeredInDrag = false;
    this.pointerDownMoved = false;
    this.tensionStage = 0;
    this.startX = e.clientX;
    this.startY = e.clientY;
    try {
      this.button.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    this.startLoop();
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = e.clientX - this.startX;
    const dy = e.clientY - this.startY;
    if (Math.hypot(dx, dy) > 4) {
      this.pointerDownMoved = true;
    }

    const { clampedPull, triggered } = computeCordPullState(dy, this.threshold, 62);
    this.pullY = clampedPull;
    this.pullX = Math.max(-22, Math.min(22, dx * 0.55));

    if (clampedPull >= 16 && this.tensionStage < 1) {
      this.tensionStage = 1;
      this.onTensionTick?.(0.35);
    } else if (clampedPull >= 27 && this.tensionStage < 2) {
      this.tensionStage = 2;
      this.onTensionTick?.(0.85);
    }

    if (triggered && !this.triggeredInDrag) {
      this.triggeredInDrag = true;
      this.triggerToggle(true);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.dragging) return;
    this.dragging = false;
    try {
      this.button.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (!this.triggeredInDrag && !this.pointerDownMoved) {
      // Let handleClick handle tap activation
    }
    this.pullX = 0;
    this.pullY = 0;
    this.startLoop();
  };

  private handlePointerCancel = (): void => {
    this.dragging = false;
    this.pullX = 0;
    this.pullY = 0;
    this.startLoop();
  };

  private handleClick = (): void => {
    if (this.triggeredInDrag) {
      this.triggeredInDrag = false;
      return;
    }
    this.triggerToggle(false);
  };

  private triggerToggle(fromDrag: boolean): void {
    this.onActivate();
    if (this.getReducedMotion()) {
      this.resetNodesStatic();
      this.renderRope();
      return;
    }

    if (!fromDrag) {
      // Crisp downward snap impulse + gentle lateral whip wave
      const last = this.nodes[this.nodes.length - 1];
      last.y += 28;
      last.oldY -= 14;
      for (let i = 2; i < this.nodes.length - 1; i += 1) {
        this.nodes[i].oldX -= Math.sin(i * 0.9) * 3.5;
      }
    } else {
      // Release recoil bounce
      const last = this.nodes[this.nodes.length - 1];
      last.oldY += 22;
      last.oldX -= this.pullX * 0.35;
    }
    this.startLoop();
  }

  private resetNodesStatic(): void {
    for (let i = 0; i < this.nodeCount; i += 1) {
      const y = this.anchorY + i * this.segmentLength;
      this.nodes[i].x = this.anchorX;
      this.nodes[i].y = y;
      this.nodes[i].oldX = this.anchorX;
      this.nodes[i].oldY = y;
    }
  }

  private startLoop(): void {
    if (this.getReducedMotion()) {
      this.resetNodesStatic();
      this.renderRope();
      return;
    }
    if (this.rafId) return;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.stepLoop);
  }

  private stepLoop = (ts: number): void => {
    const dt = Math.min(0.032, Math.max(0.004, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    this.ambientWind = Math.sin(ts * 0.0022) * 18;
    const endPinned = this.dragging
      ? {
          x: this.anchorX + this.pullX,
          y: this.anchorY + this.baseLength + this.pullY,
        }
      : null;

    // Slight stretch when pulled under tension
    const activeSegLen = this.dragging
      ? (this.baseLength + this.pullY * 0.95) / (this.nodeCount - 1)
      : this.segmentLength;

    stepVerletRope(this.nodes, this.anchorX, this.anchorY, activeSegLen, dt, {
      endPinned,
      gravity: 1650,
      damping: 0.955,
      windX: this.dragging ? 0 : this.ambientWind,
      iterations: 6,
    });

    this.renderRope();

    if (this.dragging) {
      this.rafId = requestAnimationFrame(this.stepLoop);
      return;
    }

    let maxVel = 0;
    for (let i = 1; i < this.nodes.length; i += 1) {
      const n = this.nodes[i];
      maxVel = Math.max(maxVel, Math.hypot(n.x - n.oldX, n.y - n.oldY));
    }
    const last = this.nodes[this.nodes.length - 1];
    const settled =
      maxVel < 0.08 &&
      Math.abs(last.x - this.anchorX) < 0.35 &&
      Math.abs(last.y - (this.anchorY + this.baseLength)) < 0.45;

    if (settled) {
      this.resetNodesStatic();
      this.renderRope();
      this.rafId = 0;
    } else {
      this.rafId = requestAnimationFrame(this.stepLoop);
    }
  };

  private renderRope(): void {
    // Smooth quadratic spline across the Verlet chain nodes
    let d = `M ${this.nodes[0].x.toFixed(1)} ${this.nodes[0].y.toFixed(1)}`;
    for (let i = 1; i < this.nodes.length - 1; i += 1) {
      const curr = this.nodes[i];
      const next = this.nodes[i + 1];
      const midX = (curr.x + next.x) * 0.5;
      const midY = (curr.y + next.y) * 0.5;
      d += ` Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
    }
    const prev = this.nodes[this.nodes.length - 2];
    const last = this.nodes[this.nodes.length - 1];
    d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    this.cordPath.setAttribute('d', d);

    const dx = last.x - this.anchorX;
    const dy = last.y - (this.anchorY + this.baseLength);
    const angleDeg = Math.max(-24, Math.min(24, ((last.x - prev.x) * -2.2)));
    this.handleGroup.setAttribute(
      'transform',
      `translate(${dx.toFixed(1)}, ${dy.toFixed(1)}) rotate(${angleDeg.toFixed(1)} 32 68)`
    );
  }

  public destroy(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.button.removeEventListener('pointerdown', this.handlePointerDown);
    this.button.removeEventListener('pointermove', this.handlePointerMove);
    this.button.removeEventListener('pointerup', this.handlePointerUp);
    this.button.removeEventListener('pointercancel', this.handlePointerCancel);
    this.button.removeEventListener('pointerenter', this.handlePointerEnter);
    this.button.removeEventListener('click', this.handleClick);
  }
}
