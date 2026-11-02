package io.github.joaogclima30.slinsight.ocorrencia.mapa;

import io.github.joaogclima30.slinsight.ocorrencia.model.StatusOcorrencia;
import io.github.joaogclima30.slinsight.ocorrencia.repository.projection.OcorrenciaMapaProjection;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("describe agrupamento regional das ocorrências")
class AgrupadorOcorrenciasMapaTests {

    private final AgrupadorOcorrenciasMapa agrupador =
            new AgrupadorOcorrenciasMapa();

    @Test
    @DisplayName("quando não há ocorrências, então retorna lista vazia")
    void deveRetornarListaVazia() {
        assertThat(agrupador.agrupar(List.of())).isEmpty();
    }

    @Test
    @DisplayName("quando pontos pertencem ao mesmo grupo, então soma e retorna o centro fixo")
    void deveSomarOcorrenciasDaMesmaCelula() {
        var celula = GradeGeografica.localizar(
                -23.550520, -46.633308
        );

        var primeiro = ponto(
                celula.latitudeCentro() - 0.0001,
                celula.longitudeCentro() - 0.0001,
                1L,
                StatusOcorrencia.ABERTA
        );

        var segundo = ponto(
                celula.latitudeCentro() + 0.0001,
                celula.longitudeCentro() + 0.0001,
                1L,
                StatusOcorrencia.ABERTA
        );

        var resultado = agrupador.agrupar(
                List.of(primeiro, segundo)
        );

        assertThat(resultado).hasSize(1);

        var grupo = resultado.getFirst();

        assertThat(grupo.quantidade()).isEqualTo(2);
        assertThat(grupo.categoriaId()).isEqualTo(1L);
        assertThat(grupo.categoriaNome()).isEqualTo("Categoria 1");
        assertThat(grupo.status()).isEqualTo(StatusOcorrencia.ABERTA);
        assertThat(grupo.regiaoId()).isEqualTo(celula.regiaoId());

        assertThat(grupo.latitudeCentro())
                .isEqualTo(celula.latitudeCentro());

        assertThat(grupo.longitudeCentro())
                .isEqualTo(celula.longitudeCentro());
    }

    @Test
    @DisplayName("quando categoria ou status diferem, então mantém grupos separados")
    void deveSepararCategoriaEStatus() {
        var resultado = agrupador.agrupar(List.of(
                ponto(-23.550520, -46.633308,
                        1L, StatusOcorrencia.ABERTA),
                ponto(-23.550520, -46.633308,
                        1L, StatusOcorrencia.EM_ANALISE),
                ponto(-23.550520, -46.633308,
                        2L, StatusOcorrencia.ABERTA)
        ));

        assertThat(resultado).hasSize(3);

        assertThat(resultado).anySatisfy(grupo -> {
            assertThat(grupo.categoriaId()).isEqualTo(1L);
            assertThat(grupo.status())
                    .isEqualTo(StatusOcorrencia.ABERTA);
        });

        assertThat(resultado).anySatisfy(grupo -> {
            assertThat(grupo.categoriaId()).isEqualTo(1L);
            assertThat(grupo.status())
                    .isEqualTo(StatusOcorrencia.EM_ANALISE);
        });

        assertThat(resultado).anySatisfy(grupo -> {
            assertThat(grupo.categoriaId()).isEqualTo(2L);
            assertThat(grupo.status())
                    .isEqualTo(StatusOcorrencia.ABERTA);
        });

        assertThat(resultado)
                .allSatisfy(grupo ->
                        assertThat(grupo.quantidade()).isEqualTo(1));
    }

    @Test
    @DisplayName("quando as regiões diferem, então não mistura ocorrências")
    void deveSepararRegioes() {
        var resultado = agrupador.agrupar(List.of(
                ponto(-23.550520, -46.633308,
                        1L, StatusOcorrencia.ABERTA),
                ponto(-22.906847, -43.172897,
                        1L, StatusOcorrencia.ABERTA)
        ));

        assertThat(resultado).hasSize(2);

        assertThat(resultado)
                .extracting(grupo -> grupo.regiaoId())
                .doesNotHaveDuplicates();

        assertThat(resultado)
                .allSatisfy(grupo ->
                        assertThat(grupo.quantidade()).isEqualTo(1));
    }

    @Test
    @DisplayName("quando muda a ordem de entrada, então mantém grupos, contagens e ordem de saída")
    void deveManterResultadoIndependenteDaOrdem() {
        var primeiro = ponto(
                -23.550520, -46.633308,
                2L, StatusOcorrencia.ABERTA
        );

        var segundo = ponto(
                -23.550520, -46.633308,
                1L, StatusOcorrencia.EM_ANALISE
        );

        var terceiro = ponto(
                -22.906847, -43.172897,
                1L, StatusOcorrencia.ABERTA
        );

        var resultado = agrupador.agrupar(
                List.of(primeiro, segundo, terceiro, primeiro)
        );

        var invertido = agrupador.agrupar(
                List.of(primeiro, terceiro, segundo, primeiro)
        );

        assertThat(resultado).isEqualTo(invertido);

        long total = resultado.stream()
                .mapToLong(grupo -> grupo.quantidade())
                .sum();

        assertThat(total).isEqualTo(4);
    }

    private OcorrenciaMapaProjection ponto(
            double latitude,
            double longitude,
            Long categoriaId,
            StatusOcorrencia status
    ) {
        return new PontoTeste(
                BigDecimal.valueOf(latitude),
                BigDecimal.valueOf(longitude),
                categoriaId,
                "Categoria " + categoriaId,
                status
        );
    }

    private record PontoTeste(
            BigDecimal latitude,
            BigDecimal longitude,
            Long categoriaId,
            String categoriaNome,
            StatusOcorrencia status
    ) implements OcorrenciaMapaProjection {

        @Override
        public BigDecimal getLatitude() {
            return latitude;
        }

        @Override
        public BigDecimal getLongitude() {
            return longitude;
        }

        @Override
        public Long getCategoriaId() {
            return categoriaId;
        }

        @Override
        public String getCategoriaNome() {
            return categoriaNome;
        }

        @Override
        public StatusOcorrencia getStatus() {
            return status;
        }
    }
}