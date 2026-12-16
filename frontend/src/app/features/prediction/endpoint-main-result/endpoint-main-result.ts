import {ChangeDetectorRef, Component, inject} from "@angular/core";
import { PredictionStore } from "../../../core/state/prediction.store";
import {DecimalPipe} from "@angular/common";
import {MoleculeImage} from "../../../shared/molecule-image/molecule-image";
import {MatSnackBar} from "@angular/material/snack-bar";
import {MatButton} from "@angular/material/button";
import {MatProgressSpinner} from "@angular/material/progress-spinner";

@Component({
  imports: [
    DecimalPipe,
    MoleculeImage,
    MatButton,
    MatProgressSpinner
  ],
  selector: "app-endpoint-main-result",
  styleUrl: "./endpoint-main-result.scss",
  templateUrl: "./endpoint-main-result.html",
})
export class EndpointMainResult {

  private predictionStore: PredictionStore = inject(PredictionStore);
  private snackBar: MatSnackBar = inject(MatSnackBar);
  private cdr:ChangeDetectorRef = inject(ChangeDetectorRef);
  protected readonly result = this.predictionStore.result;
  spinnerPdfVisible = false;

  exportToPdf(){
    this.spinnerPdfVisible=true;
    this.predictionStore.getPdf().subscribe({
      next: (response) => {
        this.downloadFile(response.data);
        this.spinnerPdfVisible=false;
        this.cdr.detectChanges();
      },
      error: (error)=>{
        this.snackBar.open('Error in downloading PDF', 'Close', { duration: 2000 })
        this.spinnerPdfVisible=false;
        this.cdr.detectChanges();
      }
    });
  }

  downloadFile(base64: any){
    const byteArray = new Uint8Array(atob(base64).split('').map(char => char.charCodeAt(0)));
    let blob: Blob = new Blob([byteArray], {type: 'application/pdf'});

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    let date = new Date();
    let year = date.getFullYear();
    let month = (date.getMonth() + 1).toString().padStart(2, '0');
    let day = date.getDate().toString().padStart(2, '0');
    let formattedDate = `${year}-${month}-${day}`;

    a.download = 'report_' + formattedDate + '.pdf';

    a.click();
    window.URL.revokeObjectURL(url);
  }
}
