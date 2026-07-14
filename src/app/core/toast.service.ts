import { Injectable, signal } from '@angular/core';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private sequence = 0;
  readonly messages = signal<ToastMessage[]>([]);

  show(text: string, tone: ToastMessage['tone'] = 'info'): void {
    const message = { id: ++this.sequence, text, tone };
    this.messages.update(messages => [...messages, message]);
    window.setTimeout(() => this.dismiss(message.id), 3500);
  }

  dismiss(id: number): void {
    this.messages.update(messages => messages.filter(message => message.id !== id));
  }
}
