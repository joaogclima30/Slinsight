package io.github.joaogclima30.slinsight.localizacao.geocodificacao;

import io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoRequest;
import io.github.joaogclima30.slinsight.localizacao.dto.EnderecoEncontradoResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

@DisplayName("describe cache das pesquisas de endereço")
class CacheGeocodificacaoTests {

    private AtomicLong relogio;
    private CacheGeocodificacao cache;
    private BuscaEnderecoRequest pesquisa;

    @BeforeEach
    void preparar() {
        relogio = new AtomicLong(0);
        cache = new CacheGeocodificacao(relogio::get);
        pesquisa = new BuscaEnderecoRequest("Rua do Sol", "São Luís");
    }

    @Test
    @DisplayName("quando a pesquisa não foi armazenada, então retorna ausência")
    void deveRetornarAusencia() {
        assertThat(cache.buscar(pesquisa)).isEmpty();
    }

    @Test
    @DisplayName("quando variam caixa e espaços, então recupera a mesma pesquisa")
    void deveNormalizarTextoEMunicipio() {
        var esperado = resultados("original");

        cache.armazenar(pesquisa, esperado);

        var equivalente = new BuscaEnderecoRequest(
                "  RUA   DO   SOL  ",
                "  SÃO LUÍS  "
        );

        assertThat(cache.buscar(equivalente)).contains(esperado);
    }

    @Test
    @DisplayName("quando o município muda, então mantém pesquisas separadas")
    void deveSepararPorMunicipio() {
        var outraPesquisa = new BuscaEnderecoRequest(
                "Rua do Sol",
                "Raposa"
        );

        var saoLuis = resultados("resultado-sao-luis");

        var raposa = List.of(new EnderecoEncontradoResponse(
                "resultado-raposa",
                "Rua do Sol, Raposa",
                "Raposa",
                new BigDecimal("-2.444845"),
                new BigDecimal("-44.090421")
        ));

        cache.armazenar(pesquisa, saoLuis);

        assertThat(cache.buscar(outraPesquisa)).isEmpty();

        cache.armazenar(outraPesquisa, raposa);

        assertThat(cache.buscar(pesquisa)).contains(saoLuis);
        assertThat(cache.buscar(outraPesquisa)).contains(raposa);
    }

    @Test
    @DisplayName("quando a pesquisa não encontra endereços, então guarda a lista vazia")
    void deveGuardarResultadoVazio() {
        cache.armazenar(pesquisa, List.of());

        var encontrado = cache.buscar(pesquisa);

        assertThat(encontrado).isPresent();
        assertThat(encontrado.orElseThrow()).isEmpty();
    }

    @ParameterizedTest(
            name = "quando passaram {0} milissegundos, então o resultado expirou"
    )
    @ValueSource(longs = {3_600_000, 7_200_000})
    void deveExpirarAposUmaHora(long milissegundos) {
        cache.armazenar(pesquisa, resultados("original"));

        relogio.set(TimeUnit.MILLISECONDS.toNanos(milissegundos));

        assertThat(cache.buscar(pesquisa)).isEmpty();
    }

    @Test
    @DisplayName("quando acessa perto da expiração, então não renova a validade")
    void acessoNaoDeveRenovarValidade() {
        var esperado = resultados("original");
        cache.armazenar(pesquisa, esperado);

        relogio.set(TimeUnit.MILLISECONDS.toNanos(3_599_999));

        assertThat(cache.buscar(pesquisa)).contains(esperado);

        relogio.set(TimeUnit.HOURS.toNanos(1));

        assertThat(cache.buscar(pesquisa)).isEmpty();
    }

    @Test
    @DisplayName("quando alguém altera a lista original ou retornada, então protege os dados armazenados")
    void deveProtegerListaArmazenada() {
        var esperado = resultados("original");
        var listaOriginal = new ArrayList<>(esperado);

        cache.armazenar(pesquisa, listaOriginal);
        listaOriginal.clear();

        var armazenado = cache.buscar(pesquisa).orElseThrow();

        assertThat(armazenado).isEqualTo(esperado);

        assertThrows(
                UnsupportedOperationException.class,
                armazenado::clear
        );

        assertThat(cache.buscar(pesquisa)).contains(esperado);
    }

    @Test
    @DisplayName("quando ultrapassa 256 pesquisas, então remove a menos recentemente acessada")
    void deveRespeitarCapacidadeEOrdemDeAcesso() {
        for (int indice = 0; indice < 256; indice++) {
            cache.armazenar(
                    pesquisaNumero(indice),
                    resultados("resultado-" + indice)
            );
        }

        // A pesquisa zero passa a ser recentemente acessada.
        assertThat(cache.buscar(pesquisaNumero(0))).isPresent();

        cache.armazenar(
                pesquisaNumero(256),
                resultados("nova")
        );

        assertThat(cache.buscar(pesquisaNumero(1))).isEmpty();
        assertThat(cache.buscar(pesquisaNumero(0))).isPresent();
        assertThat(cache.buscar(pesquisaNumero(2))).isPresent();

        assertThat(cache.buscar(pesquisaNumero(256)))
                .contains(resultados("nova"));
    }

    @Test
    @DisplayName("quando armazena um novo resultado para a mesma pesquisa, então substitui e reinicia a validade")
    void deveSubstituirResultadoERenovarValidade() {
        cache.armazenar(pesquisa, resultados("antigo"));

        relogio.set(TimeUnit.MINUTES.toNanos(30));
        cache.armazenar(pesquisa, resultados("novo"));

        relogio.set(TimeUnit.MINUTES.toNanos(60));

        assertThat(cache.buscar(pesquisa))
                .contains(resultados("novo"));

        relogio.set(TimeUnit.MINUTES.toNanos(90));

        assertThat(cache.buscar(pesquisa)).isEmpty();
    }

    private BuscaEnderecoRequest pesquisaNumero(int numero) {
        return new BuscaEnderecoRequest(
                "Rua de teste " + numero,
                "São Luís"
        );
    }

    private List<EnderecoEncontradoResponse> resultados(String id) {
        return List.of(new EnderecoEncontradoResponse(
                id,
                "Rua do Sol, São Luís",
                "São Luís",
                new BigDecimal("-2.636265"),
                new BigDecimal("-44.272003")
        ));
    }
}