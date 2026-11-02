package io.github.joaogclima30.slinsight.ocorrencia.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record AreaMapaRequest(

        @NotNull(message = "A latitude mínima é obrigatória")
        @DecimalMin(value = "-90", message = "Latitude mínima inválida")
        @DecimalMax(value = "90", message = "Latitude mínima inválida")
        BigDecimal latitudeMin,

        @NotNull(message = "A latitude máxima é obrigatória")
        @DecimalMin(value = "-90", message = "Latitude máxima inválida")
        @DecimalMax(value = "90", message = "Latitude máxima inválida")
        BigDecimal latitudeMax,

        @NotNull(message = "A longitude mínima é obrigatória")
        @DecimalMin(value = "-180", message = "Longitude mínima inválida")
        @DecimalMax(value = "180", message = "Longitude mínima inválida")
        BigDecimal longitudeMin,

        @NotNull(message = "A longitude máxima é obrigatória")
        @DecimalMin(value = "-180", message = "Longitude máxima inválida")
        @DecimalMax(value = "180", message = "Longitude máxima inválida")
        BigDecimal longitudeMax) {

    @AssertTrue(message = "A latitude mínima deve ser menor que a máxima")
    public boolean isLatitudeOrdenada() {
        if (latitudeMin == null || latitudeMax == null) {
            return true;
        }

        return latitudeMin.compareTo(latitudeMax) < 0;
    }

    @AssertTrue(message = "A longitude mínima deve ser menor que a máxima")
    public boolean isLongitudeOrdenada() {
        if (longitudeMin == null || longitudeMax == null) {
            return true;
        }

        return longitudeMin.compareTo(longitudeMax) < 0;
    }
}