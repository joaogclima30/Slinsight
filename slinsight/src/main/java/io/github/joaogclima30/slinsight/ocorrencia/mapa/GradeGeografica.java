package io.github.joaogclima30.slinsight.ocorrencia.mapa;

import io.github.joaogclima30.slinsight.ocorrencia.dto.AreaMapaRequest;
import java.math.BigDecimal;

public final class GradeGeografica {

    private static final double RAIO_TERRA_METROS = 6_371_008.8;
    private static final double TAMANHO_CELULA_METROS = 500.0;

    private static final double PASSO_LATITUDE = Math.toDegrees(TAMANHO_CELULA_METROS / RAIO_TERRA_METROS);

    private GradeGeografica() {
    }

    public static Celula localizar(double latitude, double longitude) {
        validarCoordenadas(latitude, longitude);

        int totalLinhas = (int) Math.ceil(180.0 / PASSO_LATITUDE);

        int linha = Math.min(totalLinhas - 1, (int) Math.floor((latitude + 90.0) / PASSO_LATITUDE));

        double latitudeMinima = -90.0 + linha * PASSO_LATITUDE;
        double latitudeMaxima = Math.min(90.0, latitudeMinima + PASSO_LATITUDE);

        double latitudeCentro = (latitudeMinima + latitudeMaxima) / 2.0;

        // Ajusta a largura em longitude conforme a latitude.
        double passoLongitude = Math.toDegrees(
                TAMANHO_CELULA_METROS
                        / (RAIO_TERRA_METROS
                        * Math.cos(Math.toRadians(latitudeCentro))));

        int totalColunas = (int) Math.ceil(360.0 / passoLongitude);

        int coluna = Math.min(
                totalColunas - 1,
                (int) Math.floor((longitude + 180.0) / passoLongitude));

        double longitudeMinima = -180.0 + coluna * passoLongitude;
        double longitudeMaxima = Math.min(180.0, longitudeMinima + passoLongitude);

        double longitudeCentro = (longitudeMinima + longitudeMaxima) / 2.0;

        String regiaoId = "g500-v1:" + linha + ":" + coluna;

        return new Celula(
                regiaoId,
                latitudeCentro,
                longitudeCentro,
                latitudeMinima,
                latitudeMaxima,
                longitudeMinima,
                longitudeMaxima
        );
    }

    private static void validarCoordenadas(double latitude, double longitude) {
        if (!Double.isFinite(latitude)
                || !Double.isFinite(longitude)
                || latitude < -90.0
                || latitude > 90.0
                || longitude < -180.0
                || longitude > 180.0) {

            throw new IllegalArgumentException(
                    "Latitude ou longitude inválida");
        }
    }

    public record Celula(
            String regiaoId,
            double latitudeCentro,
            double longitudeCentro,
            double latitudeMinima,
            double latitudeMaxima,
            double longitudeMinima,
            double longitudeMaxima
    ) {

        public boolean intersecta(AreaMapaRequest area) {
            return latitudeMaxima > area.latitudeMin().doubleValue()
                    && latitudeMinima < area.latitudeMax().doubleValue()
                    && longitudeMaxima > area.longitudeMin().doubleValue()
                    && longitudeMinima < area.longitudeMax().doubleValue();
        }
    }

    public static LimitesConsulta expandirArea(AreaMapaRequest area) {
        double latitudeMinima = Math.max(-90.0, area.latitudeMin().doubleValue() - PASSO_LATITUDE);

        double latitudeMaxima = Math.min(90.0, area.latitudeMax().doubleValue() + PASSO_LATITUDE);

        double latitudeExtrema = Math.max(Math.abs(latitudeMinima), Math.abs(latitudeMaxima));

        double margemLongitude = Math.min(360.0, Math.toDegrees(TAMANHO_CELULA_METROS / (RAIO_TERRA_METROS * Math.cos(Math.toRadians(latitudeExtrema)))));

        double longitudeMinima = Math.max(-180.0, area.longitudeMin().doubleValue() - margemLongitude);

        double longitudeMaxima = Math.min(180.0, area.longitudeMax().doubleValue() + margemLongitude);

        return new LimitesConsulta(BigDecimal.valueOf(latitudeMinima), BigDecimal.valueOf(latitudeMaxima),
                BigDecimal.valueOf(longitudeMinima), BigDecimal.valueOf(longitudeMaxima));
    }

    public record LimitesConsulta(BigDecimal latitudeMinima, BigDecimal latitudeMaxima,
            BigDecimal longitudeMinima,
            BigDecimal longitudeMaxima) {
    }
}