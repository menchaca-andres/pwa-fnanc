import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { RespuestaSalud } from '@fnanc/contratos';

@Component({
  selector: 'fnanc-raiz',
  template: `
    <main class="contenedor">
      <section class="tarjeta" aria-live="polite">
        <h1>{{ titulo() }}</h1>
        <p>{{ estadoConexion() }}</p>
      </section>
    </main>
  `,
  styles: `
    .contenedor {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: max(1rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right))
        max(1rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left));
    }

    .tarjeta {
      width: min(100%, 24rem);
      padding: 1.5rem;
      border-radius: 1rem;
      background-color: var(--color-superficie);
      border: 1px solid var(--color-borde);
      text-align: center;
    }

    h1 {
      margin: 0 0 0.5rem;
      font-size: 1.5rem;
    }

    p {
      margin: 0;
      color: var(--color-texto-secundario);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly titulo = signal('FNANC');
  protected readonly estadoConexion = signal('Conectando…');
  protected readonly ultimaSalud = signal<RespuestaSalud | null>(null);
}
