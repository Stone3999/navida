import { Component } from '@angular/core';

@Component({
  selector: 'app-lights',
  template: `
    <div class="garland" aria-hidden="true">
      <span class="wire"></span>
      @for (b of bulbs; track $index) {
        <span class="bulb" [class]="'bulb bulb--' + b.tone" [style.animation-delay]="b.delay + 's'"></span>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
      }
      .garland {
        position: relative;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        padding: 0 2.5%;
        height: 34px;
      }
      .wire {
        position: absolute;
        top: 7px;
        left: 0;
        right: 0;
        height: 1.5px;
        background: linear-gradient(
          90deg,
          transparent,
          rgba(224, 178, 92, 0.55) 6%,
          rgba(224, 178, 92, 0.35) 50%,
          rgba(224, 178, 92, 0.55) 94%,
          transparent
        );
      }
      .bulb {
        position: relative;
        width: 9px;
        height: 13px;
        margin-top: 9px;
        border-radius: 46% 46% 50% 50%;
        transform-origin: top center;
        animation: sway 4.6s ease-in-out infinite alternate;
      }
      .bulb::before {
        content: '';
        position: absolute;
        top: -3px;
        left: 50%;
        width: 5px;
        height: 4px;
        transform: translateX(-50%);
        border-radius: 1px;
        background: #26302a;
      }
      .bulb--gold {
        background: #f3cd7c;
        box-shadow:
          0 0 8px 2px rgba(243, 205, 124, 0.55),
          0 0 24px 6px rgba(224, 178, 92, 0.22);
      }
      .bulb--red {
        background: #e2705f;
        box-shadow:
          0 0 8px 2px rgba(226, 112, 95, 0.5),
          0 0 24px 6px rgba(184, 58, 48, 0.22);
      }
      .bulb--cream {
        background: #fff4dc;
        box-shadow:
          0 0 8px 2px rgba(255, 244, 220, 0.5),
          0 0 24px 6px rgba(255, 244, 220, 0.18);
      }
      .bulb--green {
        background: #9fce9c;
        box-shadow:
          0 0 8px 2px rgba(159, 206, 156, 0.45),
          0 0 24px 6px rgba(159, 206, 156, 0.16);
      }
      @keyframes sway {
        from {
          transform: rotate(-3deg);
        }
        to {
          transform: rotate(3deg);
        }
      }
      @media (max-width: 540px) {
        .bulb:nth-child(odd) {
          display: none;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .bulb {
          animation: none;
        }
      }
    `,
  ],
})
export class Lights {
  readonly bulbs = [
    { tone: 'gold', delay: 0 },
    { tone: 'red', delay: 0.6 },
    { tone: 'cream', delay: 1.2 },
    { tone: 'green', delay: 0.3 },
    { tone: 'gold', delay: 1.5 },
    { tone: 'red', delay: 0.9 },
    { tone: 'cream', delay: 0.15 },
    { tone: 'green', delay: 1.8 },
    { tone: 'gold', delay: 0.75 },
    { tone: 'red', delay: 1.35 },
    { tone: 'cream', delay: 0.45 },
    { tone: 'green', delay: 1.05 },
    { tone: 'gold', delay: 1.65 },
    { tone: 'red', delay: 0.2 },
    { tone: 'cream', delay: 1.95 },
    { tone: 'green', delay: 0.6 },
    { tone: 'gold', delay: 1.2 },
    { tone: 'red', delay: 0.4 },
    { tone: 'cream', delay: 1.5 },
    { tone: 'green', delay: 0.9 },
  ];
}
