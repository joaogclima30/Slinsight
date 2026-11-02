package io.github.joaogclima30.slinsight.localizacao.geocodificacao;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.Objects;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.LongSupplier;
import java.util.function.Supplier;

@Component
public class LimitadorGeocodificacao {

    private static final long INTERVALO_NANOS =
            Duration.ofMillis(1100).toNanos();

    private final ReentrantLock execucao = new ReentrantLock();
    private final LongSupplier relogio;

    private boolean possuiConsultaAnterior;
    private long inicioUltimaConsulta;

    public LimitadorGeocodificacao() {
        this(System::nanoTime);
    }

    // Permite testar a passagem do tempo sem esperar de verdade.
    LimitadorGeocodificacao(LongSupplier relogio) {
        this.relogio = Objects.requireNonNull(relogio);
    }

    public <T> T executar(Supplier<T> consulta) {
        Objects.requireNonNull(consulta);

        if (!execucao.tryLock()) {
            throw limiteAtingido();
        }

        try {
            long agora = relogio.getAsLong();

            if (possuiConsultaAnterior
                    && agora - inicioUltimaConsulta < INTERVALO_NANOS) {

                throw limiteAtingido();
            }

            possuiConsultaAnterior = true;
            inicioUltimaConsulta = agora;

            return consulta.get();

        } finally {
            execucao.unlock();
        }
    }

    private ResponseStatusException limiteAtingido() {
        return new ResponseStatusException(
                HttpStatus.TOO_MANY_REQUESTS,
                "A busca de endereços está ocupada. Aguarde um instante e tente novamente."
        );
    }
}