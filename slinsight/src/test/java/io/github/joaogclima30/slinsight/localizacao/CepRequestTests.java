package io.github.joaogclima30.slinsight.localizacao;

import io.github.joaogclima30.slinsight.localizacao.dto.EnderecoCepResponse;
import io.github.joaogclima30.slinsight.localizacao.geocodificacao.ClienteViaCep;
import io.github.joaogclima30.slinsight.localizacao.geocodificacao.ClienteNominatim;
import io.github.joaogclima30.slinsight.suporte.RequestSpecSupport;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.HashMap;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@DisplayName("describe consulta de CEP nas rotas reais")
class CepRequestTests extends RequestSpecSupport {
    @MockitoBean private ClienteViaCep viaCep;
    @MockitoBean private ClienteNominatim mapa;

    @Test
    @DisplayName("quando consulta um CEP atendido, então recebe rua, bairro e município sem coordenadas inventadas")
    void preencheEndereco() {
        usuario("cep@teste.com", "CIDADAO");
        var autor = login("cep@teste.com");
        when(viaCep.buscar("65000100")).thenReturn(postal());
        var r = esperar(autor.enviar("GET", "/localizacoes/cep/65000-100", null), 200);
        assertThat(objeto(r)).containsEntry("cep", "65000100")
                .containsEntry("logradouro", "Rua do Sol").containsEntry("bairro", "Centro")
                .containsEntry("municipio", "São Luís").doesNotContainKeys("latitude", "longitude");
        verify(viaCep).buscar("65000100");
        verifyNoInteractions(mapa);
        esperar(anonimo().enviar("GET", "/localizacoes/cep/65000100", null), 401);
        verifyNoMoreInteractions(viaCep);
    }

    @ParameterizedTest
    @ValueSource(strings = {"123", "650001000", "abcdefgh"})
    @DisplayName("quando o CEP tem formato inválido, então retorna 400 antes da consulta externa")
    void rejeitaFormato(String cep) {
        usuario("cep@teste.com", "CIDADAO");
        var autor = login("cep@teste.com");
        esperar(autor.enviar("GET", "/localizacoes/cep/" + cep, null), 400);
        verifyNoInteractions(viaCep, mapa);
    }

    @Test
    @DisplayName("quando o CEP não existe, então retorna 404 sem tentar localizar no mapa")
    void cepInexistente() {
        usuario("cep@teste.com", "CIDADAO");
        var autor = login("cep@teste.com");
        when(viaCep.buscar("99999999")).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "CEP não encontrado"));
        esperar(autor.enviar("GET", "/localizacoes/cep/99999999", null), 404);
        verifyNoInteractions(mapa);
    }

    @Test
    @DisplayName("quando o CEP pertence a outro município, então rejeita")
    void municipioNaoAtendido() {
        usuario("cep@teste.com", "CIDADAO");
        var autor = login("cep@teste.com");
        when(viaCep.buscar("01001000")).thenReturn(new EnderecoCepResponse(
                "01001000", "Praça da Sé", "Sé", "São Paulo", "SP", "3550308"));
        esperar(autor.enviar("GET", "/localizacoes/cep/01001000", null), 400);
        verifyNoInteractions(mapa);
    }

    @Test
    @DisplayName("quando o CEP é geral e não traz rua, então permite preencher os campos manualmente")
    void cepGeralNaoInventaRua() {
        usuario("cep@teste.com", "CIDADAO");
        var autor = login("cep@teste.com");
        when(viaCep.buscar("65000100")).thenReturn(new EnderecoCepResponse(
                "65000100", "", "", "São Luís", "MA", "2111300"));
        var r = esperar(autor.enviar("GET", "/localizacoes/cep/65000100", null), 200);
        assertThat(objeto(r)).containsEntry("logradouro", "").containsEntry("bairro", "");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "123", "abcdefgh"})
    @DisplayName("quando busca no mapa sem um CEP válido, então retorna 400")
    void exigeCepNaBusca(String cep) {
        usuario("cep@teste.com", "CIDADAO");
        var autor = login("cep@teste.com");
        esperar(autor.enviar("GET", busca("Rua%20do%20Sol", "Centro", cep), null), 400);
        verifyNoInteractions(viaCep, mapa);
    }

    @Test
    @DisplayName("quando a rua informada contradiz o CEP, então não consulta o mapa")
    void rejeitaEnderecoDivergente() {
        usuario("cep@teste.com", "CIDADAO");
        var autor = login("cep@teste.com");
        when(viaCep.buscar("65000100")).thenReturn(postal());
        esperar(autor.enviar("GET", busca("Rua%20errada", "Centro", "65000100"), null), 400);
        verifyNoInteractions(mapa);
    }

    @Test
    @DisplayName("quando salva a localização com CEP, então preserva o CEP no banco")
    void gravaCep() {
        usuario("cep@teste.com", "CIDADAO");
        var autor = login("cep@teste.com");
        var dados = new HashMap<String, Object>(enderecoFixture());
        dados.put("cep", "65000100");
        var r = esperar(autor.enviar("POST", "/localizacoes", dados), 201);
        assertThat(objeto(r)).containsEntry("cep", "65000100");
        assertThat(db.queryForObject("select cep from localizacoes where id = ?", String.class, id(r)))
                .isEqualTo("65000100");
    }

    private Map<String, Object> enderecoFixture() { return super.endereco(); }
    private EnderecoCepResponse postal() { return new EnderecoCepResponse(
            "65000100", "Rua do Sol", "Centro", "São Luís", "MA", "2111300"); }
    private String busca(String rua, String bairro, String cep) {
        return "/localizacoes/buscar-endereco-detalhado?logradouro=" + rua + "&bairro=" + bairro
                + "&municipio=S%C3%A3o+Lu%C3%ADs&cep=" + cep;
    }
}
