package io.github.joaogclima30.slinsight.ocorrencia.dto;

import java.math.BigDecimal;
import io.github.joaogclima30.slinsight.ocorrencia.model.StatusOcorrencia;

public record PontoOcorrenciaResponse(Long ocorrenciaId, BigDecimal latitude,
        BigDecimal longitude, String cidade, Long categoriaId, String categoriaNome,
        StatusOcorrencia status, java.time.Instant criadoEm) {
}
