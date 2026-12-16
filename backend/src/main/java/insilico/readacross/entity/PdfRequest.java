package insilico.readacross.entity;

import lombok.Data;

import java.util.List;

@Data
public class PdfRequest {

    private String endpoint;
    private String prediction;
    private MoleculeDTO molecule;
    private List<SimilarMoleculeDTO> similarMolecules;
    private List<RuleDTO> rules;

}
