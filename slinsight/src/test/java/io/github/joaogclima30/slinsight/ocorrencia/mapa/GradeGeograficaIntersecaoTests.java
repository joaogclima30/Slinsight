package io.github.joaogclima30.slinsight.ocorrencia.mapa;

import io.github.joaogclima30.slinsight.ocorrencia.dto.AreaMapaRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("describe interseção das células com a área do mapa")
class GradeGeograficaIntersecaoTests {

    private final GradeGeografica.Celula celula =
            GradeGeografica.localizar(-23.550520, -46.633308);

    @Test
    @DisplayName("quando a área está dentro da célula, então inclui a célula")
    void deveIncluirQuandoAreaEstaDentroDaCelula() {
        var area = area(
                celula.latitudeCentro() - 0.0001,
                celula.latitudeCentro() + 0.0001,
                celula.longitudeCentro() - 0.0001,
                celula.longitudeCentro() + 0.0001
        );

        assertTrue(celula.intersecta(area));
    }

    @Test
    @DisplayName("quando a célula está dentro da área, então inclui a célula")
    void deveIncluirQuandoCelulaEstaDentroDaArea() {
        var area = area(
                celula.latitudeMinima() - 0.001,
                celula.latitudeMaxima() + 0.001,
                celula.longitudeMinima() - 0.001,
                celula.longitudeMaxima() + 0.001
        );

        assertTrue(celula.intersecta(area));
    }

    @Test
    @DisplayName("quando apenas parte da célula está visível, então inclui mesmo com o centro fora da tela")
    void deveIncluirSobreposicaoParcial() {
        var area = area(
                celula.latitudeCentro() - 0.0001,
                celula.latitudeCentro() + 0.0001,
                celula.longitudeMaxima() - 0.0001,
                celula.longitudeMaxima() + 0.0001
        );

        assertTrue(
                celula.longitudeCentro()
                        < area.longitudeMin().doubleValue()
        );

        assertTrue(celula.intersecta(area));
    }

    @ParameterizedTest(
            name = "quando a área está ao {0} com distância {1}, então não inclui a célula"
    )
    @CsvSource({
            "NORTE, 0",
            "NORTE, 0.0001",
            "SUL, 0",
            "SUL, 0.0001",
            "LESTE, 0",
            "LESTE, 0.0001",
            "OESTE, 0",
            "OESTE, 0.0001"
    })
    void deveExcluirContatoNaBordaOuAreaSeparada(
            String direcao,
            double distancia
    ) {
        double latitudeMin = celula.latitudeCentro() - 0.0001;
        double latitudeMax = celula.latitudeCentro() + 0.0001;
        double longitudeMin = celula.longitudeCentro() - 0.0001;
        double longitudeMax = celula.longitudeCentro() + 0.0001;

        switch (direcao) {
            case "NORTE" -> {
                latitudeMin = celula.latitudeMaxima() + distancia;
                latitudeMax = latitudeMin + 0.001;
            }
            case "SUL" -> {
                latitudeMax = celula.latitudeMinima() - distancia;
                latitudeMin = latitudeMax - 0.001;
            }
            case "LESTE" -> {
                longitudeMin = celula.longitudeMaxima() + distancia;
                longitudeMax = longitudeMin + 0.001;
            }
            case "OESTE" -> {
                longitudeMax = celula.longitudeMinima() - distancia;
                longitudeMin = longitudeMax - 0.001;
            }
            default -> throw new IllegalArgumentException(
                    "Direção inválida"
            );
        }

        var area = area(
                latitudeMin,
                latitudeMax,
                longitudeMin,
                longitudeMax
        );

        assertFalse(celula.intersecta(area));
    }

    @Test
    @DisplayName("quando a área toca somente o canto da célula, então não inclui")
    void deveExcluirContatoSomenteNoCanto() {
        var area = area(
                celula.latitudeMaxima(),
                celula.latitudeMaxima() + 0.001,
                celula.longitudeMaxima(),
                celula.longitudeMaxima() + 0.001
        );

        assertFalse(celula.intersecta(area));
    }

    private AreaMapaRequest area(
            double latitudeMin,
            double latitudeMax,
            double longitudeMin,
            double longitudeMax
    ) {
        return new AreaMapaRequest(
                BigDecimal.valueOf(latitudeMin),
                BigDecimal.valueOf(latitudeMax),
                BigDecimal.valueOf(longitudeMin),
                BigDecimal.valueOf(longitudeMax)
        );
    }
}