import { Component } from '@angular/core';
import { Icon } from './icon';
import { ToastKind, ToastService } from '../core/toast.service';

@Component({
  selector: 'app-toast',
  imports: [Icon],
  template: `
    <div class="toasts" aria-live="polite" aria-atomic="false">
      @for (t of toast.items(); track t.id) {
        <div
          class="toast"
          [class.toast--error]="t.kind === 'error'"
          [class.toast--success]="t.kind === 'success'"
          role="status"
        >
          <app-icon [name]="t.kind === 'error' ? 'alert' : t.kind === 'success' ? 'check' : 'bell'" [size]="17" />
          <span class="toast__text">{{ t.text }}</span>
          <button type="button" class="toast__x" (click)="toast.dismiss(t.id)" aria-label="Cerrar aviso">
            <app-icon name="close" [size]="14" />
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .toasts {
        position: fixed;
        z-index: 200;
        left: 50%;
        bottom: 22px;
        transform: translateX(-50%);
        display: flex;
        flex-direction: column;
        gap: 8px;
        width: min(440px, calc(100vw - 32px));
        pointer-events: none;
      }
      .toast {
        pointer-events: auto;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px 12px 12px 15px;
        border-radius: 14px;
        background: #14251b;
        color: #f7f0e1;
        border: 1px solid rgba(224, 178, 92, 0.35);
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
        font-size: 0.86rem;
        line-height: 1.35;
        animation: toastIn 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2);
      }
      .toast app-icon {
        color: #e0b25c;
      }
      .toast--success app-icon {
        color: #8fd3a8;
      }
      .toast--error {
        border-color: rgba(220, 110, 100, 0.55);
      }
      .toast--error app-icon {
        color: #f09a90;
      }
      .toast__text {
        flex: 1;
      }
      .toast__x {
        flex: none;
        display: grid;
        place-items: center;
        width: 26px;
        height: 26px;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
        opacity: 0.55;
      }
      .toast__x:hover {
        opacity: 1;
        background: rgba(255, 255, 255, 0.08);
      }
      @keyframes toastIn {
        from {
          opacity: 0;
          transform: translateY(12px) scale(0.97);
        }
      }
    `,
  ],
})
export class Toast {
  constructor(protected readonly toast: ToastService) {}
}
