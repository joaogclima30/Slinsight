package io.github.joaogclima30.slinsight.localizacao.geocodificacao;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.web.server.ResponseStatusException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

@DisplayName("describe cliente HTTP do ViaCEP")
class ClienteViaCepTests {
    private HttpServer servidor;
    private ClienteViaCep cliente;
    private final AtomicInteger chamadas = new AtomicInteger();
    private final AtomicInteger status = new AtomicInteger(200);
    private final AtomicReference<String> resposta = new AtomicReference<>("""
            {"cep":"65000-100","logradouro":"Rua do Sol","bairro":"Centro",
             "localidade":"São Luís","uf":"MA","ibge":"2111300"}
            """);

    @BeforeEach void preparar() throws Exception {
        servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        servidor.createContext("/ws/65000100/json/", exchange -> {
            chamadas.incrementAndGet();
            byte[] bytes = resposta.get().getBytes(StandardCharsets.UTF_8);
            try {
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(status.get(), bytes.length);
                exchange.getResponseBody().write(bytes);
            } finally { exchange.close(); }
        });
        servidor.start();
        cliente = new ClienteViaCep(URI.create("http://127.0.0.1:" + servidor.getAddress().getPort()));
    }

    @AfterEach void encerrar() { if (servidor != null) servidor.stop(0); }

    @Test @DisplayName("quando consulta o mesmo CEP com e sem hífen, então converte e reutiliza o cache")
    void consultaECache() {
        var endereco = cliente.buscar("65000-100");
        assertThat(endereco.cep()).isEqualTo("65000100");
        assertThat(endereco.logradouro()).isEqualTo("Rua do Sol");
        assertThat(endereco.bairro()).isEqualTo("Centro");
        assertThat(cliente.buscar("65000100")).isEqualTo(endereco);
        assertThat(chamadas.get()).isEqualTo(1);
    }

    @ParameterizedTest @ValueSource(strings = {"123", "123456789", "abcdefgh"})
    void rejeitaFormatoAntesDoHttp(String cep) {
        var erro = assertThrows(ResponseStatusException.class, () -> cliente.buscar(cep));
        assertThat(erro.getStatusCode().value()).isEqualTo(400);
        assertThat(chamadas.get()).isZero();
    }

    @ParameterizedTest @ValueSource(strings = {"{\"erro\":true}", "{\"erro\":\"true\"}"})
    void trataCepInexistente(String corpo) {
        resposta.set(corpo);
        var erro = assertThrows(ResponseStatusException.class, () -> cliente.buscar("65000100"));
        assertThat(erro.getStatusCode().value()).isEqualTo(404);
    }

    @ParameterizedTest @ValueSource(strings = {"{", "null", "{}", "[]"})
    void rejeitaRespostaInvalida(String corpo) {
        resposta.set(corpo);
        var erro = assertThrows(ResponseStatusException.class, () -> cliente.buscar("65000100"));
        assertThat(erro.getStatusCode().value()).isEqualTo(502);
    }

    @Test void naoArmazenaFalha() {
        status.set(503);
        var erro = assertThrows(ResponseStatusException.class, () -> cliente.buscar("65000100"));
        assertThat(erro.getStatusCode().value()).isEqualTo(503);
        status.set(200);
        assertThat(cliente.buscar("65000100").municipio()).isEqualTo("São Luís");
        assertThat(chamadas.get()).isEqualTo(2);
    }

    @Test void rejeitaCepDiferenteNaResposta() {
        resposta.set(resposta.get().replace("65000-100", "65000-101"));
        var erro = assertThrows(ResponseStatusException.class, () -> cliente.buscar("65000100"));
        assertThat(erro.getStatusCode().value()).isEqualTo(502);
    }
}
