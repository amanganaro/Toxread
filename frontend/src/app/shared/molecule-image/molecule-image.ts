import { Component, computed, inject, input } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MoleculeImageDialog, MoleculeImageDialogData } from './molecule-image-dialog';

/**
 * Renders a base64 PNG depiction (as returned by the backend), or a placeholder if missing.
 * When `zoomable`, a small button in the bottom-left corner opens the image enlarged in a dialog.
 */
@Component({
  selector: 'app-molecule-image',
  imports: [MatIconButton, MatIcon],
  template: `
    @if (src(); as s) {
      <div class="frame">
        <img [src]="s" [alt]="alt()" />
        @if (zoomable()) {
          <button matIconButton class="zoom" type="button"
                  aria-label="Enlarge image" title="Enlarge image"
                  (click)="openZoom(s, $event)">
            <mat-icon fontSet="material-symbols-outlined">zoom_in</mat-icon>
          </button>
        }
      </div>
    } @else {
      <span class="placeholder">No image</span>
    }
  `,
  styles: `
    .frame { position: relative; display: inline-block; max-width: 100%; }
    img { max-width: 100%; height: auto; display: block; }
    .placeholder { color: #888; font-size: 0.85rem; }

    .zoom {
      position: absolute;
      left: 4px;
      bottom: 4px;
      --mat-icon-button-state-layer-size: 28px;
      --mat-icon-button-icon-size: 18px;
      width: 28px;
      height: 28px;
      padding: 5px;
      color: var(--mat-sys-primary);
      opacity: 0.8;
      transition: opacity 150ms ease;
    }
    .frame:hover .zoom, .zoom:focus-visible { opacity: 1; }
    .zoom mat-icon { font-size: 18px; width: 18px; height: 18px; }
  `,
})
export class MoleculeImage {
  readonly image = input<string | null | undefined>(null);
  readonly alt = input('Molecule structure');
  /** Show the enlarge button (disable it where the image can't be interacted with, e.g. hover tooltips). */
  readonly zoomable = input(true);

  private readonly dialog = inject(MatDialog);

  protected readonly src = computed(() => {
    const img = this.image();
    return img ? `data:image/png;base64,${img}` : null;
  });

  protected openZoom(src: string, event: Event): void {
    event.stopPropagation(); // don't trigger clicks on surrounding rows / summaries
    this.dialog.open<MoleculeImageDialog, MoleculeImageDialogData>(MoleculeImageDialog, {
      data: { src, alt: this.alt() },
      maxWidth: '90vw',
      autoFocus: false,
      panelClass: 'node-dialog', // shared rounded + elevated surface (see styles.scss)
    });
  }
}
