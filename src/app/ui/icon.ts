import { Component, input } from '@angular/core';

export type IconName =
  | 'lock' | 'unlock' | 'image' | 'video' | 'quote' | 'copy' | 'check'
  | 'arrow-left' | 'arrow-right' | 'share' | 'sparkles' | 'gift' | 'tree'
  | 'close' | 'trash' | 'plus' | 'external' | 'eye' | 'sliders' | 'heart'
  | 'calendar' | 'star' | 'mail' | 'logout' | 'user' | 'link' | 'pencil'
  | 'clock' | 'alert' | 'play' | 'upload' | 'chevron-down' | 'globe' | 'bell';

@Component({
  selector: 'app-icon',
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <use [attr.href]="'#i-' + name()" />
    </svg>
  `,
  styles: [':host{display:inline-flex;line-height:0;flex:none}'],
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input(20);
}
