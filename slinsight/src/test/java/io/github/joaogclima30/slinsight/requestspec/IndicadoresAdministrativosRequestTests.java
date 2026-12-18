package io.github.joaogclima30.slinsight.requestspec;

import io.github.joaogclima30.slinsight.suporte.RequestSpecSupport;
import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class IndicadoresAdministrativosRequestTests extends RequestSpecSupport {
    private static final String ROTA = "/ocorrencias/administracao/pontos";

    @Test
    void restringePontosEIncluiTodosOsRegistrosDoPeriodo() {
        long adminId = usuario("admin@example.com", "ADMIN");
        usuario("autor@example.com", "CIDADAO");
        var admin = login("admin@example.com");
        var autor = login("autor@example.com");
        long categoriaId = categoria(admin);
        long localizacaoId = localizacao(autor);
        for (int indice = 0; indice < 11; indice++) {
            ocorrencia(autor, categoriaId, localizacaoId);
        }
        db.update("update ocorrencias set criado_em='2026-12-01T03:00:00Z'");
        long excluida = ocorrencia(autor, categoriaId, localizacaoId);
        db.update("update ocorrencias set criado_em='2026-12-02T03:00:00Z' where id=?", excluida);
        var rota = ROTA + "?inicio=2026-12-01&fim=2026-12-01";
        var resposta = esperar(admin.enviar("GET", rota, null), 200);
        var pontos = JSON.readValue(resposta.body(), java.util.List.class);
        assertThat(pontos).hasSize(11);
        assertThat(((Map<?, ?>) pontos.getFirst()).containsKey("ocorrenciaId")).isTrue();
        esperar(autor.enviar("GET", rota, null), 403);
        esperar(anonimo().enviar("GET", rota, null), 401);
        esperar(admin.enviar("GET", ROTA + "?inicio=2026-12-02&fim=2026-12-01", null), 400);
        esperar(admin.enviar("GET", ROTA, null), 400);
        db.update("update usuarios set perfil='CIDADAO' where id=?", adminId);
        esperar(admin.enviar("GET", rota, null), 403);
    }

    @Test
    void incluiDiaFinalCompletoNoHorarioDeBrasilia() {
        usuario("admin@example.com", "ADMIN");
        usuario("autor@example.com", "CIDADAO");
        var admin = login("admin@example.com");
        var autor = login("autor@example.com");
        long categoriaId = categoria(admin);
        long localizacaoId = localizacao(autor);
        long anterior = ocorrencia(autor, categoriaId, localizacaoId);
        long primeira = ocorrencia(autor, categoriaId, localizacaoId);
        long ultima = ocorrencia(autor, categoriaId, localizacaoId);
        long posterior = ocorrencia(autor, categoriaId, localizacaoId);
        db.update("update ocorrencias set criado_em='2026-12-01T02:59:59.999999Z' where id=?", anterior);
        db.update("update ocorrencias set criado_em='2026-12-01T03:00:00Z' where id=?", primeira);
        db.update("update ocorrencias set criado_em='2026-12-02T02:59:59.999999Z' where id=?", ultima);
        db.update("update ocorrencias set criado_em='2026-12-02T03:00:00Z' where id=?", posterior);

        var resposta = esperar(admin.enviar("GET", ROTA + "?inicio=2026-12-01&fim=2026-12-01", null), 200);
        var pontos = JSON.readValue(resposta.body(), java.util.List.class);
        assertThat(pontos).hasSize(2);
        assertThat(((Number) ((Map<?, ?>) pontos.getFirst()).get("ocorrenciaId")).longValue()).isEqualTo(primeira);
        assertThat(((Number) ((Map<?, ?>) pontos.getLast()).get("ocorrenciaId")).longValue()).isEqualTo(ultima);
        var ponto = (Map<?, ?>) pontos.getFirst();
        assertThat(ponto.keySet()).hasSize(8);
        assertThat(java.time.Instant.parse((String) ponto.get("criadoEm")))
                .isEqualTo(java.time.Instant.parse("2026-12-01T03:00:00Z"));
        assertThat(ponto.get("cidade")).isEqualTo("São Luís");
        assertThat(ponto.get("status")).isEqualTo("ABERTA");
        assertThat(((Number) ponto.get("categoriaId")).longValue()).isEqualTo(categoriaId);
        assertThat(((Number) ponto.get("latitude")).doubleValue()).isEqualTo(-2.636265);
        assertThat(((Number) ponto.get("longitude")).doubleValue()).isEqualTo(-44.272003);

        var vazio = esperar(admin.enviar("GET", ROTA + "?inicio=2026-12-03&fim=2026-12-03", null), 200);
        assertThat(JSON.readValue(vazio.body(), java.util.List.class)).isEmpty();
    }

    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.ValueSource(strings = {
            "inicio=0000-01-01&fim=2026-12-01",
            "inicio=2026-12-02&fim=2026-12-01",
            "inicio=2026-12-01&fim=9999-12-31",
            "inicio=2026-13-01&fim=2026-12-01",
            "inicio=2026-12-01"
    })
    void rejeitaPeriodoInvalido(String parametros) {
        usuario("admin@example.com", "ADMIN");
        var admin = login("admin@example.com");
        esperar(admin.enviar("GET", ROTA + "?" + parametros, null), 400);
    }
}
