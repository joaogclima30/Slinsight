package io.github.joaogclima30.slinsight.localizacao.geo;

import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.MultiPolygon;
import org.locationtech.jts.geom.Polygon;
import org.locationtech.jts.geom.PrecisionModel;
import org.locationtech.jts.geom.prep.PreparedGeometry;
import org.locationtech.jts.geom.prep.PreparedGeometryFactory;
import org.locationtech.jts.io.ParseException;
import org.locationtech.jts.io.geojson.GeoJsonReader;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;
import org.locationtech.jts.geom.Envelope;

import java.util.HashMap;
import java.math.BigDecimal;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
public class AreaAtendimento {

    private static final Set<String> CODIGOS_ESPERADOS = Set.of(
            "2111300", // São Luís
            "2111201", // São José de Ribamar
            "2107506", // Paço do Lumiar
            "2109452"  // Raposa
    );

    private static final Map<String, String> CODIGOS_POR_MUNICIPIO = Map.of(
            "São Luís", "2111300",
            "São José de Ribamar", "2111201",
            "Paço do Lumiar", "2107506",
            "Raposa", "2109452"
    );

    private final GeometryFactory geometryFactory = new GeometryFactory(new PrecisionModel(), 4326);

    private final List<PreparedGeometry> territorios;

    private final Map<String, PreparedGeometry> territoriosPorCodigo;

    public AreaAtendimento() {var recurso = new ClassPathResource("geo/area-atendimento-2024.geojson");

        var mapper = new JsonMapper();
        var leitor = new GeoJsonReader(geometryFactory);

        var geometrias = new ArrayList<PreparedGeometry>();
        var porCodigo = new HashMap<String, PreparedGeometry>();
        var encontrados = new HashSet<String>();

        try (var entrada = recurso.getInputStream()) {Map<?, ?> documento = mapper.readValue(entrada, Map.class);

            if (!"FeatureCollection".equals(documento.get("type"))) {
                throw new IllegalStateException("O arquivo da área deve ser uma FeatureCollection");
            }

            if (!(documento.get("features") instanceof List<?> features)) {
                throw new IllegalStateException("O arquivo da área não contém a lista de municípios");
            }

            for (var item : features) {
                if (!(item instanceof Map<?, ?> feature)
                        || !"Feature".equals(feature.get("type"))
                        || !(feature.get("properties")
                        instanceof Map<?, ?> propriedades)) {

                    throw new IllegalStateException(
                            "Município com estrutura inválida no GeoJSON");
                }

                String codigo = String.valueOf(
                        propriedades.get("codigoIbge"));

                if (!CODIGOS_ESPERADOS.contains(codigo)
                        || !encontrados.add(codigo)) {

                    throw new IllegalStateException("Município inesperado ou duplicado: " + codigo);
                }

                var geometria = leitor.read(
                        mapper.writeValueAsString(feature.get("geometry")));

                if (!(geometria instanceof Polygon
                        || geometria instanceof MultiPolygon)
                        || geometria.isEmpty()
                        || !geometria.isValid()) {

                    throw new IllegalStateException("Contorno inválido para o município " + codigo);
                }

                var territorio = PreparedGeometryFactory.prepare(geometria);

                geometrias.add(territorio);
                porCodigo.put(codigo, territorio);
            }

            if (!encontrados.equals(CODIGOS_ESPERADOS)) {
                throw new IllegalStateException("O GeoJSON deve conter exatamente os quatro municípios");
            }

            territorios = List.copyOf(geometrias);
            territoriosPorCodigo = Map.copyOf(porCodigo);

        } catch (IOException | ParseException exception) {
            throw new IllegalStateException("Não foi possível carregar a área de atendimento", exception);
        }
    }

    public LimitesAtendimento limites() {
        var envelope = new Envelope();

        for (var territorio : territorios) {
            envelope.expandToInclude(
                    territorio.getGeometry().getEnvelopeInternal());}
        return new LimitesAtendimento(
                BigDecimal.valueOf(envelope.getMinY()),
                BigDecimal.valueOf(envelope.getMaxY()),
                BigDecimal.valueOf(envelope.getMinX()),
                BigDecimal.valueOf(envelope.getMaxX()));
    }
    public record LimitesAtendimento(BigDecimal latitudeMinima, BigDecimal latitudeMaxima,
                                     BigDecimal longitudeMinima, BigDecimal longitudeMaxima) {
    }

    public boolean contem(double latitude, double longitude) {
        if (!Double.isFinite(latitude)
                || !Double.isFinite(longitude)
                || latitude < -90.0
                || latitude > 90.0
                || longitude < -180.0
                || longitude > 180.0) {

            return false;
        }

        var ponto = geometryFactory.createPoint(new Coordinate(longitude, latitude));

        return territorios.stream().anyMatch(territorio -> territorio.covers(ponto));
    }

    public boolean contemNoMunicipio(
            String municipio,
            double latitude,
            double longitude) {

        if (municipio == null) {
            return false;
        }

        String codigo = CODIGOS_POR_MUNICIPIO.get(municipio.strip());

        if (codigo == null || !contem(latitude, longitude)) {
            return false;
        }

        var territorio = territoriosPorCodigo.get(codigo);

        var ponto = geometryFactory.createPoint(
                new Coordinate(longitude, latitude));

        return territorio.covers(ponto);
    }
}