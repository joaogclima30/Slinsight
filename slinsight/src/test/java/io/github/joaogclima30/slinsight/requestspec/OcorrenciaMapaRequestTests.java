package io.github.joaogclima30.slinsight.requestspec;

import io.github.joaogclima30.slinsight.ocorrencia.mapa.GradeGeografica;
import io.github.joaogclima30.slinsight.suporte.RequestSpecSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("describe consulta HTTP do mapa regional")
class OcorrenciaMapaRequestTests extends RequestSpecSupport {

    private static final String AREA =
            "/ocorrencias/mapa"
                    + "?latitudeMin=-2.80"
                    + "&latitudeMax=-2.40"
                    + "&longitudeMin=-44.42"
                    + "&longitudeMax=-44.02";

    private final GradeGeografica.Celula celula =
            GradeGeografica.localizar(-2.636265, -44.272003);

    private Cliente admin;
    private Cliente autor;
    private long adminId;
    private long categoriaId;
    private long ocorrenciaOutro;

    @BeforeEach
    void preparar() {
        adminId = usuario("admin@example.com", "ADMIN");
        usuario("autor@example.com", "CIDADAO");
        usuario("outro@example.com", "CIDADAO");

        admin = login("admin@example.com");
        autor = login("autor@example.com");
        var outro = login("outro@example.com");

        categoriaId = categoria(admin);

        criarDenuncia(
                autor,
                celula.latitudeCentro() - 0.0015,
                celula.longitudeCentro() - 0.0015
        );

        ocorrenciaOutro = criarDenuncia(
                outro,
                celula.latitudeCentro() + 0.0015,
                celula.longitudeCentro() + 0.0015
        );
    }

    @Test
    @DisplayName("quando administrador consulta o mapa, então agrupa autores diferentes sem expor dados privados")
    void deveRetornarGrupoRegionalSemDadosPrivados() {
        var resposta = esperar(
                admin.enviar("GET", AREA, null),
                200
        );

        var resultado = grupos(resposta);

        assertThat(resultado).hasSize(1);

        var grupo = resultado.getFirst();

        assertThat(grupo).containsOnlyKeys(
                "regiaoId",
                "latitudeCentro",
                "longitudeCentro",
                "categoriaId",
                "categoriaNome",
                "status",
                "quantidade"
        );

        assertThat(grupo.get("regiaoId"))
                .isEqualTo(celula.regiaoId());

        assertThat(((Number) grupo.get("quantidade")).longValue())
                .isEqualTo(2);

        assertThat(((Number) grupo.get("categoriaId")).longValue())
                .isEqualTo(categoriaId);

        assertThat(grupo.get("categoriaNome"))
                .isEqualTo("Iluminação");

        assertThat(grupo.get("status")).isEqualTo("ABERTA");

        assertThat(((Number) grupo.get("latitudeCentro")).doubleValue())
                .isEqualTo(celula.latitudeCentro());

        assertThat(((Number) grupo.get("longitudeCentro")).doubleValue())
                .isEqualTo(celula.longitudeCentro());

        assertThat(resposta.body()).doesNotContain(
                "autor@example.com",
                "outro@example.com",
                "Título privado",
                "Descrição privada",
                "Endereço privado"
        );

        // O cidadão continua sem acesso à ocorrência de outro autor.
        esperar(
                autor.enviar(
                        "GET",
                        "/ocorrencias/" + ocorrenciaOutro,
                        null
                ),
                403
        );
    }

    @Test
    @DisplayName("quando cidadão consulta o mapa, então retorna 403")
    void deveRestringirMapaAAdministradores() {
        esperar(autor.enviar("GET", AREA, null), 403);
    }

    @Test
    @DisplayName("quando administrador é rebaixado durante a sessão, então perde acesso ao mapa")
    void deveBloquearAcessoAposRebaixamento() {
        db.update("update usuarios set perfil='CIDADAO' where id=?", adminId);

        esperar(admin.enviar("GET", AREA, null), 403);
    }

    @Test
    @DisplayName("quando não está autenticado, então retorna 401")
    void deveExigirLogin() {
        esperar(
                anonimo().enviar("GET", AREA, null),
                401
        );
    }

    @ParameterizedTest(
            name = "quando os parâmetros são inválidos ou incompletos, então retorna 400"
    )
    @ValueSource(strings = {
            "",
            "latitudeMin=-2.80&latitudeMax=-2.40&longitudeMin=-44.42",
            "latitudeMin=-2.40&latitudeMax=-2.80&longitudeMin=-44.42&longitudeMax=-44.02",
            "latitudeMin=-2.80&latitudeMax=-2.40&longitudeMin=-44.02&longitudeMax=-44.42",
            "latitudeMin=-91&latitudeMax=-2.40&longitudeMin=-44.42&longitudeMax=-44.02",
            "latitudeMin=-2.80&latitudeMax=-2.40&longitudeMin=-181&longitudeMax=-44.02",
            "latitudeMin=abc&latitudeMax=-2.40&longitudeMin=-44.42&longitudeMax=-44.02"
    })
    void deveRejeitarParametrosInvalidos(String parametros) {
        var resposta = admin.enviar(
                "GET",
                "/ocorrencias/mapa?" + parametros,
                null
        );

        esperar(resposta, 400);

        assertThat(contar("ocorrencias")).isEqualTo(2);
        assertThat(contar("historico_status")).isEqualTo(2);
    }

    @Test
    @DisplayName("quando consulta área sem ocorrências atendidas, então retorna 200 com lista vazia")
    void deveRetornarListaVazia() {
        var resposta = esperar(
                admin.enviar(
                        "GET",
                        "/ocorrencias/mapa"
                                + "?latitudeMin=-23.60"
                                + "&latitudeMax=-23.50"
                                + "&longitudeMin=-46.70"
                                + "&longitudeMax=-46.60",
                        null
                ),
                200
        );

        assertThat(grupos(resposta)).isEmpty();
        assertThat(contar("ocorrencias")).isEqualTo(2);
    }

    private long criarDenuncia(
            Cliente cliente,
            double latitude,
            double longitude
    ) {
        var localizacao = esperar(
                cliente.enviar(
                        "POST",
                        "/localizacoes",
                        Map.of(
                                "cidade", "São Luís",
                                "uf", "MA",
                                "logradouro", "Endereço privado",
                                "latitude", coordenada(latitude),
                                "longitude", coordenada(longitude)
                        )
                ),
                201
        );

        var ocorrencia = esperar(
                cliente.enviar(
                        "POST",
                        "/ocorrencias/criar",
                        Map.of(
                                "titulo", "Título privado",
                                "descricao", "Descrição privada",
                                "categoriaId", categoriaId,
                                "localizacaoId", id(localizacao)
                        )
                ),
                201
        );

        return id(ocorrencia);
    }

    private BigDecimal coordenada(double valor) {
        return BigDecimal.valueOf(valor)
                .setScale(6, RoundingMode.HALF_UP);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> grupos(
            HttpResponse<String> resposta
    ) {
        return JSON.readValue(resposta.body(), List.class);
    }
}