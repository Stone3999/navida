import { Injectable, signal } from '@angular/core';

export type ToastKind = 'info' | 'success' | 'error';

interface ToastItem {
  id: number;
  text: string;
  kind: ToastKind;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly _items = signal<ToastItem[]>([]);
  private seq = 0;

  readonly items = this._items.asReadonly();

  show(text: string, kind: ToastKind = 'info'): void {
    const id = ++this.seq;
    this._items.update((list) => [...list.slice(-3), { id, text, kind }]);
    setTimeout(() => this.dismiss(id), 4600);
  }

  dismiss(id: number): void {
    this._items.update((list) => list.filter((t) => t.id !== id));
  }
}
