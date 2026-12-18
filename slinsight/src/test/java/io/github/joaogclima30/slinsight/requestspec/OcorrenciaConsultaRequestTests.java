package io.github.joaogclima30.slinsight.requestspec;

import io.github.joaogclima30.slinsight.suporte.RequestSpecSupport;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("describe consultas com filtros e paginação")
class OcorrenciaConsultaRequestTests extends RequestSpecSupport {
    Cliente admin, autor;
    long autorId, cat, outraCat, primeira, segunda, terceira;
    @BeforeEach void preparar() {
        usuario("admin@example.com", "ADMIN"); autorId = usuario("autor@example.com", "CIDADAO");
        usuario("outro@example.com", "CIDADAO");
        admin = login("admin@example.com"); autor = login("autor@example.com"); var outro = login("outro@example.com");
        cat = categoria(admin);
        outraCat = id(esperar(admin.enviar("POST", "/categorias/criar", Map.of("nome", "Buracos")), 201));
        long local = localizacao(autor);
        primeira = ocorrencia(autor, cat, local); segunda = ocorrencia(autor, outraCat, local);
        terceira = ocorrencia(outro, cat, localizacao(outro));
        esperar(admin.enviar("PATCH", "/ocorrencias/" + primeira + "/status", Map.of("status", "EM_ANALISE")), 200);
    }

    @Test @DisplayName("it quando combina usuário, categoria e status, então aplica os filtros com AND")
    void filtrosCombinados() {
        var r = esperar(admin.enviar("GET", "/ocorrencias/listar?usuarioId=" + autorId + "&categoriaId=" + cat + "&status=EM_ANALISE", null), 200);
        assertThat(total(r)).isEqualTo(1);
        assertThat(ids(r)).containsExactly(primeira);
    }

    @Test @DisplayName("it quando filtros não encontram registros, então retorna 200 com página vazia")
    void semResultado() {
        var r = esperar(admin.enviar("GET", "/ocorrencias/listar?categoriaId=" + outraCat + "&status=RESOLVIDA", null), 200);
        assertThat(total(r)).isZero(); assertThat(ids(r)).isEmpty();
    }

    @Test @DisplayName("it quando navega páginas com datas iguais, então mantém ordem estável sem repetir nem perder registros")
    void paginacaoEstavel() {
        db.update("update ocorrencias set criado_em='2026-01-01T00:00:00Z'");
        var a = esperar(admin.enviar("GET", "/ocorrencias/listar?page=0&size=2", null), 200);
        var b = esperar(admin.enviar("GET", "/ocorrencias/listar?page=1&size=2", null), 200);
        assertThat(ids(a)).containsExactly(terceira, segunda); assertThat(ids(b)).containsExactly(primeira);
        assertThat(total(a)).isEqualTo(3); assertThat(total(b)).isEqualTo(3);
    }

    @ParameterizedTest(name = "quando consulta com {0}, então retorna 400")
    @ValueSource(strings = {"page=-1", "size=0", "size=-1", "size=101", "usuarioId=0", "usuarioId=-1", "categoriaId=0", "status=INEXISTENTE"})
    void parametrosInvalidos(String parametro) {
        esperar(admin.enviar("GET", "/ocorrencias/listar?" + parametro, null), 400);
        assertThat(contar("ocorrencias")).isEqualTo(3);
    }

    @ParameterizedTest(name = "quando size={0}, então aceita dentro do limite de cem")
    @ValueSource(ints = {1, 100})
    void tamanhosValidos(int tamanho) {
        var r = esperar(admin.enviar("GET", "/ocorrencias/listar?size=" + tamanho, null), 200);
        assertThat(((Number) objeto(r).get("tamanho")).intValue()).isEqualTo(tamanho);
    }

    @ParameterizedTest(name = "quando histórico recebe {0}, então retorna 400")
    @ValueSource(strings = {"page=-1", "size=0", "size=-1", "size=101"})
    void paginacaoHistoricoInvalida(String parametro) {
        esperar(autor.enviar("GET", "/ocorrencias/" + primeira + "/historico?" + parametro, null), 400);
    }

    @Test @DisplayName("it quando autor consulta histórico, então retorna criação antes da mudança de status")
    void historicoOrdenado() {
        var r = esperar(autor.enviar("GET", "/ocorrencias/" + primeira + "/historico", null), 200);
        @SuppressWarnings("unchecked") var registros = (List<Map<String,Object>>) objeto(r).get("content");
        assertThat(registros).extracting(h -> h.get("statusNovo")).containsExactly("ABERTA", "EM_ANALISE");
    }

    @Test
    void buscaTituloSemAcentosCombinaStatusEAutorAntesDePaginar() {
        db.update("update ocorrencias set titulo='Lâmpada apagada na rua' where id=?", primeira);
        db.update("update ocorrencias set titulo='LAMPADA acesa na praça' where id=?", segunda);
        db.update("update ocorrencias set titulo='Lâmpada de outro autor' where id=?", terceira);
        var minhas = esperar(autor.enviar("GET", busca(" LAMPADA "), null), 200);
        assertThat(total(minhas)).isEqualTo(2);
        assertThat(ids(minhas)).containsExactly(segunda, primeira);
        var analise = esperar(autor.enviar("GET", busca("lâmpada") + "&status=EM_ANALISE", null), 200);
        assertThat(ids(analise)).containsExactly(primeira);
        assertThat(total(esperar(admin.enviar("GET", busca("lampada"), null), 200))).isEqualTo(3);
    }

    @Test
    void buscaProtocoloExatoComOuSemCerquilhaETituloNumerico() {
        assertThat(ids(esperar(autor.enviar("GET", busca("#" + primeira), null), 200))).containsExactly(primeira);
        assertThat(ids(esperar(autor.enviar("GET", busca(String.valueOf(primeira)), null), 200))).containsExactly(primeira);
        assertThat(total(esperar(autor.enviar("GET", busca("#" + primeira) + "&status=RESOLVIDA", null), 200))).isZero();
        db.update("update ocorrencias set titulo='Reparo na rua 1900' where id=?", segunda);
        assertThat(ids(esperar(autor.enviar("GET", busca("1900"), null), 200))).containsExactly(segunda);
        assertThat(total(esperar(autor.enviar("GET", busca("#999999999999999999999999999"), null), 200))).isZero();
    }

    @Test
    void caracteresEspeciaisSaoLiteraisENaoExpandemABusca() {
        db.update("update ocorrencias set titulo=? where id=?", "Serviço 100%_! urgente", primeira);
        assertThat(ids(esperar(autor.enviar("GET", busca("%_!"), null), 200))).containsExactly(primeira);
        assertThat(total(esperar(autor.enviar("GET", busca("' OR 1=1 --"), null), 200))).isZero();
        db.update("update ocorrencias set titulo=? where id=?", "Iluminação em Unicode decomposto", primeira);
        assertThat(ids(esperar(autor.enviar("GET", busca("iluminacao"), null), 200))).containsExactly(primeira);
    }

    @Test
    void buscaNaoRevelaTituloOuProtocoloDeOutroCidadao() {
        db.update("update ocorrencias set titulo='Exclusivo de outro autor' where id=?", terceira);
        assertThat(total(esperar(autor.enviar("GET", busca("Exclusivo"), null), 200))).isZero();
        assertThat(total(esperar(autor.enviar("GET", busca("#" + terceira), null), 200))).isZero();
        long outroId = db.queryForObject("select usuario_id from ocorrencias where id=?", Long.class, terceira);
        esperar(autor.enviar("GET", busca("#" + terceira) + "&usuarioId=" + outroId, null), 403);
        assertThat(total(esperar(admin.enviar("GET", busca("#" + terceira) + "&usuarioId=" + autorId, null), 200))).isZero();
        esperar(anonimo().enviar("GET", busca("Poste"), null), 401);
    }

    @Test
    void paginacaoConsideraTodosOsResultadosDaBusca() {
        long local = localizacao(autor);
        for (int indice = 0; indice < 12; indice++) {
            long criada = ocorrencia(autor, cat, local);
            db.update("update ocorrencias set titulo='Fila iluminação', criado_em='2026-01-01T12:00:00Z' where id=?", criada);
        }
        var a = esperar(autor.enviar("GET", busca("fila ILUMINACAO") + "&status=ABERTA&page=0&size=10", null), 200);
        var b = esperar(autor.enviar("GET", busca("fila ILUMINACAO") + "&status=ABERTA&page=1&size=10", null), 200);
        assertThat(total(a)).isEqualTo(12);
        assertThat(total(b)).isEqualTo(12);
        assertThat(ids(a)).hasSize(10);
        assertThat(ids(b)).hasSize(2).doesNotContainAnyElementsOf(ids(a));
    }

    @Test
    void buscaEmBrancoNaoFiltraETextoLongoERetornadoComoErroDeValidacao() {
        assertThat(total(esperar(autor.enviar("GET", busca("   "), null), 200))).isEqualTo(2);
        esperar(autor.enviar("GET", busca("a".repeat(201)), null), 400);
        assertThat(contar("ocorrencias")).isEqualTo(3);
    }

    private String busca(String termo) {
        return "/ocorrencias/listar?busca=" + java.net.URLEncoder.encode(termo, java.nio.charset.StandardCharsets.UTF_8);
    }

    private long total(java.net.http.HttpResponse<String> r) { return ((Number) objeto(r).get("totalElementos")).longValue(); }
    @SuppressWarnings("unchecked")
    private List<Long> ids(java.net.http.HttpResponse<String> r) {
        return ((List<Map<String,Object>>) objeto(r).get("content")).stream().map(m -> ((Number)m.get("id")).longValue()).toList();
    }
}
