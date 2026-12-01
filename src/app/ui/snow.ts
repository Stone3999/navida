import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  viewChild,
} from '@angular/core';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  drift: number;
  phase: number;
  alpha: number;
}

@Component({
  selector: 'app-snow',
  template: `<canvas #canvas aria-hidden="true"></canvas>`,
  styles: [
    `
      :host {
        position: fixed;
        inset: 0;
        z-index: 0;
        pointer-events: none;
        overflow: hidden;
      }
      canvas {
        display: block;
        width: 100%;
        height: 100%;
      }
    `,
  ],
})
export class Snow implements AfterViewInit, OnDestroy {
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private raf = 0;
  private flakes: Flake[] = [];
  private width = 0;
  private height = 0;
  private dpr = 1;
  private ctx: CanvasRenderingContext2D | null = null;
  private reduced = false;
  private onResize = () => this.resize();

  ngAfterViewInit(): void {
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (this.reduced) return;

    const canvas = this.canvasRef().nativeElement;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', this.onResize, { passive: true });
    this.loop();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
  }

  private resize(): void {
    const canvas = this.canvasRef().nativeElement;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    canvas.width = Math.floor(this.width * this.dpr);
    canvas.height = Math.floor(this.height * this.dpr);
    this.ctx?.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const count = Math.round(Math.min(90, Math.max(34, this.width / 16)));
    this.flakes = Array.from({ length: count }, () => this.makeFlake(true));
  }

  private makeFlake(initial = false): Flake {
    const r = Math.random() * 2.1 + 0.6;
    return {
      x: Math.random() * this.width,
      y: initial ? Math.random() * this.height : -10,
      r,
      vy: r * 0.32 + Math.random() * 0.35,
      drift: Math.random() * 0.5 + 0.15,
      phase: Math.random() * Math.PI * 2,
      alpha: Math.random() * 0.5 + 0.28,
    };
  }

  private loop = (): void => {
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.clearRect(0, 0, this.width, this.height);
    for (const f of this.flakes) {
      f.phase += 0.008;
      f.y += f.vy;
      f.x += Math.sin(f.phase) * f.drift;

      if (f.y > this.height + 8) {
        Object.assign(f, this.makeFlake(false));
        f.x = Math.random() * this.width;
      }
      if (f.x < -8) f.x = this.width + 8;
      if (f.x > this.width + 8) f.x = -8;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 249, 236, ${f.alpha})`;
      ctx.fill();
    }

    this.raf = requestAnimationFrame(this.loop);
  };
}
