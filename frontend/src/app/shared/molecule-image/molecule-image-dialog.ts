import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogContent } from '@angular/material/dialog';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

export interface MoleculeImageDialogData {
  /** Full `data:` URL of the image. */
  src: string;
  alt: string;
}

/**
 * Shows a molecule / rule depiction enlarged.
 * Same look as the graph node dialog (header gradient, white structure card); the rounded,
 * elevated surface comes from the global `.node-dialog` panel class.
 */
@Component({
  selector: 'app-molecule-image-dialog',
  imports: [MatDialogContent, MatDialogClose, MatIconButton, MatIcon],
  template: `
    <header class="header">
      <mat-icon class="lead" fontSet="material-symbols-outlined" aria-hidden="true">zoom_in</mat-icon>
      <div class="heading">
        <span class="kind">Structure</span>
        <h2 class="title" [title]="data.alt">{{ data.alt }}</h2>
      </div>
      <button mat-icon-button class="close" type="button" mat-dialog-close aria-label="Close">
        <mat-icon fontSet="material-symbols-outlined">close</mat-icon>
      </button>
    </header>

    <mat-dialog-content class="content">
      <div class="structure">
        <img [src]="data.src" [alt]="data.alt" />
      </div>
    </mat-dialog-content>
  `,
  styles: `
    :host { display: block; }

    .header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 8px 12px 18px;
      background-image: linear-gradient(135deg, rgb(150 218 248 / 0.65), #e6f8fd);
      border-bottom: 1px solid color-mix(in srgb, var(--mat-sys-primary) 20%, transparent);
    }

    .lead {
      flex: none;
      color: var(--mat-sys-primary);
      font-size: 22px;
      width: 22px;
      height: 22px;
    }

    .heading { flex: 1; min-width: 0; display: flex; flex-direction: column; }

    .kind {
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--mat-sys-primary);
    }

    .title {
      margin: 0;
      font: var(--mat-sys-title-medium);
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .content.mat-mdc-dialog-content {
      padding: 16px 18px 18px;
      max-height: none;
    }

    .structure {
      display: flex;
      justify-content: center;
      padding: 12px;
      background: #fff;
      border-radius: 12px;
      border: 1px solid color-mix(in srgb, var(--mat-sys-on-surface) 10%, transparent);
    }

    img {
      display: block;
      width: min(70vw, 640px);
      max-height: 70vh;
      object-fit: contain;
    }
  `,
})
export class MoleculeImageDialog {
  protected readonly data = inject<MoleculeImageDialogData>(MAT_DIALOG_DATA);
}
