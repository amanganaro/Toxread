package insilico.readacross.entity;

import com.fasterxml.jackson.annotation.JsonAutoDetect;
import lombok.AllArgsConstructor;
import lombok.Data;

/**
 * Colour key entry for categorical endpoints: molecules with this colour belong to the class(es) in {@code label}.
 * Colour is sRGB components in 0..1, like {@link MoleculeDTO#color}.
 */
@Data
@AllArgsConstructor
@JsonAutoDetect(fieldVisibility = JsonAutoDetect.Visibility.ANY, getterVisibility = JsonAutoDetect.Visibility.NONE, setterVisibility = JsonAutoDetect.Visibility.NONE)
public class ColorCategoryDTO {
    private float[] color;
    private String label;
}
