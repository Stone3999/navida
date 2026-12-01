import { Component, input } from '@angular/core';

@Component({
  selector: 'app-wreath',
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 200 200"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="100" cy="100" r="76" fill="none" stroke="currentColor" stroke-opacity=".16" />
      @for (a of leaves; track a) {
        <ellipse
          cx="100"
          cy="27"
          rx="7"
          ry="21"
          [attr.fill]="a % 3 === 0 ? '#4c9268' : a % 3 === 1 ? '#33704e' : '#63a87c'"
          [attr.transform]="'rotate(' + a + ' 100 100)'"
        />
        <ellipse
          cx="100"
          cy="43"
          rx="4.4"
          ry="12"
          fill="#24543a"
          [attr.transform]="'rotate(' + (a + 11) + ' 100 100)'"
        />
      }
      @for (b of berries; track b) {
        <circle
          cx="100"
          cy="17"
          r="3.4"
          fill="#c0453a"
          [attr.transform]="'rotate(' + b + ' 100 100)'"
        />
        <circle
          cx="100"
          cy="17"
          r="1.1"
          fill="#f0a99f"
          [attr.transform]="'rotate(' + b + ' 100 100)'"
        />
      }
    </svg>
  `,
  styles: [':host{display:inline-flex;filter:drop-shadow(0 8px 22px rgba(0,0,0,.22))}'],
})
export class Wreath {
  readonly size = input(120);
  readonly leaves = Array.from({ length: 22 }, (_, i) => Math.round(i * (360 / 22)));
  readonly berries = [18, 78, 138, 198, 258, 318];
}
