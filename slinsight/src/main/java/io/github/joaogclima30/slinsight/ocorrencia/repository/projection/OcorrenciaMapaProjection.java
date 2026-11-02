package io.github.joaogclima30.slinsight.ocorrencia.repository.projection;

import io.github.joaogclima30.slinsight.ocorrencia.model.StatusOcorrencia;

import java.math.BigDecimal;

public interface OcorrenciaMapaProjection {

    BigDecimal getLatitude();

    BigDecimal getLongitude();

    Long getCategoriaId();

    String getCategoriaNome();

    StatusOcorrencia getStatus();
}