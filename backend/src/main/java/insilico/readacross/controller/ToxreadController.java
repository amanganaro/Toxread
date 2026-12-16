package insilico.readacross.controller;

import insilico.readacross.entity.PdfRequest;
import insilico.readacross.entity.PdfResponse;
import insilico.readacross.entity.RaRequest;
import insilico.readacross.service.PDFService;
import insilico.readacross.service.ToxreadService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;

@Controller
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class ToxreadController extends AbstractRestController{

    private final ToxreadService toxreadService;
    private final PDFService pdfService;

    @GetMapping(path = "/endpoints", produces = "application/json")
    public ResponseEntity<?> retrieveEndpoints() {
        return executeCommandOrFail(() -> toxreadService.retrieveEndpoints());
    }

    @PostMapping(path = "/compute", produces = "application/json")
    public ResponseEntity<?> startRA(@RequestBody RaRequest raRequest) {
        return executeCommandOrFail(() ->
                toxreadService.startRA(raRequest.getSmiles(), raRequest.getEndpoint(),
                        raRequest.getNumSimilarMolecules()));
    }

    @PostMapping(path = "/pdf", produces = "application/json")
    public ResponseEntity<?> generatePdf(@RequestBody PdfRequest pdfRequest) {
        return executeCommandOrFail(() -> {
            String data = pdfService.writeReport(pdfRequest);
            return new PdfResponse(data);
        });
    }
}
