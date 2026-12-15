import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogContent, MatDialogTitle } from '@angular/material/dialog';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

export interface MoleculeImageDialogData {
  /** Full `data:` URL of the image. */
  src: string;
  alt: string;
}

/** Shows a molecule / rule depiction enlarged. */
@Component({
  selector: 'app-molecule-image-dialog',
  imports: [MatDialogTitle, MatDialogContent, MatDialogClose, MatIconButton, MatIcon],
  template: `
    <div class="header">
      <h2 mat-dialog-title>{{ data.alt }}</h2>
      <button mat-icon-button mat-dialog-close aria-label="Close">
        <mat-icon fontSet="material-symbols-outlined">close</mat-icon>
      </button>
    </div>
    <mat-dialog-content>
      <img [src]="data.src" [alt]="data.alt" />
    </mat-dialog-content>
  `,
  styles: `
    .header { display: flex; align-items: center; justify-content: space-between; padding-right: 8px; }
    .header h2 { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    mat-dialog-content { display: flex; justify-content: center; }
    img {
      display: block;
      width: min(70vw, 700px);
      max-height: 75vh;
      object-fit: contain;
      background: #fff;
      image-rendering: auto;
    }
  `,
})
export class MoleculeImageDialog {
  protected readonly data = inject<MoleculeImageDialogData>(MAT_DIALOG_DATA);
}
