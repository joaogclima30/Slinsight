package io.github.joaogclima30.slinsight.ocorrencia.dto;

import io.github.joaogclima30.slinsight.ocorrencia.model.StatusOcorrencia;

public record RegiaoOcorrenciaResponse(
        String regiaoId,
        double latitudeCentro,
        double longitudeCentro,
        Long categoriaId,
        String categoriaNome,
        StatusOcorrencia status,
        long quantidade) {
}