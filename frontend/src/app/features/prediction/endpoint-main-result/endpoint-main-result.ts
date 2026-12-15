import { Component, inject } from "@angular/core";
import { PredictionStore } from "../../../core/state/prediction.store";
import {DecimalPipe} from "@angular/common";
import {MoleculeImage} from "../../../shared/molecule-image/molecule-image";

@Component({
  imports: [
    DecimalPipe,
    MoleculeImage
  ],
  selector: "app-endpoint-main-result",
  styleUrl: "./endpoint-main-result.scss",
  templateUrl: "./endpoint-main-result.html",
})
export class EndpointMainResult {
    protected readonly result = inject(PredictionStore).result;
}
