package io.github.joaogclima30.slinsight.requestspec;

import io.github.joaogclima30.slinsight.suporte.RequestSpecSupport;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AdministracaoUsuarioRequestTests extends RequestSpecSupport {
    private static final String BUSCA = "/usuarios/administracao/buscar";
    private static final String EMAIL = "cidadao@example.com";

    private long adminId;
    private long cidadaoId;
    private Cliente admin;
    private Cliente cidadao;

    @BeforeEach
    void preparar() {
        adminId = usuario("admin@example.com", "ADMIN");
        cidadaoId = usuario(EMAIL, "CIDADAO");
        admin = login("admin@example.com");
        cidadao = login(EMAIL);
    }

    @Test
    void localizaPorEmailExatoEPromoveNaSessaoExistente() {
        var resposta = esperar(admin.enviar("POST", BUSCA, Map.of("email", "CIDADAO@example.com")), 200);
        assertThat(id(resposta)).isEqualTo(cidadaoId);
        assertThat(objeto(resposta))
                .containsOnlyKeys("id", "nome", "email", "ativo", "perfil")
                .containsEntry("email", EMAIL)
                .containsEntry("perfil", "CIDADAO")
                .containsEntry("ativo", true);

        var rota = rotaPromocao(cidadaoId);
        assertThat(objeto(esperar(admin.enviar("PATCH", rota, null), 200))).containsEntry("perfil", "ADMIN");
        esperar(admin.enviar("PATCH", rota, null), 200);

        assertThat(objeto(esperar(cidadao.enviar("GET", "/usuarios/me", null), 200)))
                .containsEntry("perfil", "ADMIN");
        assertThat(categoria(cidadao)).isPositive();
    }

    @Test
    void bloqueiaCidadaoEAdministradorRebaixado() {
        esperar(cidadao.enviar("POST", BUSCA, Map.of("email", EMAIL)), 403);
        esperar(cidadao.enviar("PATCH", rotaPromocao(cidadaoId), null), 403);

        db.update("update usuarios set perfil='CIDADAO' where id=?", adminId);
        esperar(admin.enviar("POST", BUSCA, Map.of("email", EMAIL)), 403);
        esperar(admin.enviar("PATCH", rotaPromocao(cidadaoId), null), 403);
        assertThat(perfilDoCidadao()).isEqualTo("CIDADAO");
    }

    @Test
    void exigeAutenticacaoECsrf() {
        var anonimo = anonimo();
        anonimo.csrf();
        esperar(anonimo.enviar("PATCH", rotaPromocao(cidadaoId), null), 401);
        esperar(admin.enviar("PATCH", rotaPromocao(cidadaoId), null, false, Map.of()), 403);
        assertThat(perfilDoCidadao()).isEqualTo("CIDADAO");
    }

    @Test
    void rejeitaEmailInvalidoEUsuarioInexistenteOuInativo() {
        esperar(admin.enviar("POST", BUSCA, Map.of("email", "invalido")), 400);
        esperar(admin.enviar("POST", BUSCA, Map.of("email", "inexistente@example.com")), 404);
        esperar(admin.enviar("PATCH", rotaPromocao(99999999), null), 404);

        db.update("update usuarios set ativo=false where id=?", cidadaoId);
        assertThat(objeto(esperar(admin.enviar("POST", BUSCA, Map.of("email", EMAIL)), 200)))
                .containsEntry("ativo", false);
        esperar(admin.enviar("PATCH", rotaPromocao(cidadaoId), null), 409);
        assertThat(perfilDoCidadao()).isEqualTo("CIDADAO");
    }

    private String rotaPromocao(long id) {
        return "/usuarios/administracao/" + id + "/promover";
    }

    private String perfilDoCidadao() {
        return db.queryForObject("select perfil from usuarios where id=?", String.class, cidadaoId);
    }
}
