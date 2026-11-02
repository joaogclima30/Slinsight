package io.github.joaogclima30.slinsight.ocorrencia.mapa;

import io.github.joaogclima30.slinsight.categoria.model.Categoria;
import io.github.joaogclima30.slinsight.localizacao.model.Localizacao;
import io.github.joaogclima30.slinsight.ocorrencia.model.Ocorrencia;
import io.github.joaogclima30.slinsight.ocorrencia.model.StatusOcorrencia;
import io.github.joaogclima30.slinsight.ocorrencia.repository.OcorrenciaRepository;
import io.github.joaogclima30.slinsight.usuario.model.Usuario;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Transactional
@DisplayName("describe consulta interna das ocorrências do mapa")
class OcorrenciaMapaRepositoryTests {

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private OcorrenciaRepository repository;

    private Usuario autor;
    private Categoria categoria;

    @BeforeEach
    void preparar() {
        autor = new Usuario();
        autor.setNome("Autor do teste do mapa");
        autor.setEmail(UUID.randomUUID() + "@example.test");
        autor.setSenhaHash("hash-apenas-para-fixture");
        entityManager.persist(autor);

        categoria = new Categoria();
        categoria.setNome("Mapa " + UUID.randomUUID());
        entityManager.persist(categoria);
    }

    @Test
    @DisplayName("quando consulta uma área, então retorna somente pontos dentro dela")
    void deveFiltrarPelaArea() {
        criar("-10.005000", "-40.005000", StatusOcorrencia.ABERTA);

        // Fora por latitude.
        criar("-10.020000", "-40.005000", StatusOcorrencia.ABERTA);

        // Fora por longitude.
        criar("-10.005000", "-40.020000", StatusOcorrencia.ABERTA);

        entityManager.flush();
        entityManager.clear();

        var resultado = repository.buscarParaMapa(
                decimal("-10.010000"),
                decimal("-10.000000"),
                decimal("-40.010000"),
                decimal("-40.000000")
        );

        assertThat(resultado).hasSize(1);

        var ponto = resultado.getFirst();

        assertThat(ponto.getLatitude())
                .isEqualByComparingTo("-10.005000");

        assertThat(ponto.getLongitude())
                .isEqualByComparingTo("-40.005000");

        assertThat(ponto.getCategoriaId()).isEqualTo(categoria.getId());
        assertThat(ponto.getCategoriaNome()).isEqualTo(categoria.getNome());
        assertThat(ponto.getStatus()).isEqualTo(StatusOcorrencia.ABERTA);
    }

    @Test
    @DisplayName("quando o ponto está no limite da área, então também é incluído")
    void deveIncluirLimites() {
        criar("-10.010000", "-40.010000", StatusOcorrencia.ABERTA);
        criar("-10.000000", "-40.000000", StatusOcorrencia.EM_ANALISE);

        entityManager.flush();
        entityManager.clear();

        var resultado = repository.buscarParaMapa(
                decimal("-10.010000"),
                decimal("-10.000000"),
                decimal("-40.010000"),
                decimal("-40.000000")
        );

        assertThat(resultado).hasSize(2);

        assertThat(resultado)
                .extracting(ponto -> ponto.getStatus())
                .containsExactlyInAnyOrder(
                        StatusOcorrencia.ABERTA,
                        StatusOcorrencia.EM_ANALISE
                );
    }

    @Test
    @DisplayName("quando duas ocorrências têm os mesmos dados de mapa, então preserva ambas para a contagem")
    void naoDeveEliminarOcorrenciasIguais() {
        criar("-10.005000", "-40.005000", StatusOcorrencia.ABERTA);
        criar("-10.005000", "-40.005000", StatusOcorrencia.ABERTA);

        entityManager.flush();
        entityManager.clear();

        var resultado = repository.buscarParaMapa(
                decimal("-10.010000"),
                decimal("-10.000000"),
                decimal("-40.010000"),
                decimal("-40.000000")
        );

        assertThat(resultado).hasSize(2);
    }

    @Test
    @DisplayName("quando a localização não tem coordenadas, então não aparece no mapa")
    void deveIgnorarLocalizacaoSemCoordenadas() {
        criar(null, null, StatusOcorrencia.ABERTA);

        entityManager.flush();
        entityManager.clear();

        var resultado = repository.buscarParaMapa(
                decimal("-10.010000"),
                decimal("-10.000000"),
                decimal("-40.010000"),
                decimal("-40.000000")
        );

        assertThat(resultado).isEmpty();
    }

    private void criar(
            String latitude,
            String longitude,
            StatusOcorrencia status
    ) {
        var localizacao = new Localizacao();
        localizacao.setAutor(autor);
        localizacao.setCidade("Cidade de teste");
        localizacao.setUf("SP");
        localizacao.setLatitude(decimal(latitude));
        localizacao.setLongitude(decimal(longitude));
        entityManager.persist(localizacao);

        var ocorrencia = new Ocorrencia(
                null,
                "Ocorrência de teste",
                "Preparação da consulta do mapa",
                autor,
                categoria,
                localizacao,
                status,
                null,
                null
        );

        entityManager.persist(ocorrencia);
    }

    private BigDecimal decimal(String valor) {
        return valor == null ? null : new BigDecimal(valor);
    }
}