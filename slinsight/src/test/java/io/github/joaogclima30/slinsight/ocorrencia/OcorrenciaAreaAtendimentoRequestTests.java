package io.github.joaogclima30.slinsight.ocorrencia;

import io.github.joaogclima30.slinsight.suporte.RequestSpecSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertAll;

@DisplayName("describe cobertura territorial na criação de ocorrências")
class OcorrenciaAreaAtendimentoRequestTests extends RequestSpecSupport {

    private Cliente cidadao;
    private Cliente admin;

    private long cidadaoId;
    private long adminId;
    private long categoriaId;

    @BeforeEach
    void preparar() {
        cidadaoId = usuario("cidadao@example.com", "CIDADAO");
        adminId = usuario("admin@example.com", "ADMIN");

        cidadao = login("cidadao@example.com");
        admin = login("admin@example.com");

        categoriaId = categoria(admin);
    }

    @ParameterizedTest(
            name = "quando perfil={0}, localização={1} e idempotência={2}, então rejeita sem persistir"
    )
    @CsvSource({
            "CIDADAO, SEM_COORDENADAS, false",
            "CIDADAO, SEM_COORDENADAS, true",
            "CIDADAO, FORA_DA_REGIAO, false",
            "CIDADAO, FORA_DA_REGIAO, true",
            "ADMIN, SEM_COORDENADAS, false",
            "ADMIN, SEM_COORDENADAS, true",
            "ADMIN, FORA_DA_REGIAO, false",
            "ADMIN, FORA_DA_REGIAO, true"
    })
    void deveRejeitarLocalizacaoAntigaInadequada(
            String perfil,
            String caso,
            boolean usarIdempotencia
    ) {
        boolean administrador = perfil.equals("ADMIN");

        Cliente cliente = administrador ? admin : cidadao;
        long autorId = administrador ? adminId : cidadaoId;

        BigDecimal latitude = caso.equals("SEM_COORDENADAS")
                ? null
                : new BigDecimal("-23.550520");

        BigDecimal longitude = caso.equals("SEM_COORDENADAS")
                ? null
                : new BigDecimal("-46.633308");

        // Simula um registro anterior à validação territorial.
        // Pertence ao solicitante para não esbarrar na regra de propriedade.
        Long localizacaoId = db.queryForObject(
                """
                insert into localizacoes
                    (autor_id, cidade, uf, latitude, longitude)
                values (?, ?, ?, ?, ?)
                returning id
                """,
                Long.class,
                autorId,
                "São Luís",
                "MA",
                latitude,
                longitude
        );

        Map<String, String> headers = usarIdempotencia
                ? Map.of(
                "Idempotency-Key",
                UUID.randomUUID().toString()
        )
                : Map.of();

        var resposta = cliente.enviar(
                "POST",
                "/ocorrencias/criar",
                denuncia(categoriaId, localizacaoId),
                true,
                headers
        );

        assertAll(
                () -> esperar(resposta, 400),
                () -> assertThat(contar("ocorrencias")).isZero(),
                () -> assertThat(contar("historico_status")).isZero(),
                () -> assertThat(contar("ocorrencia_idempotencia")).isZero(),
                () -> assertThat(contar("localizacoes")).isEqualTo(1)
        );
    }

    @ParameterizedTest(
            name = "quando a localização pertence a {0}, então cria a ocorrência"
    )
    @CsvSource({
            "São Luís, -2.636265, -44.272003",
            "São José de Ribamar, -2.581532, -44.138621",
            "Paço do Lumiar, -2.504777, -44.118939",
            "Raposa, -2.444845, -44.090421"
    })
    void deveCriarDentroDaCobertura(
            String municipio,
            String latitude,
            String longitude
    ) {
        var localizacao = esperar(
                cidadao.enviar(
                        "POST",
                        "/localizacoes",
                        Map.of(
                                "cidade", municipio,
                                "uf", "MA",
                                "latitude", new BigDecimal(latitude),
                                "longitude", new BigDecimal(longitude)
                        )
                ),
                201
        );

        var criada = esperar(
                cidadao.enviar(
                        "POST",
                        "/ocorrencias/criar",
                        denuncia(categoriaId, id(localizacao))
                ),
                201
        );

        assertThat(objeto(criada))
                .containsEntry("status", "ABERTA");

        assertThat(
                ((Number) objeto(criada).get("usuarioId")).longValue()
        ).isEqualTo(cidadaoId);

        assertThat(contar("ocorrencias")).isEqualTo(1);
        assertThat(contar("historico_status")).isEqualTo(1);
    }
}