package io.github.joaogclima30.slinsight.localizacao.geocodificacao;

import com.sun.net.httpserver.HttpServer;
import io.github.joaogclima30.slinsight.config.GeocodificacaoProperties;
import io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoRequest;
import io.github.joaogclima30.slinsight.localizacao.geo.AreaAtendimento;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.web.server.ResponseStatusException;

import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

@DisplayName("describe cliente HTTP do provedor de endereços")
class ClienteNominatimTests {

    private static final String RESPOSTA_VALIDA = """
            [
              {
                "osm_type":"way",
                "osm_id":12345,
                "display_name":"Rua do Sol, São Luís",
                "lat":"-2.636265",
                "lon":"-44.272003",
                "campo_extra":true
              }
            ]
            """;

    private HttpServer servidor;
    private ExecutorService executor;
    private ClienteNominatim cliente;

    private final AtomicInteger status = new AtomicInteger(200);
    private final AtomicReference<String> corpo = new AtomicReference<>("[]");

    private final AtomicInteger chamadas = new AtomicInteger();
    private final AtomicInteger redirecionamentos = new AtomicInteger();

    private final AtomicReference<URI> uriRecebida = new AtomicReference<>();
    private final AtomicReference<String> agenteRecebido = new AtomicReference<>();
    private final AtomicReference<String> idiomaRecebido = new AtomicReference<>();

    @BeforeEach
    void preparar() throws Exception {
        servidor = HttpServer.create(
                new InetSocketAddress("127.0.0.1", 0),
                0
        );

        executor = Executors.newVirtualThreadPerTaskExecutor();
        servidor.setExecutor(executor);

        servidor.createContext("/search", exchange -> {
            chamadas.incrementAndGet();

            uriRecebida.set(exchange.getRequestURI());
            agenteRecebido.set(
                    exchange.getRequestHeaders().getFirst("User-Agent")
            );
            idiomaRecebido.set(
                    exchange.getRequestHeaders().getFirst("Accept-Language")
            );

            byte[] resposta = corpo.get()
                    .getBytes(StandardCharsets.UTF_8);

            try {
                exchange.getResponseHeaders().set(
                        "Content-Type",
                        "application/json; charset=UTF-8"
                );

                if (status.get() == 302) {
                    exchange.getResponseHeaders().set(
                            "Location",
                            "/destino"
                    );
                }

                exchange.sendResponseHeaders(status.get(), resposta.length);
                exchange.getResponseBody().write(resposta);
            } finally {
                exchange.close();
            }
        });

        servidor.createContext("/destino", exchange -> {
            redirecionamentos.incrementAndGet();

            try {
                byte[] resposta = "[]".getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(200, resposta.length);
                exchange.getResponseBody().write(resposta);
            } finally {
                exchange.close();
            }
        });

        servidor.start();

        var properties = new GeocodificacaoProperties();
        properties.setBaseUrl(URI.create(
                "http://127.0.0.1:" + servidor.getAddress().getPort()
        ));
        properties.setUserAgent("SLInsight-Testes/0.1");

        var relogio = new AtomicLong(0);

        cliente = new ClienteNominatim(
                properties,
                new AreaAtendimento(),
                new LimitadorGeocodificacao(relogio::get)
        );
    }

    @AfterEach
    void encerrar() throws InterruptedException {
        if (servidor != null) {
            servidor.stop(0);
        }

        if (executor != null) {
            executor.shutdownNow();
            executor.awaitTermination(5, TimeUnit.SECONDS);
        }
    }

    @Test
    @DisplayName("quando recebe resposta válida, então converte os dados e ignora campos extras")
    void deveConverterRespostaValida() {
        corpo.set(RESPOSTA_VALIDA);

        var resultado = cliente.buscar(pesquisa());

        assertThat(resultado).hasSize(1);

        var endereco = resultado.getFirst();

        assertThat(endereco.identificador()).isEqualTo("way:12345");
        assertThat(endereco.endereco()).isEqualTo("Rua do Sol, São Luís");

        assertThat(endereco.latitude())
                .isEqualByComparingTo("-2.636265");

        assertThat(endereco.longitude())
                .isEqualByComparingTo("-44.272003");

        assertThat(chamadas.get()).isEqualTo(1);
    }

    @Test
    @DisplayName("quando pesquisa, então envia identificação, filtros e texto codificado corretamente")
    void deveEnviarParametrosECabecalhos() {
        cliente.buscar(new BuscaEnderecoRequest(
                "Rua do Sol & Praça + Centro",
                "São Luís"
        ));

        var parametros = parametrosRecebidos();

        assertThat(parametros)
                .containsEntry(
                        "q",
                        "Rua do Sol & Praça + Centro, São Luís, Maranhão, Brasil"
                )
                .containsEntry("format", "jsonv2")
                .containsEntry("countrycodes", "br")
                .containsEntry("bounded", "1")
                .containsEntry("limit", "5")
                .containsEntry(
                        "viewbox",
                        "-44.4135926,-2.4033421,-44.0227282,-2.7992347"
                );

        assertThat(agenteRecebido.get()).isEqualTo("SLInsight-Testes/0.1");
        assertThat(idiomaRecebido.get()).isEqualTo("pt-BR");
    }

    @Test
    @DisplayName("quando o provedor não encontra endereços, então retorna lista vazia")
    void deveAceitarListaVazia() {
        corpo.set("[]");

        assertThat(cliente.buscar(pesquisa())).isEmpty();
    }

    @ParameterizedTest(
            name = "quando o provedor retorna {0}, então responde com indisponibilidade"
    )
    @ValueSource(ints = {429, 503})
    void deveTratarProvedorOcupado(int codigo) {
        status.set(codigo);

        var erro = assertThrows(
                ResponseStatusException.class,
                () -> cliente.buscar(pesquisa())
        );

        assertThat(erro.getStatusCode().value()).isEqualTo(503);
        assertThat(chamadas.get()).isEqualTo(1);
    }

    @ParameterizedTest(
            name = "quando o provedor retorna {0}, então responde com erro de integração"
    )
    @ValueSource(ints = {400, 500})
    void deveTratarOutrosErrosDoProvedor(int codigo) {
        status.set(codigo);

        var erro = assertThrows(
                ResponseStatusException.class,
                () -> cliente.buscar(pesquisa())
        );

        assertThat(erro.getStatusCode().value()).isEqualTo(502);
        assertThat(chamadas.get()).isEqualTo(1);
    }

    @ParameterizedTest(
            name = "quando os dados externos são inválidos, então retorna 502"
    )
    @MethodSource("respostasInvalidas")
    void deveRejeitarDadosInvalidos(String resposta) {
        corpo.set(resposta);

        var erro = assertThrows(
                ResponseStatusException.class,
                () -> cliente.buscar(pesquisa())
        );

        assertThat(erro.getStatusCode().value()).isEqualTo(502);
    }

    @Test
    @DisplayName("quando recebe redirecionamento, então não segue outro endereço")
    void naoDeveSeguirRedirecionamento() {
        status.set(302);

        var erro = assertThrows(
                ResponseStatusException.class,
                () -> cliente.buscar(pesquisa())
        );

        assertThat(erro.getStatusCode().value()).isEqualTo(502);
        assertThat(chamadas.get()).isEqualTo(1);
        assertThat(redirecionamentos.get()).isZero();
    }

    @Test
    @DisplayName("quando repete imediatamente a consulta, então bloqueia antes de chamar o provedor")
    void deveAplicarLimitadorAntesDaChamadaExterna() {
        cliente.buscar(pesquisa());

        var erro = assertThrows(
                ResponseStatusException.class,
                () -> cliente.buscar(pesquisa())
        );

        assertThat(erro.getStatusCode().value()).isEqualTo(429);
        assertThat(chamadas.get()).isEqualTo(1);
    }

    private BuscaEnderecoRequest pesquisa() {
        return new BuscaEnderecoRequest("Rua do Sol", "São Luís");
    }

    private Map<String, String> parametrosRecebidos() {
        return Arrays.stream(
                        uriRecebida.get().getRawQuery().split("&")
                )
                .map(parte -> parte.split("=", 2))
                .collect(Collectors.toMap(
                        partes -> URLDecoder.decode(
                                partes[0],
                                StandardCharsets.UTF_8
                        ),
                        partes -> URLDecoder.decode(
                                partes[1],
                                StandardCharsets.UTF_8
                        )
                ));
    }

    private static Stream<String> respostasInvalidas() {
        return Stream.of(
                "{",
                "{}",
                "[{}]",
                "null",
                RESPOSTA_VALIDA.replace(
                        "\"lat\":\"-2.636265\"",
                        "\"lat\":\"91\""
                ),
                RESPOSTA_VALIDA.replace(
                        "\"osm_type\":\"way\"",
                        "\"osm_type\":\"desconhecido\""
                )
        );
    }

    @Test
    @DisplayName("quando busca endereço com CEP, então envia rua, município e CEP separados sem consulta livre")
    void deveEnviarBuscaEstruturadaComCep() {
        corpo.set(RESPOSTA_VALIDA.replace("\"campo_extra\":true",
                "\"address\":{\"road\":\"Rua do Sol\",\"suburb\":\"Centro\",\"postcode\":\"65000-100\"}"));
        var pedido = new io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoDetalhadoRequest(
                "Rua do Sol", "15", "Centro", "São Luís", "65000100");
        var resultado = cliente.buscarPorEndereco(pedido);
        assertThat(parametrosRecebidos())
                .containsEntry("street", "15 Rua do Sol")
                .containsEntry("city", "São Luís")
                .containsEntry("addressdetails", "1")
                .containsEntry("countrycodes", "br")
                .doesNotContainKeys("q", "postalcode");
        assertThat(resultado.getFirst().componentes()).containsEntry("road", "Rua do Sol")
                .containsEntry("postcode", "65000-100");
        assertThat(chamadas.get()).isEqualTo(1);
    }
}