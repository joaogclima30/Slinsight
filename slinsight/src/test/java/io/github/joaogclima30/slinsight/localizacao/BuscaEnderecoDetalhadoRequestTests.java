package io.github.joaogclima30.slinsight.localizacao;

import io.github.joaogclima30.slinsight.localizacao.geocodificacao.ClienteNominatim;
import io.github.joaogclima30.slinsight.localizacao.geocodificacao.ClienteNominatim.EnderecoProvedor;
import io.github.joaogclima30.slinsight.suporte.RequestSpecSupport;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import io.github.joaogclima30.slinsight.localizacao.geocodificacao.ClienteViaCep;
import io.github.joaogclima30.slinsight.localizacao.dto.EnderecoCepResponse;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@DisplayName("describe busca de rua e bairro obrigatórios")
class BuscaEnderecoDetalhadoRequestTests extends RequestSpecSupport {
    @MockitoBean private ClienteNominatim provedor;
    @MockitoBean private ClienteViaCep viaCep;

    @BeforeEach
    void prepararCep() {
        when(viaCep.buscar("65000100")).thenReturn(new EnderecoCepResponse(
                "65000100", "", "", "São Luís", "MA", "2111300"));
    }

    @Test
    @DisplayName("quando rua e bairro correspondem, então retorna o endereço e reutiliza o cache")
    void retornaEnderecoECache() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        String rua = rua();
        when(provedor.buscarPorEndereco(any())).thenReturn(List.of(item(Map.of(
                "road", rua, "suburb", "Parque Aurora", "house_number", "15"))));
        String caminho = caminho(rua, "Parque Aurora", "15");
        var resposta = esperar(autor.enviar("GET", caminho, null), 200);
        assertThat(JSON.readValue(resposta.body(), List.class)).hasSize(1);
        assertThat(resposta.body()).contains("way:1", "São Luís");
        esperar(autor.enviar("GET", caminho, null), 200);
        verify(provedor, times(1)).buscarPorEndereco(argThat(p -> p.logradouro().equals(rua) && p.numero().equals("15")
                && p.bairro().equals("Parque Aurora") && p.municipio().equals("São Luís")
                && p.cep().equals("65000100")));
        esperar(anonimo().enviar("GET", caminho, null), 401);
        verifyNoMoreInteractions(provedor);
    }

    @Test
    @DisplayName("quando o provedor retorna somente o bairro, então não apresenta como rua encontrada")
    void rejeitaCentroDoBairro() {
        verificarVazio(Map.of("suburb", "Parque Aurora"));
    }

    @Test
    @DisplayName("quando a rua é diferente, então não apresenta o resultado")
    void rejeitaOutraRua() {
        verificarVazio(Map.of("road", "Rua errada", "suburb", "Parque Aurora"));
    }

    @Test
    @DisplayName("quando o bairro é diferente, então não apresenta o resultado")
    void rejeitaOutroBairro() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        String rua = rua();
        when(provedor.buscarPorEndereco(any())).thenReturn(List.of(item(Map.of(
                "road", rua, "suburb", "Outro bairro"))));
        var resposta = esperar(autor.enviar("GET", caminho(rua, "Parque Aurora", ""), null), 200);
        assertThat(JSON.readValue(resposta.body(), List.class)).isEmpty();
    }

    @Test
    @DisplayName("quando o número é omitido, então aceita a rua e o bairro")
    void aceitaNumeroOpcional() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        String rua = rua();
        when(provedor.buscarPorEndereco(any())).thenReturn(List.of(item(Map.of(
                "road", rua, "neighbourhood", "Parque Aurora"))));
        var resposta = esperar(autor.enviar("GET", caminho(rua, "Parque Aurora", ""), null), 200);
        assertThat(JSON.readValue(resposta.body(), List.class)).hasSize(1);
    }

    @Test
    @DisplayName("quando o provedor informa outro número, então rejeita o endereço")
    void rejeitaNumeroDiferente() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        String rua = rua();
        when(provedor.buscarPorEndereco(any())).thenReturn(List.of(item(Map.of(
                "road", rua, "suburb", "Parque Aurora", "house_number", "99"))));
        var resposta = esperar(autor.enviar("GET", caminho(rua, "Parque Aurora", "15"), null), 200);
        assertThat(JSON.readValue(resposta.body(), List.class)).isEmpty();
    }

    @ParameterizedTest
    @CsvSource({"'', Parque Aurora", "'   ', Parque Aurora", "Rua do Sol, ''", "Rua do Sol, '   '"})
    @DisplayName("quando rua ou bairro estão vazios, então retorna 400 sem consultar o provedor")
    void exigeRuaEBairro(String rua, String bairro) {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        esperar(autor.enviar("GET", caminho(rua, bairro, ""), null), 400);
        verifyNoInteractions(provedor);
    }

    @Test
    @DisplayName("quando rua e bairro coincidem mas o ponto está fora do município, então rejeita")
    void mantemLimiteMunicipal() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        String rua = rua();
        when(provedor.buscarPorEndereco(any())).thenReturn(List.of(new EnderecoProvedor("way:1", "Teste",
                new BigDecimal("-2.444845"), new BigDecimal("-44.090421"),
                Map.of("road", rua, "suburb", "Parque Aurora"))));
        var resposta = esperar(autor.enviar("GET", caminho(rua, "Parque Aurora", ""), null), 200);
        assertThat(JSON.readValue(resposta.body(), List.class)).isEmpty();
    }

    private void verificarVazio(Map<String, String> partes) {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        when(provedor.buscarPorEndereco(any())).thenReturn(List.of(item(partes)));
        var resposta = esperar(autor.enviar("GET", caminho(rua(), "Parque Aurora", ""), null), 200);
        assertThat(JSON.readValue(resposta.body(), List.class)).isEmpty();
    }

    private EnderecoProvedor item(Map<String, String> partes) {
        return new EnderecoProvedor("way:1", "Endereço de teste, Parque Aurora, São Luís",
                new BigDecimal("-2.636265"), new BigDecimal("-44.272003"), partes);
    }

    private String rua() { return "Rua de teste " + UUID.randomUUID(); }

    private String caminho(String rua, String bairro, String numero) {
        return "/localizacoes/buscar-endereco-detalhado?logradouro=" + codificar(rua)
                + "&bairro=" + codificar(bairro) + "&numero=" + codificar(numero)
                + "&municipio=" + codificar("São Luís") + "&cep=65000100";
    }

    private String codificar(String valor) {
        return URLEncoder.encode(valor, StandardCharsets.UTF_8);
    }

    @Test
    @DisplayName("quando ViaCEP retorna Mil e Novecentos e o mapa retorna 1900 com outro CEP, então concilia a mesma rua no mesmo bairro")
    void deveConciliarNomePorExtensoECepDiferenteDoMapa() {
        usuario("autor@teste.com", "CIDADAO");
        var autor = login("autor@teste.com");
        when(viaCep.buscar("65051852")).thenReturn(new EnderecoCepResponse(
                "65051852", "Rua Mil e Novecentos", "Parque Aurora", "São Luís", "MA", "2111300"));
        when(provedor.buscarPorEndereco(any())).thenReturn(List.of(new EnderecoProvedor(
                "way:82994795", "Rua 1900, Parque Aurora, São Luís, 65051-872, Brasil",
                new BigDecimal("-2.5387417"), new BigDecimal("-44.2118002"),
                Map.of("road", "Rua 1900", "neighbourhood", "Parque Aurora",
                        "city", "São Luís", "postcode", "65051-872"))));
        String caminho = "/localizacoes/buscar-endereco-detalhado?logradouro=Rua+Mil+e+Novecentos"
                + "&numero=15&bairro=Parque+Aurora&municipio=S%C3%A3o+Lu%C3%ADs&cep=65051852";
        var resposta = esperar(autor.enviar("GET", caminho, null), 200);
        var itens = JSON.readValue(resposta.body(), List.class);
        assertThat(itens).hasSize(1);
        var endereco = (Map<?, ?>) itens.getFirst();
        assertThat(endereco.get("identificador")).isEqualTo("way:82994795");
        assertThat(endereco.get("endereco").toString()).contains("65051-852");
        assertThat(endereco.get("numeroLocalizado")).isEqualTo(false);
        verify(provedor, times(1)).buscarPorEndereco(any());
    }
}
