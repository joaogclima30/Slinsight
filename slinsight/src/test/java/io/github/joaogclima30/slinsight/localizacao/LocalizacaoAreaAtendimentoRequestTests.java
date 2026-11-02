package io.github.joaogclima30.slinsight.localizacao;

import io.github.joaogclima30.slinsight.suporte.RequestSpecSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("describe cobertura territorial no cadastro de localizações")
class LocalizacaoAreaAtendimentoRequestTests extends RequestSpecSupport {

    private Cliente cidadao;
    private long usuarioId;

    @BeforeEach
    void preparar() {
        usuarioId = usuario("cidadao@example.com", "CIDADAO");
        cidadao = login("cidadao@example.com");
    }

    @ParameterizedTest(name = "quando cadastra ponto de {0}, então retorna 201")
    @CsvSource({
            "São Luís, -2.636265, -44.272003",
            "São José de Ribamar, -2.581532, -44.138621",
            "Paço do Lumiar, -2.504777, -44.118939",
            "Raposa, -2.444845, -44.090421"
    })
    void deveAceitarMunicipioAtendido(String municipio, String latitude, String longitude) {
        var resposta = esperar(cidadao.enviar("POST", "/localizacoes", corpo(municipio, latitude, longitude)), 201);

        assertThat(contar("localizacoes")).isEqualTo(1);

        Long autorSalvo = db.queryForObject("select autor_id from localizacoes where id = ?", Long.class, id(resposta));

        assertThat(autorSalvo).isEqualTo(usuarioId);
    }

    @ParameterizedTest(name = "quando coordenadas de {0} estão fora da cobertura, então retorna 400 sem gravar")
    @CsvSource({
            "São Paulo, -23.550520, -46.633308",
            "Fora da região próximo a Alcântara, -2.408000, -44.416000",
            "Origem das coordenadas, 0, 0"
    })
    void deveRejeitarCoordenadasForaDaCobertura(String descricao, String latitude, String longitude) {
        // Informar o nome de uma cidade atendida não libera
        // coordenadas que estão fora do território permitido.
        var resposta = cidadao.enviar("POST", "/localizacoes", corpo("São Luís", latitude, longitude));

        org.junit.jupiter.api.Assertions.assertAll(() -> esperar(resposta, 400), () -> assertThat(contar("localizacoes")).isZero());
    }

    @Test
    @DisplayName("quando administrador cadastra ponto externo, então também retorna 400")
    void administradorTambemDeveRespeitarCobertura() {
        usuario("admin@example.com", "ADMIN");
        var admin = login("admin@example.com");

        var resposta = admin.enviar("POST", "/localizacoes", corpo("São Luís", "-23.550520", "-46.633308"));

        org.junit.jupiter.api.Assertions.assertAll(
                () -> esperar(resposta, 400),
                () -> assertThat(contar("localizacoes")).isZero()
        );
    }

    @Test
    @DisplayName("quando cadastra endereço sem coordenadas, então preserva o cadastro permitido")
    void devePermitirEnderecoSemCoordenadas() {
        var request = corpo(
                "São Luís",
                "-2.636265",
                "-44.272003"
        );

        request.remove("latitude");
        request.remove("longitude");

        var resposta = esperar(
                cidadao.enviar("POST", "/localizacoes", request),
                201
        );

        var salvo = db.queryForMap(
                "select latitude, longitude from localizacoes where id = ?",
                id(resposta)
        );

        assertThat(salvo.get("latitude")).isNull();
        assertThat(salvo.get("longitude")).isNull();
        assertThat(contar("localizacoes")).isEqualTo(1);
    }

    @ParameterizedTest(
            name = "quando falta {0}, então retorna 400 sem gravar"
    )
    @ValueSource(strings = {"latitude", "longitude"})
    void deveRejeitarCoordenadasIncompletas(String campo) {
        var request = corpo(
                "São Luís",
                "-2.636265",
                "-44.272003"
        );

        request.remove(campo);

        var resposta = cidadao.enviar(
                "POST",
                "/localizacoes",
                request
        );

        org.junit.jupiter.api.Assertions.assertAll(
                () -> esperar(resposta, 400),
                () -> assertThat(contar("localizacoes")).isZero()
        );
    }

    private Map<String, Object> corpo(
            String municipio,
            String latitude,
            String longitude
    ) {
        var request = new HashMap<String, Object>();

        request.put("logradouro", "Endereço de teste");
        request.put("cidade", municipio);
        request.put("uf", "MA");
        request.put("latitude", new BigDecimal(latitude));
        request.put("longitude", new BigDecimal(longitude));

        return request;
    }
}