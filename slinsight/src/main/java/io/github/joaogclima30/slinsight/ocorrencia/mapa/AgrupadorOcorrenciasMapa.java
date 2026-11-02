package io.github.joaogclima30.slinsight.ocorrencia.mapa;

import io.github.joaogclima30.slinsight.ocorrencia.dto.RegiaoOcorrenciaResponse;
import io.github.joaogclima30.slinsight.ocorrencia.model.StatusOcorrencia;
import io.github.joaogclima30.slinsight.ocorrencia.repository.projection.OcorrenciaMapaProjection;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
public class AgrupadorOcorrenciasMapa {

    public List<RegiaoOcorrenciaResponse> agrupar(List<OcorrenciaMapaProjection> pontos) {
        Map<ChaveGrupo, RegiaoOcorrenciaResponse> grupos =
                new HashMap<>();

        for (var ponto : pontos) {
            var celula = GradeGeografica.localizar(ponto.getLatitude().doubleValue(), ponto.getLongitude().doubleValue());

            var chave = new ChaveGrupo(celula.regiaoId(), ponto.getCategoriaId(), ponto.getStatus());

            grupos.compute(chave, (chaveGrupo, anterior) -> {
                long quantidade = anterior == null ? 1 : anterior.quantidade() + 1;

                return new RegiaoOcorrenciaResponse(
                        celula.regiaoId(),
                        celula.latitudeCentro(),
                        celula.longitudeCentro(),
                        ponto.getCategoriaId(),
                        ponto.getCategoriaNome(),
                        ponto.getStatus(),
                        quantidade);
            });
        }

        return grupos.values().stream()
                .sorted(
                        Comparator.comparing(RegiaoOcorrenciaResponse::regiaoId)
                                .thenComparing(
                                        RegiaoOcorrenciaResponse::categoriaId
                                )
                                .thenComparing(
                                        regiao -> regiao.status().name()
                                )
                ).toList();
    }

    private record ChaveGrupo(String regiaoId, Long categoriaId, StatusOcorrencia status) {
    }
}