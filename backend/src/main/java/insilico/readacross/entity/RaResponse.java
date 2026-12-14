package insilico.readacross.entity;

import com.fasterxml.jackson.annotation.JsonAutoDetect;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Data;

import java.util.List;

@Data
@AllArgsConstructor
@JsonAutoDetect(fieldVisibility = JsonAutoDetect.Visibility.ANY, getterVisibility = JsonAutoDetect.Visibility.NONE, setterVisibility = JsonAutoDetect.Visibility.NONE)
public class RaResponse {
    private String endpoint;
    private String prediction;
    private MoleculeDTO molecule;
    private List<SimilarMoleculeDTO> similarMolecules;
    private List<RuleDTO> rules;
    private List<InterpolationDTO> interpolation;
    /** Colour scale for the experimental values; null when the endpoint has no gradient. */
    private GradientDTO gradient;
    /** Colour key for categorical endpoints (e.g. nP / P / vP); empty when the endpoint uses a gradient. */
    private List<ColorCategoryDTO> categories;
}
