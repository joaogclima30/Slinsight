package io.github.joaogclima30.slinsight.localizacao.dto;

import java.math.BigDecimal;

public record EnderecoEncontradoResponse(
        String identificador,
        String endereco,
        String municipio,
        BigDecimal latitude,
        BigDecimal longitude,
        boolean numeroLocalizado
) {
    public EnderecoEncontradoResponse(
            String identificador,
            String endereco,
            String municipio,
            BigDecimal latitude,
            BigDecimal longitude
    ) {
        this(identificador, endereco, municipio, latitude, longitude, false);
    }
}