package io.github.joaogclima30.slinsight.ocorrencia.mapa;

import io.github.joaogclima30.slinsight.ocorrencia.dto.AreaMapaRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("describe expansão da área do mapa")
class GradeGeograficaExpansaoTests {

    @Test
    @DisplayName("quando expande a consulta, então preserva toda a área original")
    void deveConterAreaOriginal() {
        var area = area(
                "-23.60", "-23.50",
                "-46.70", "-46.60"
        );

        var limites = GradeGeografica.expandirArea(area);

        assertThat(limites.latitudeMinima())
                .isLessThanOrEqualTo(area.latitudeMin());

        assertThat(limites.latitudeMaxima())
                .isGreaterThanOrEqualTo(area.latitudeMax());

        assertThat(limites.longitudeMinima())
                .isLessThanOrEqualTo(area.longitudeMin());

        assertThat(limites.longitudeMaxima())
                .isGreaterThanOrEqualTo(area.longitudeMax());
    }

    @Test
    @DisplayName("quando a tela mostra parte de uma célula, então inclui pontos da mesma célula fora da tela")
    void deveIncluirRestanteDaCelula() {
        var celula = GradeGeografica.localizar(
                -23.550520,
                -46.633308
        );

        // A tela mostra uma pequena parte a nordeste do centro.
        var area = new AreaMapaRequest(
                BigDecimal.valueOf(celula.latitudeCentro() + 0.0015),
                BigDecimal.valueOf(celula.latitudeCentro() + 0.0016),
                BigDecimal.valueOf(celula.longitudeCentro() + 0.0015),
                BigDecimal.valueOf(celula.longitudeCentro() + 0.0016)
        );

        // Este ponto fica na mesma célula, mas fora da tela.
        double latitudeFora = celula.latitudeCentro() - 0.0015;
        double longitudeFora = celula.longitudeCentro() - 0.0015;

        var outraParte = GradeGeografica.localizar(
                latitudeFora,
                longitudeFora
        );

        assertThat(outraParte.regiaoId())
                .isEqualTo(celula.regiaoId());

        assertThat(BigDecimal.valueOf(latitudeFora))
                .isLessThan(area.latitudeMin());

        assertThat(BigDecimal.valueOf(longitudeFora))
                .isLessThan(area.longitudeMin());

        var limites = GradeGeografica.expandirArea(area);

        assertThat(BigDecimal.valueOf(latitudeFora))
                .isBetween(
                        limites.latitudeMinima(),
                        limites.latitudeMaxima()
                );

        assertThat(BigDecimal.valueOf(longitudeFora))
                .isBetween(
                        limites.longitudeMinima(),
                        limites.longitudeMaxima()
                );
    }

    @ParameterizedTest(
            name = "quando expande próximo aos limites {0}, {1}, {2}, {3}, então permanece no intervalo geográfico"
    )
    @CsvSource({
            "-90, -89.999, -180, -179.999",
            "-90, -89.999, 179.999, 180",
            "89.999, 90, -180, -179.999",
            "89.999, 90, 179.999, 180"
    })
    void deveRespeitarLimitesGeograficos(
            String latitudeMin,
            String latitudeMax,
            String longitudeMin,
            String longitudeMax
    ) {
        var original = area(
                latitudeMin,
                latitudeMax,
                longitudeMin,
                longitudeMax
        );

        var limites = GradeGeografica.expandirArea(original);

        assertThat(limites.latitudeMinima())
                .isGreaterThanOrEqualTo(new BigDecimal("-90"))
                .isLessThanOrEqualTo(original.latitudeMin());

        assertThat(limites.latitudeMaxima())
                .isLessThanOrEqualTo(new BigDecimal("90"))
                .isGreaterThanOrEqualTo(original.latitudeMax());

        assertThat(limites.longitudeMinima())
                .isGreaterThanOrEqualTo(new BigDecimal("-180"))
                .isLessThanOrEqualTo(original.longitudeMin());

        assertThat(limites.longitudeMaxima())
                .isLessThanOrEqualTo(new BigDecimal("180"))
                .isGreaterThanOrEqualTo(original.longitudeMax());

        assertThat(limites.latitudeMinima())
                .isLessThan(limites.latitudeMaxima());

        assertThat(limites.longitudeMinima())
                .isLessThan(limites.longitudeMaxima());
    }

    private AreaMapaRequest area(
            String latitudeMin,
            String latitudeMax,
            String longitudeMin,
            String longitudeMax
    ) {
        return new AreaMapaRequest(
                new BigDecimal(latitudeMin),
                new BigDecimal(latitudeMax),
                new BigDecimal(longitudeMin),
                new BigDecimal(longitudeMax)
        );
    }
}