package io.github.joaogclima30.slinsight.ocorrencia.mapa;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("describe agrupamento geográfico do mapa")
class GradeGeograficaTests {

    @Test
    @DisplayName("quando pontos estão dentro da mesma célula, então recebem a mesma região e centro")
    void deveAgruparPontosDaMesmaCelula() {
        var referencia = GradeGeografica.localizar(-23.550520, -46.633308);

        // Escolhe dois pontos próximos ao centro, longe das bordas.
        var primeiro = GradeGeografica.localizar(referencia.latitudeCentro() - 0.0001, referencia.longitudeCentro() - 0.0001);

        var segundo = GradeGeografica.localizar(referencia.latitudeCentro() + 0.0001, referencia.longitudeCentro() + 0.0001);

        assertEquals(referencia, primeiro);
        assertEquals(referencia, segundo);
    }

    @Test
    @DisplayName("quando pontos estão em regiões distantes, então não pertencem ao mesmo grupo")
    void deveSepararRegioesDistantes() {
        var saoPaulo = GradeGeografica.localizar(-23.550520, -46.633308);

        var rioDeJaneiro = GradeGeografica.localizar(-22.906847, -43.172897);

        assertNotEquals(saoPaulo.regiaoId(), rioDeJaneiro.regiaoId());
    }

    @Test
    @DisplayName("quando usa o centro retornado, então permanece na mesma célula")
    void centroDevePertencerAPropriaCelula() {
        var original = GradeGeografica.localizar(-23.550520, -46.633308);

        var peloCentro = GradeGeografica.localizar(original.latitudeCentro(), original.longitudeCentro());

        assertEquals(original, peloCentro);
    }

    @ParameterizedTest(name = "quando latitude={0} e longitude={1}, então retorna centro válido")
    @CsvSource({
            "0, 0",
            "-90, -180",
            "-90, 180",
            "90, -180",
            "90, 180",
            "-23.550520, -46.633308",
            "51.5074, -0.1278"
    })
    void deveAceitarCoordenadasValidas(double latitude, double longitude) {
        var celula = GradeGeografica.localizar(latitude, longitude);

        assertAll(
                () -> assertNotNull(celula.regiaoId()),
                () -> assertFalse(celula.regiaoId().isBlank()),
                () -> assertTrue(
                        Double.isFinite(celula.latitudeCentro())),
                () -> assertTrue(
                        Double.isFinite(celula.longitudeCentro())),
                () -> assertTrue(
                        celula.latitudeCentro() >= -90
                                && celula.latitudeCentro() <= 90),
                () -> assertTrue(
                        celula.longitudeCentro() >= -180
                                && celula.longitudeCentro() <= 180));
    }

    @ParameterizedTest(name = "quando latitude={0} e longitude={1}, então rejeita coordenadas inválidas")
    @MethodSource("coordenadasInvalidas")
    void deveRejeitarCoordenadasInvalidas(double latitude, double longitude) {
        assertThrows(IllegalArgumentException.class, () -> GradeGeografica.localizar(latitude, longitude));
    }

    private static Stream<Arguments> coordenadasInvalidas() {
        return Stream.of(
                Arguments.of(-90.000001, 0.0),
                Arguments.of(90.000001, 0.0),
                Arguments.of(0.0, -180.000001),
                Arguments.of(0.0, 180.000001),
                Arguments.of(Double.NaN, 0.0),
                Arguments.of(0.0, Double.NaN),
                Arguments.of(Double.POSITIVE_INFINITY, 0.0),
                Arguments.of(Double.NEGATIVE_INFINITY, 0.0),
                Arguments.of(0.0, Double.POSITIVE_INFINITY),
                Arguments.of(0.0, Double.NEGATIVE_INFINITY));
    }
}