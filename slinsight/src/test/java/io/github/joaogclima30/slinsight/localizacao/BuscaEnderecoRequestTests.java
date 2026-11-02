package io.github.joaogclima30.slinsight.localizacao;

import io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoRequest;
import io.github.joaogclima30.slinsight.localizacao.geocodificacao.ClienteNominatim;
import io.github.joaogclima30.slinsight.localizacao.geocodificacao.ClienteNominatim.EnderecoProvedor;
import io.github.joaogclima30.slinsight.suporte.RequestSpecSupport;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@DisplayName("describe busca autenticada de endereços")
class BuscaEnderecoRequestTests extends RequestSpecSupport {

    @MockitoBean
    private ClienteNominatim provedor;

    @ParameterizedTest(
            name = "quando pesquisa em {0}, então retorna o endereço desse município"
    )
    @CsvSource({
            "São Luís, -2.636265, -44.272003",
            "São José de Ribamar, -2.581532, -44.138621",
            "Paço do Lumiar, -2.504777, -44.118939",
            "Raposa, -2.444845, -44.090421"
    })
    void deveRetornarEnderecoDoMunicipio(
            String municipio,
            String latitude,
            String longitude) {

        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        var pesquisa = pesquisa(municipio);

        when(provedor.buscar(pesquisa)).thenReturn(List.of(
                endereco("way:1", latitude, longitude)));

        var resposta = esperar(
                autor.enviar("GET", caminho(pesquisa), null), 200);

        var resultados = JSON.readValue(resposta.body(), List.class);

        assertThat(resultados).hasSize(1);
        assertThat(resposta.body())
                .contains("\"identificador\":\"way:1\"")
                .contains("\"municipio\":\"" + municipio + "\"");

        assertThat(resposta.headers().firstValue("Cache-Control"))
                .hasValue("no-store");

        verify(provedor).buscar(pesquisa);
    }

    @Test
    @DisplayName("quando o provedor inclui outros municípios e pontos externos, então retorna somente o município escolhido")
    void deveFiltrarPelosContornosReais() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        var pesquisa = pesquisa("São Luís");

        when(provedor.buscar(pesquisa)).thenReturn(List.of(
                endereco("way:1", "-2.636265", "-44.272003"),
                endereco("way:2", "-2.581532", "-44.138621"),
                endereco("way:3", "-2.504777", "-44.118939"),
                endereco("way:4", "-2.444845", "-44.090421"),
                endereco("way:5", "-2.410000", "-44.400000")));

        var resposta = esperar(
                autor.enviar("GET", caminho(pesquisa), null), 200);

        var resultados = JSON.readValue(resposta.body(), List.class);

        assertThat(resultados).hasSize(1);
        assertThat(resposta.body())
                .contains("\"identificador\":\"way:1\"")
                .doesNotContain(
                        "way:2", "way:3", "way:4", "way:5");
    }

    @Test
    @DisplayName("quando repete uma pesquisa equivalente, então reutiliza o cache")
    void deveReutilizarCache() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        var pesquisa = pesquisa("São Luís");

        when(provedor.buscar(pesquisa)).thenReturn(List.of(
                endereco("way:1", "-2.636265", "-44.272003")));

        var primeira = esperar(
                autor.enviar("GET", caminho(pesquisa), null), 200);

        var equivalente = new BuscaEnderecoRequest(
                pesquisa.texto().toUpperCase(java.util.Locale.ROOT),
                pesquisa.municipio());

        var segunda = esperar(
                autor.enviar("GET", caminho(equivalente), null), 200);

        assertThat(segunda.body()).isEqualTo(primeira.body());
        verify(provedor, times(1)).buscar(any());
    }

    @Test
    @DisplayName("quando nenhum resultado pertence ao município, então retorna e armazena uma lista vazia")
    void deveArmazenarResultadoVazio() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        var pesquisa = pesquisa("São Luís");

        when(provedor.buscar(pesquisa)).thenReturn(List.of(
                endereco("way:2", "-2.444845", "-44.090421")));

        var primeira = esperar(
                autor.enviar("GET", caminho(pesquisa), null), 200);

        var segunda = esperar(
                autor.enviar("GET", caminho(pesquisa), null), 200);

        assertThat(JSON.readValue(primeira.body(), List.class)).isEmpty();
        assertThat(segunda.body()).isEqualTo(primeira.body());
        verify(provedor, times(1)).buscar(pesquisa);
    }

    @Test
    @DisplayName("quando não está autenticado, então não acessa nem uma pesquisa já armazenada")
    void deveExigirLoginMesmoComCache() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        var pesquisa = pesquisa("São Luís");

        when(provedor.buscar(pesquisa)).thenReturn(List.of(
                endereco("way:1", "-2.636265", "-44.272003")));

        esperar(autor.enviar("GET", caminho(pesquisa), null), 200);

        esperar(anonimo().enviar(
                "GET", caminho(pesquisa), null), 401);

        verify(provedor, times(1)).buscar(pesquisa);
    }

    @ParameterizedTest(
            name = "quando texto={0} e município={1}, então retorna 400"
    )
    @CsvSource({
            "'', São Luís",
            "ab, São Luís",
            "Rua do Sol, São Paulo",
            "Rua do Sol, ''"
    })
    void deveRejeitarPesquisaInvalida(
            String texto,
            String municipio) {

        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");

        var pesquisa = new BuscaEnderecoRequest(texto, municipio);

        esperar(autor.enviar("GET", caminho(pesquisa), null), 400);

        verifyNoInteractions(provedor);
    }

    @Test
    @DisplayName("quando o provedor falha, então não armazena o erro e permite uma nova tentativa")
    void naoDeveArmazenarFalhaDoProvedor() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        var pesquisa = pesquisa("São Luís");

        when(provedor.buscar(pesquisa))
                .thenThrow(new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Provedor indisponível"))
                .thenReturn(List.of(
                        endereco("way:1", "-2.636265", "-44.272003")));

        esperar(autor.enviar("GET", caminho(pesquisa), null), 503);

        var resposta = esperar(
                autor.enviar("GET", caminho(pesquisa), null), 200);

        assertThat(JSON.readValue(resposta.body(), List.class))
                .hasSize(1);

        verify(provedor, times(2)).buscar(pesquisa);
    }

    private BuscaEnderecoRequest pesquisa(String municipio) {
        return new BuscaEnderecoRequest(
                "Rua de teste " + UUID.randomUUID(),
                municipio);
    }

    private EnderecoProvedor endereco(
            String identificador,
            String latitude,
            String longitude) {

        return new EnderecoProvedor(
                identificador,
                "Endereço de teste",
                new BigDecimal(latitude),
                new BigDecimal(longitude));
    }

    private String caminho(BuscaEnderecoRequest pesquisa) {
        return "/localizacoes/buscar-endereco?texto="
                + codificar(pesquisa.texto())
                + "&municipio="
                + codificar(pesquisa.municipio());
    }

    private String codificar(String valor) {
        return URLEncoder.encode(valor, StandardCharsets.UTF_8);
    }
}