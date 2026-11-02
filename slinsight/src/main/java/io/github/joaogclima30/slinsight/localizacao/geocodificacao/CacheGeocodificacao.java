package io.github.joaogclima30.slinsight.localizacao.geocodificacao;

import io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoRequest;
import io.github.joaogclima30.slinsight.localizacao.dto.EnderecoEncontradoResponse;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.function.LongSupplier;

@Component
public class CacheGeocodificacao {

    private static final int CAPACIDADE = 256;

    private static final long VALIDADE_NANOS =
            Duration.ofHours(1).toNanos();

    private final LongSupplier relogio;

    private final LinkedHashMap<Chave, Entrada> entradas =
            new LinkedHashMap<>(16, 0.75f, true);

    public CacheGeocodificacao() {
        this(System::nanoTime);
    }

    CacheGeocodificacao(LongSupplier relogio) {
        this.relogio = Objects.requireNonNull(relogio);
    }

    public synchronized Optional<List<EnderecoEncontradoResponse>> buscar(BuscaEnderecoRequest pesquisa) {
        Chave chave = chave(pesquisa);
        Entrada entrada = entradas.get(chave);

        if (entrada == null) {
            return Optional.empty();
        }

        if (expirou(entrada, relogio.getAsLong())) {
            entradas.remove(chave);
            return Optional.empty();
        }

        return Optional.of(entrada.resultados());
    }

    public synchronized void armazenar(BuscaEnderecoRequest pesquisa, List<EnderecoEncontradoResponse> resultados) {
        Chave chave = chave(pesquisa);

        List<EnderecoEncontradoResponse> copia = List.copyOf(resultados);

        long agora = relogio.getAsLong();

        entradas.entrySet().removeIf(item -> expirou(item.getValue(), agora));

        entradas.put(chave, new Entrada(copia, agora));

        if (entradas.size() > CAPACIDADE) {
            var iterator = entradas.keySet().iterator();
            iterator.next();
            iterator.remove();
        }
    }

    private boolean expirou(Entrada entrada, long agora) {
        return agora - entrada.criadoEm() >= VALIDADE_NANOS;
    }

    private Chave chave(BuscaEnderecoRequest pesquisa) {
        Objects.requireNonNull(pesquisa);

        return new Chave(normalizar(pesquisa.texto()), normalizar(pesquisa.municipio()));
    }

    private String normalizar(String valor) {return Objects.requireNonNull(valor).strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private record Chave(String texto, String municipio) {
    }

    private record Entrada(List<EnderecoEncontradoResponse> resultados, long criadoEm) {
    }
}