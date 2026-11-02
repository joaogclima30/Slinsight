package io.github.joaogclima30.slinsight.localizacao.geo;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("describe cobertura geográfica dos quatro municípios")
class AreaAtendimentoTests {

    private final AreaAtendimento area = new AreaAtendimento();

    @ParameterizedTest(
            name = "quando o ponto pertence a {0}, então aceita"
    )
    @CsvSource({
            "São Luís, -2.636265, -44.272003",
            "São José de Ribamar, -2.581532, -44.138621",
            "Paço do Lumiar, -2.504777, -44.118939",
            "Raposa, -2.444845, -44.090421"
    })
    void deveAceitarPontoInterno(
            String municipio,
            double latitude,
            double longitude
    ) {
        assertTrue(
                area.contem(latitude, longitude),
                "O ponto interno de " + municipio + " deve ser aceito"
        );
    }

    @ParameterizedTest(
            name = "quando consulta {0}, então rejeita por estar fora da área"
    )
    @CsvSource({
            "São Paulo, -23.550520, -46.633308",
            "Ponto fora da região próximo a Alcântara, -2.408, -44.416",
            "Origem das coordenadas, 0, 0",
            "Latitude e longitude invertidas, -44.272003, -2.636265"
    })
    void deveRejeitarPontoExterno(
            String descricao,
            double latitude,
            double longitude
    ) {
        assertFalse(
                area.contem(latitude, longitude),
                descricao + " não deve ser aceito"
        );
    }

    @Test
    @DisplayName("quando o ponto está exatamente no contorno, então aceita")
    void deveAceitarPontoNoContorno() {
        // Vértice do contorno de Paço do Lumiar no arquivo convertido.
        assertTrue(area.contem(-2.5514954, -44.1606761));
    }

    @ParameterizedTest(
            name = "quando latitude={0} e longitude={1}, então rejeita coordenadas inválidas"
    )
    @MethodSource("coordenadasInvalidas")
    void deveRejeitarCoordenadasInvalidas(
            double latitude,
            double longitude
    ) {
        assertFalse(area.contem(latitude, longitude));
    }

    private static Stream<Arguments> coordenadasInvalidas() {
        return Stream.of(
                Arguments.of(-90.000001, -44.272003),
                Arguments.of(90.000001, -44.272003),
                Arguments.of(-2.636265, -180.000001),
                Arguments.of(-2.636265, 180.000001),
                Arguments.of(Double.NaN, -44.272003),
                Arguments.of(-2.636265, Double.NaN),
                Arguments.of(Double.POSITIVE_INFINITY, -44.272003),
                Arguments.of(Double.NEGATIVE_INFINITY, -44.272003),
                Arguments.of(-2.636265, Double.POSITIVE_INFINITY),
                Arguments.of(-2.636265, Double.NEGATIVE_INFINITY)
        );
    }

    @Test
    @DisplayName("quando calcula os limites da malha 2024, então retorna o envelope dos quatro municípios")
    void deveRetornarLimitesDaMalha2024() {
        var limites = area.limites();

        assertAll(() -> assertEquals(-2.7992347, limites.latitudeMinima().doubleValue(), 0.000000001),
                () -> assertEquals(-2.4033421, limites.latitudeMaxima().doubleValue(), 0.000000001),
                () -> assertEquals(-44.4135926, limites.longitudeMinima().doubleValue(), 0.000000001),
                () -> assertEquals(-44.0227282, limites.longitudeMaxima().doubleValue(), 0.000000001));
    }

    @ParameterizedTest(
            name = "quando o ponto pertence a {0}, então aceita nesse município"
    )
    @CsvSource({
            "São Luís, -2.636265, -44.272003",
            "São José de Ribamar, -2.581532, -44.138621",
            "Paço do Lumiar, -2.504777, -44.118939",
            "Raposa, -2.444845, -44.090421"
    })
    void deveAceitarPontoNoMunicipioCorreto(
            String municipio,
            double latitude,
            double longitude) {

        assertTrue(area.contemNoMunicipio(
                municipio, latitude, longitude));
    }

    @ParameterizedTest(
            name = "quando o ponto pertence a {0}, então rejeita nos outros municípios"
    )
    @CsvSource({
            "São Luís, -2.636265, -44.272003",
            "São José de Ribamar, -2.581532, -44.138621",
            "Paço do Lumiar, -2.504777, -44.118939",
            "Raposa, -2.444845, -44.090421"
    })
    void deveRejeitarPontoNosOutrosMunicipios(
            String municipioCorreto,
            double latitude,
            double longitude) {

        var municipios = new String[]{
                "São Luís",
                "São José de Ribamar",
                "Paço do Lumiar",
                "Raposa"
        };

        for (String municipio : municipios) {
            if (!municipio.equals(municipioCorreto)) {
                assertFalse(
                        area.contemNoMunicipio(
                                municipio, latitude, longitude),
                        "O ponto de " + municipioCorreto
                                + " não deve pertencer a " + municipio);
            }
        }
    }

    @Test
    @DisplayName("quando o município está ausente ou não é atendido, então rejeita")
    void deveRejeitarMunicipioAusenteOuNaoAtendido() {
        assertAll(
                () -> assertFalse(area.contemNoMunicipio(
                        null, -2.636265, -44.272003)),
                () -> assertFalse(area.contemNoMunicipio(
                        "", -2.636265, -44.272003)),
                () -> assertFalse(area.contemNoMunicipio(
                        "   ", -2.636265, -44.272003)),
                () -> assertFalse(area.contemNoMunicipio(
                        "São Paulo", -2.636265, -44.272003))
        );
    }

    @Test
    @DisplayName("quando o município contém espaços nas extremidades, então aceita")
    void deveAceitarMunicipioComEspacosNasExtremidades() {
        assertTrue(area.contemNoMunicipio(
                "  São Luís  ", -2.636265, -44.272003));
    }

    @Test
    @DisplayName("quando o ponto está no contorno de Paço do Lumiar, então aceita nesse município")
    void deveAceitarContornoDoMunicipio() {
        assertTrue(area.contemNoMunicipio(
                "Paço do Lumiar", -2.5514954, -44.1606761));
    }

    @Test
    @DisplayName("quando o ponto está dentro do retângulo geral mas fora dos municípios, então rejeita")
    void deveRejeitarPontoForaDosContornos() {
        assertFalse(area.contemNoMunicipio(
                "São Luís", -2.410000, -44.400000));
    }

    @ParameterizedTest(
            name = "quando consulta o município com latitude={0} e longitude={1}, então rejeita coordenadas inválidas"
    )
    @MethodSource("coordenadasInvalidas")
    void deveRejeitarCoordenadasInvalidasNoMunicipio(
            double latitude,
            double longitude) {

        assertFalse(area.contemNoMunicipio(
                "São Luís", latitude, longitude));
    }
}