package io.github.joaogclima30.slinsight.localizacao.geocodificacao;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.web.server.ResponseStatusException;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("describe limite das consultas externas de endereço")
class LimitadorGeocodificacaoTests {

    @Test
    @DisplayName("quando recebe a primeira consulta, então executa e retorna o resultado")
    void devePermitirPrimeiraConsulta() {
        var relogio = new AtomicLong(0);
        var limitador = new LimitadorGeocodificacao(relogio::get);

        String resultado = limitador.executar(() -> "Endereço encontrado");

        assertEquals("Endereço encontrado", resultado);
    }

    @ParameterizedTest(
            name = "quando passaram apenas {0} milissegundos, então rejeita sem executar"
    )
    @ValueSource(longs = {0, 1000, 1099})
    void deveRejeitarAntesDoIntervalo(long milissegundos) {
        var relogio = new AtomicLong(0);
        var consultas = new AtomicInteger(0);
        var limitador = new LimitadorGeocodificacao(relogio::get);

        limitador.executar(consultas::incrementAndGet);

        relogio.set(TimeUnit.MILLISECONDS.toNanos(milissegundos));

        var erro = assertThrows(
                ResponseStatusException.class,
                () -> limitador.executar(consultas::incrementAndGet)
        );

        assertEquals(429, erro.getStatusCode().value());
        assertEquals(1, consultas.get());
    }

    @Test
    @DisplayName("quando completa 1100 milissegundos, então permite outra consulta")
    void devePermitirAoCompletarIntervalo() {
        var relogio = new AtomicLong(0);
        var consultas = new AtomicInteger(0);
        var limitador = new LimitadorGeocodificacao(relogio::get);

        limitador.executar(consultas::incrementAndGet);

        relogio.set(TimeUnit.MILLISECONDS.toNanos(1100));

        int resultado = limitador.executar(
                consultas::incrementAndGet
        );

        assertEquals(2, resultado);
        assertEquals(2, consultas.get());
    }

    @Test
    @DisplayName("quando a consulta falha, então mantém o intervalo e libera o bloqueio")
    void falhaDeveConsumirIntervaloELiberarBloqueio() throws Exception {
        var relogio = new AtomicLong(0);
        var limitador = new LimitadorGeocodificacao(relogio::get);

        var falha = new IllegalStateException("Serviço externo indisponível");

        var recebida = assertThrows(
                IllegalStateException.class,
                () -> limitador.executar(() -> {
                    throw falha;
                })
        );

        assertSame(falha, recebida);

        var erro = assertThrows(
                ResponseStatusException.class,
                () -> limitador.executar(() -> "Não deve executar")
        );

        assertEquals(429, erro.getStatusCode().value());

        relogio.set(TimeUnit.MILLISECONDS.toNanos(1100));

        // Outra thread verifica que o bloqueio realmente foi liberado.
        try (var executor = Executors.newSingleThreadExecutor()) {
            var resultado = executor.submit(
                    () -> limitador.executar(() -> "Recuperado")
            );

            assertEquals(
                    "Recuperado",
                    resultado.get(5, TimeUnit.SECONDS)
            );
        }
    }

    @Test
    @DisplayName("quando outra consulta ainda está em execução, então rejeita mesmo após o intervalo")
    void deveImpedirConsultasSimultaneas() throws Exception {
        var relogio = new AtomicLong(0);
        var consultas = new AtomicInteger(0);
        var iniciou = new CountDownLatch(1);
        var liberar = new CountDownLatch(1);

        var limitador = new LimitadorGeocodificacao(relogio::get);

        try (var executor = Executors.newSingleThreadExecutor()) {
            var primeira = executor.submit(
                    () -> limitador.executar(() -> {
                        consultas.incrementAndGet();
                        iniciou.countDown();

                        try {
                            if (!liberar.await(5, TimeUnit.SECONDS)) {
                                throw new IllegalStateException(
                                        "A consulta de teste não foi liberada"
                                );
                            }
                        } catch (InterruptedException exception) {
                            Thread.currentThread().interrupt();
                            throw new IllegalStateException(exception);
                        }

                        return "Primeira consulta";
                    })
            );

            try {
                assertTrue(iniciou.await(3, TimeUnit.SECONDS));

                // O intervalo já passou, mas a primeira ainda está executando.
                relogio.set(TimeUnit.SECONDS.toNanos(5));

                var erro = assertThrows(
                        ResponseStatusException.class,
                        () -> limitador.executar(
                                consultas::incrementAndGet
                        )
                );

                assertEquals(429, erro.getStatusCode().value());
                assertEquals(1, consultas.get());

            } finally {
                liberar.countDown();
            }

            assertEquals(
                    "Primeira consulta",
                    primeira.get(5, TimeUnit.SECONDS)
            );

            assertEquals(
                    "Próxima consulta",
                    limitador.executar(() -> "Próxima consulta")
            );
        }
    }
}