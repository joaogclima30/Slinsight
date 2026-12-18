package io.github.joaogclima30.slinsight.ocorrencia.mapa;

import io.github.joaogclima30.slinsight.categoria.model.Categoria;
import io.github.joaogclima30.slinsight.localizacao.model.Localizacao;
import io.github.joaogclima30.slinsight.ocorrencia.dto.AreaMapaRequest;
import io.github.joaogclima30.slinsight.ocorrencia.model.Ocorrencia;
import io.github.joaogclima30.slinsight.ocorrencia.model.StatusOcorrencia;
import io.github.joaogclima30.slinsight.ocorrencia.service.OcorrenciaMapaService;
import io.github.joaogclima30.slinsight.usuario.model.Usuario;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import io.github.joaogclima30.slinsight.localizacao.geo.AreaAtendimento;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
@Transactional
@DisplayName("describe consulta regional com banco real")
class OcorrenciaMapaServiceTests {

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private OcorrenciaMapaService service;

    @Autowired
    private UserDetailsService userDetailsService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private AreaAtendimento areaAtendimento;

    private Usuario autor;
    private Categoria categoria;

    private final GradeGeografica.Celula celula =
            GradeGeografica.localizar(-2.636265, -44.272003);

    @BeforeEach
    void preparar() {
        String senha = "SenhaDeTeste123!";

        autor = new Usuario();
        autor.setNome("Autor do mapa");
        autor.setEmail(UUID.randomUUID() + "@example.test");
        autor.setSenhaHash(passwordEncoder.encode(senha));
        entityManager.persist(autor);

        categoria = new Categoria();
        categoria.setNome("Mapa " + UUID.randomUUID());
        entityManager.persist(categoria);

        entityManager.flush();

        // Autentica com consulta real ao usuário e conferência da senha.
        var provider = new DaoAuthenticationProvider(userDetailsService);
        provider.setPasswordEncoder(passwordEncoder);

        var autenticacao = provider.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(
                        autor.getEmail(),
                        senha
                )
        );

        var contexto = SecurityContextHolder.createEmptyContext();
        contexto.setAuthentication(autenticacao);
        SecurityContextHolder.setContext(contexto);
    }

    @AfterEach
    void limparAutenticacao() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("quando move a área dentro da mesma célula, então mantém a contagem completa")
    void devePreservarContagemDaCelulaInteira() {
        criar(
                celula.latitudeCentro() - 0.0015,
                celula.longitudeCentro() - 0.0015
        );

        criar(
                celula.latitudeCentro() + 0.0015,
                celula.longitudeCentro() + 0.0015
        );

        entityManager.flush();
        entityManager.clear();

        var nordeste = area(
                celula.latitudeCentro() + 0.0014,
                celula.latitudeCentro() + 0.0016,
                celula.longitudeCentro() + 0.0014,
                celula.longitudeCentro() + 0.0016
        );

        var sudoeste = area(
                celula.latitudeCentro() - 0.0016,
                celula.latitudeCentro() - 0.0014,
                celula.longitudeCentro() - 0.0016,
                celula.longitudeCentro() - 0.0014
        );

        var primeiro = service.consultar(nordeste);
        var segundo = service.consultar(sudoeste);

        assertThat(primeiro).hasSize(1);
        assertThat(primeiro.getFirst().quantidade()).isEqualTo(2);
        assertThat(primeiro.getFirst().regiaoId())
                .isEqualTo(celula.regiaoId());

        assertThat(primeiro.getFirst().latitudeCentro())
                .isEqualTo(celula.latitudeCentro());

        assertThat(primeiro.getFirst().longitudeCentro())
                .isEqualTo(celula.longitudeCentro());

        assertThat(segundo).isEqualTo(primeiro);
    }

    @Test
    @DisplayName("quando a expansão alcança uma célula fora da tela, então exclui seu grupo")
    void deveExcluirGrupoExtraDaExpansao() {
        criar(
                celula.latitudeCentro(),
                celula.longitudeCentro()
        );

        var vizinha = GradeGeografica.localizar(
                celula.latitudeCentro() + 0.0045,
                celula.longitudeCentro()
        );

        // Ponto próximo da borda sul da célula vizinha.
        double latitudeExtra = vizinha.latitudeMinima() + 0.00001;

        criar(latitudeExtra, celula.longitudeCentro());

        var area = area(
                celula.latitudeCentro() - 0.0001,
                celula.latitudeCentro() + 0.0001,
                celula.longitudeCentro() - 0.0001,
                celula.longitudeCentro() + 0.0001
        );

        var limites = GradeGeografica.expandirArea(area);

        // Confirma que o ponto extra será alcançado pela consulta.
        assertThat(BigDecimal.valueOf(latitudeExtra))
                .isBetween(
                        limites.latitudeMinima(),
                        limites.latitudeMaxima()
                );

        assertThat(areaAtendimento.contem(latitudeExtra, celula.longitudeCentro())).isTrue();

        assertThat(vizinha.intersecta(area)).isFalse();

        entityManager.flush();
        entityManager.clear();

        var resultado = service.consultar(area);

        assertThat(resultado).hasSize(1);
        assertThat(resultado.getFirst().regiaoId())
                .isEqualTo(celula.regiaoId());
        assertThat(resultado.getFirst().quantidade()).isEqualTo(1);
    }

    @ParameterizedTest(name = "quando a área é inválida, então retorna 400")
    @CsvSource({
            "-91, -10, -40, -39",
            "-10, -11, -40, -39",
            "-11, -10, -181, -39",
            "-11, -10, -39, -40"
    })
    void deveRejeitarAreaInvalida(
            double latitudeMin,
            double latitudeMax,
            double longitudeMin,
            double longitudeMax
    ) {
        var erro = assertThrows(
                ResponseStatusException.class,
                () -> service.consultar(area(
                        latitudeMin,
                        latitudeMax,
                        longitudeMin,
                        longitudeMax
                ))
        );

        assertThat(erro.getStatusCode().value()).isEqualTo(400);
    }

    @Test
    @DisplayName("quando a área está ausente, então retorna 400")
    void deveRejeitarAreaAusente() {
        var erro = assertThrows(
                ResponseStatusException.class,
                () -> service.consultar(null)
        );

        assertThat(erro.getStatusCode().value()).isEqualTo(400);
    }

    @Test
    @DisplayName("quando não está autenticado, então retorna 401")
    void deveExigirAutenticacao() {
        SecurityContextHolder.clearContext();

        var erro = assertThrows(
                ResponseStatusException.class,
                () -> service.consultar(area(
                        -10.01, -10.00,
                        -40.01, -40.00
                ))
        );

        assertThat(erro.getStatusCode().value()).isEqualTo(401);
    }

    private void criar(double latitude, double longitude) {
        var localizacao = new Localizacao();
        localizacao.setAutor(autor);
        localizacao.setCidade("São Luís");
        localizacao.setUf("MA");
        localizacao.setLatitude(BigDecimal.valueOf(latitude));
        localizacao.setLongitude(BigDecimal.valueOf(longitude));
        entityManager.persist(localizacao);

        entityManager.persist(new Ocorrencia(
                null,
                "Ocorrência do mapa",
                "Preparação do teste regional",
                autor,
                categoria,
                localizacao,
                StatusOcorrencia.ABERTA,
                null,
                null
        ));
    }

    private AreaMapaRequest area(
            double latitudeMin,
            double latitudeMax,
            double longitudeMin,
            double longitudeMax
    ) {
        return new AreaMapaRequest(
                BigDecimal.valueOf(latitudeMin),
                BigDecimal.valueOf(latitudeMax),
                BigDecimal.valueOf(longitudeMin),
                BigDecimal.valueOf(longitudeMax)
        );
    }

    @Test
    @DisplayName("quando a consulta alcança registros internos e externos, então conta somente os internos")
    void deveIgnorarRegistroExternoNaContagem() {
        criar(
                celula.latitudeCentro(),
                celula.longitudeCentro()
        );

        // Ponto externo próximo a Alcântara, verificado no GeoJSON.
        criar(-2.408000, -44.416000);

        entityManager.flush();
        entityManager.clear();

        // A área inclui os dois pontos.
        var resultado = service.consultar(area(
                -2.70, -2.30,
                -44.50, -44.00
        )).stream()
                .filter(grupo -> categoria.getId().equals(grupo.categoriaId()))
                .toList();

        assertThat(resultado).hasSize(1);

        var grupo = resultado.getFirst();

        assertThat(grupo.regiaoId()).isEqualTo(celula.regiaoId());
        assertThat(grupo.categoriaId()).isEqualTo(categoria.getId());
        assertThat(grupo.quantidade()).isEqualTo(1);
    }

    @Test
    @DisplayName("quando só existem registros externos na área, então retorna lista vazia")
    void deveRetornarVazioParaRegistrosExternos() {
        // O auxiliar informa cidade São Luís, mas o ponto é externo.
        criar(-2.408000, -44.416000);

        entityManager.flush();
        entityManager.clear();

        var resultado = service.consultar(area(
                -2.409, -2.407,
                -44.417, -44.415
        ));

        assertThat(resultado).isEmpty();

        // A consulta não deve apagar o registro antigo.
        Long quantidade = entityManager.createQuery(
                        """
                        select count(o)
                        from Ocorrencia o
                        where o.categoria.id = :categoriaId
                        """,
                        Long.class
                )
                .setParameter("categoriaId", categoria.getId())
                .getSingleResult();

        assertThat(quantidade).isEqualTo(1L);
    }

    @Test
    @DisplayName("quando um ponto está dentro do retângulo mas fora dos municípios, então não aparece")
    void deveManterValidacaoDoContornoExato() {
        double latitude = -2.410000;
        double longitude = -44.400000;

        var limites = areaAtendimento.limites();

        assertThat(BigDecimal.valueOf(latitude))
                .isBetween(
                        limites.latitudeMinima(),
                        limites.latitudeMaxima()
                );

        assertThat(BigDecimal.valueOf(longitude))
                .isBetween(
                        limites.longitudeMinima(),
                        limites.longitudeMaxima()
                );

        assertThat(areaAtendimento.contem(latitude, longitude))
                .isFalse();

        // Registro antigo preparado diretamente no banco.
        criar(latitude, longitude);

        entityManager.flush();
        entityManager.clear();

        var resultado = service.consultar(area(
                -2.411, -2.409,
                -44.401, -44.399
        ));

        assertThat(resultado).isEmpty();
    }

    @Test
    @DisplayName("quando consulta uma área distante da cobertura, então retorna lista vazia")
    void deveRetornarVazioParaAreaDistante() {
        criar(
                celula.latitudeCentro(),
                celula.longitudeCentro()
        );

        entityManager.flush();
        entityManager.clear();

        var resultado = service.consultar(area(
                -23.60, -23.50,
                -46.70, -46.60
        ));

        assertThat(resultado).isEmpty();
    }

    @Test
    @DisplayName("quando solicita uma área maior que a cobertura, então mantém as contagens internas")
    void devePermitirVisualizarTodaCobertura() {
        criar(
                celula.latitudeCentro() - 0.0015,
                celula.longitudeCentro() - 0.0015
        );

        criar(
                celula.latitudeCentro() + 0.0015,
                celula.longitudeCentro() + 0.0015
        );

        entityManager.flush();
        entityManager.clear();

        var resultado = service.consultar(area(
                -90, 90,
                -180, 180
        )).stream()
                .filter(grupo -> categoria.getId().equals(grupo.categoriaId()))
                .toList();

        assertThat(resultado).hasSize(1);
        assertThat(resultado.getFirst().regiaoId())
                .isEqualTo(celula.regiaoId());
        assertThat(resultado.getFirst().quantidade()).isEqualTo(2);
    }
}