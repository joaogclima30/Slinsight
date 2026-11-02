package io.github.joaogclima30.slinsight.localizacao.geocodificacao;

import io.github.joaogclima30.slinsight.localizacao.dto.EnderecoCepResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class ClienteViaCep {
    private final URI baseUrl;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .followRedirects(HttpClient.Redirect.NEVER).build();
    private final JsonMapper mapper = new JsonMapper();
    private final Map<String, Entrada> cache = new LinkedHashMap<>(16, 0.75f, true);
    private static final long VALIDADE = Duration.ofHours(1).toNanos();

    public ClienteViaCep(@Value("${cep.base-url:https://viacep.com.br}") URI baseUrl) {
        if (baseUrl == null || baseUrl.getHost() == null
                || !("https".equalsIgnoreCase(baseUrl.getScheme()) || "http".equalsIgnoreCase(baseUrl.getScheme()))
                || baseUrl.getUserInfo() != null || baseUrl.getQuery() != null || baseUrl.getFragment() != null) {
            throw new IllegalArgumentException("URL do serviço de CEP inválida");
        }
        this.baseUrl = baseUrl;
    }

    public synchronized EnderecoCepResponse buscar(String entrada) {
        String cep = entrada == null ? "" : entrada.strip().replace("-", "");
        if (!cep.matches("[0-9]{8}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um CEP com oito números");
        }
        var salvo = cache.get(cep);
        if (salvo != null && System.nanoTime() - salvo.instante() < VALIDADE) return salvo.endereco();
        cache.remove(cep);

        String base = baseUrl.toString().replaceAll("/+$", "");
        var pedido = HttpRequest.newBuilder(URI.create(base + "/ws/" + cep + "/json/"))
                .timeout(Duration.ofSeconds(8)).header("Accept", "application/json")
                .header("User-Agent", "SLInsight/0.1").GET().build();
        try {
            var resposta = http.send(pedido, HttpResponse.BodyHandlers.ofString());
            if (resposta.statusCode() == 429 || resposta.statusCode() == 503) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                        "O serviço de CEP está ocupado. Tente novamente.");
            }
            if (resposta.statusCode() != 200) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "O serviço de CEP não concluiu a consulta");
            }
            var endereco = interpretar(cep, resposta.body());
            cache.put(cep, new Entrada(endereco, System.nanoTime()));
            if (cache.size() > 256) cache.remove(cache.keySet().iterator().next());
            return endereco;
        } catch (HttpTimeoutException erro) {
            throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, "A consulta do CEP demorou demais", erro);
        } catch (IOException erro) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Não foi possível consultar o CEP", erro);
        } catch (InterruptedException erro) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "A consulta do CEP foi interrompida", erro);
        }
    }

    private EnderecoCepResponse interpretar(String cep, String corpo) {
        Map<?, ?> dados;
        try {
            dados = mapper.readValue(corpo, Map.class);
        } catch (RuntimeException erro) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "O serviço de CEP retornou dados inválidos", erro);
        }
        if (dados != null && (Boolean.TRUE.equals(dados.get("erro")) || "true".equals(dados.get("erro")))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "CEP não encontrado. Confira os oito números.");
        }
        if (dados == null || !cep.equals(texto(dados, "cep").replace("-", ""))
                || texto(dados, "localidade").isBlank() || !texto(dados, "uf").matches("[A-Z]{2}")
                || !texto(dados, "ibge").matches("[0-9]{7}")) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "O serviço de CEP retornou um endereço incompleto");
        }
        return new EnderecoCepResponse(cep, texto(dados, "logradouro"), texto(dados, "bairro"),
                texto(dados, "localidade"), texto(dados, "uf"), texto(dados, "ibge"));
    }

    private String texto(Map<?, ?> dados, String campo) {
        return dados.get(campo) instanceof String valor ? valor.strip() : "";
    }

    private record Entrada(EnderecoCepResponse endereco, long instante) { }
}
