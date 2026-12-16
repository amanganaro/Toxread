package insilico.readacross.entity;

import com.fasterxml.jackson.annotation.JsonAutoDetect;
import lombok.AllArgsConstructor;
import lombok.Data;

/**
 * Colour scale used to colour molecules by their experimental value (min -> mid -> max),
 * with the labels shown next to each stop in the legend bar.
 * Colours are sRGB components in 0..1, like {@link MoleculeDTO#color}.
 */
@Data
@AllArgsConstructor
@JsonAutoDetect(fieldVisibility = JsonAutoDetect.Visibility.ANY, getterVisibility = JsonAutoDetect.Visibility.NONE, setterVisibility = JsonAutoDetect.Visibility.NONE)
public class GradientDTO {
    private float[] minColor;
    private float[] midColor;
    private float[] maxColor;
    private String minTitle;
    private String midTitle;
    private String maxTitle;
}
