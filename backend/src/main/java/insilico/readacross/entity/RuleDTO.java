package insilico.readacross.entity;

import com.fasterxml.jackson.annotation.JsonAutoDetect;
import insilico.core.alerts.Alert;
import lombok.AllArgsConstructor;
import lombok.Data;

import java.util.List;

@Data
@AllArgsConstructor
@JsonAutoDetect(fieldVisibility = JsonAutoDetect.Visibility.ANY, getterVisibility = JsonAutoDetect.Visibility.NONE, setterVisibility = JsonAutoDetect.Visibility.NONE)
public class RuleDTO {
    private String name;
    private String description;
    private String smarts;
    private String image;
    private String experimentalAccuracy;
    private String experimentalAccuracyBiocide;
    private String fisher;
    private short shape;
    private double sizeFactor;
    private List<SimilarMoleculeDTO> similarMolecules;
    private InterpolationDTO interpolationDTO;
    /** Rule colour (sRGB components 0..1) computed by the endpoint, e.g. from the mean experimental value. */
    private float[] color;
}
