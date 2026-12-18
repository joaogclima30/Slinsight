package io.github.joaogclima30.slinsight.localizacao.geocodificacao;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import io.github.joaogclima30.slinsight.config.GeocodificacaoProperties;
import io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoRequest;
import io.github.joaogclima30.slinsight.localizacao.geo.AreaAtendimento;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
@RequiredArgsConstructor
public class ClienteNominatim {

    private final GeocodificacaoProperties properties;
    private final AreaAtendimento areaAtendimento;
    private final LimitadorGeocodificacao limitador;

    private final JsonMapper mapper = new JsonMapper();

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();

    public List<EnderecoProvedor> buscar(BuscaEnderecoRequest pesquisa) {
        return limitador.executar(() -> consultarProvedor(pesquisa));
    }

    public List<EnderecoProvedor> buscarPorEndereco(
            io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoDetalhadoRequest pesquisa) {
        return limitador.executar(() -> consultar(montarUriEndereco(pesquisa)));
    }

    private List<EnderecoProvedor> consultarProvedor(BuscaEnderecoRequest pesquisa) {
        return consultar(montarUri(pesquisa));
    }

    private List<EnderecoProvedor> consultar(URI uri) {
        var requisicao = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofSeconds(8))
                .header("Accept", "application/json")
                .header("Accept-Language", "pt-BR")
                .header("User-Agent", properties.getUserAgent())
                .GET()
                .build();

        try {
            var resposta = http.send(requisicao, HttpResponse.BodyHandlers.ofString());

            if (resposta.statusCode() == 429 || resposta.statusCode() == 503) {
                throw new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "O serviço de endereços está ocupado. Tente novamente mais tarde.");
            }

            if (resposta.statusCode() != 200) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "O serviço de endereços não concluiu a pesquisa.");
            }

            return interpretar(resposta.body());

        } catch (HttpTimeoutException exception) {
            throw new ResponseStatusException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "A busca de endereços demorou demais. Tente novamente.", exception);
        } catch (IOException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Não foi possível conectar ao serviço de endereços.", exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "A busca de endereços foi interrompida.", exception);
        }
    }

    private URI montarUri(BuscaEnderecoRequest pesquisa) {
        var limites = areaAtendimento.limites();

        String viewbox =
                limites.longitudeMinima().toPlainString() + ","
                        + limites.latitudeMaxima().toPlainString() + ","
                        + limites.longitudeMaxima().toPlainString() + ","
                        + limites.latitudeMinima().toPlainString();

        String texto = pesquisa.texto() + ", " + pesquisa.municipio() + ", Maranhão, Brasil";

        return UriComponentsBuilder
                .fromUri(properties.getBaseUrl())
                .pathSegment("search")
                .queryParam("q", "{texto}")
                .queryParam("format", "jsonv2")
                .queryParam("addressdetails", "1")
                .queryParam("countrycodes", "br")
                .queryParam("viewbox", viewbox)
                .queryParam("bounded", "1")
                .queryParam("limit", "5")
                .encode()
                .buildAndExpand(Map.of("texto", texto))
                .toUri();
    }

    private URI montarUriEndereco(
            io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoDetalhadoRequest pesquisa) {
        var limites = areaAtendimento.limites();
        String viewbox = limites.longitudeMinima() + "," + limites.latitudeMaxima() + ","
                + limites.longitudeMaxima() + "," + limites.latitudeMinima();
        String logradouro = NomeLogradouro.paraBusca(pesquisa.logradouro());
        String rua = pesquisa.numero().isBlank()
                ? logradouro
                : pesquisa.numero() + " " + logradouro;
        return UriComponentsBuilder.fromUri(properties.getBaseUrl()).pathSegment("search")
                .queryParam("street", "{rua}").queryParam("city", "{cidade}")
                .queryParam("state", "Maranhão")
                .queryParam("format", "jsonv2").queryParam("addressdetails", "1")
                .queryParam("countrycodes", "br").queryParam("viewbox", viewbox)
                .queryParam("bounded", "1").queryParam("limit", "5")
                .encode()
                .buildAndExpand(Map.of("rua", rua, "cidade", pesquisa.municipio()))
                .toUri();
    }

    private List<EnderecoProvedor> interpretar(String corpo) {
        try {var itens = mapper.readValue(corpo, RespostaNominatim[].class);

            if (itens == null || itens.length > 5) {throw new IllegalArgumentException("Quantidade de resultados inesperada");
            }

            return Arrays.stream(itens).map(this::converter).toList();

        } catch (RuntimeException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "O serviço de endereços retornou dados inválidos.", exception);
        }
    }

    private EnderecoProvedor converter(RespostaNominatim item) {
        if (item == null
                || item.tipo() == null
                || !Set.of("node", "way", "relation").contains(item.tipo())
                || item.id() == null
                || item.id() <= 0
                || item.endereco() == null
                || item.endereco().isBlank()
                || item.latitude() == null
                || item.longitude() == null) {

            throw new IllegalArgumentException("Resultado de endereço incompleto");
        }

        var latitude = new BigDecimal(item.latitude());
        var longitude = new BigDecimal(item.longitude());

        if (latitude.abs().compareTo(BigDecimal.valueOf(90)) > 0
                || longitude.abs().compareTo(BigDecimal.valueOf(180)) > 0) {

            throw new IllegalArgumentException("Coordenadas do provedor inválidas");
        }

        return new EnderecoProvedor(
                item.tipo() + ":" + item.id(),
                item.endereco(),
                latitude,
                longitude,
                item.componentes() == null ? Map.of() : Map.copyOf(item.componentes()));
    }

    public record EnderecoProvedor(String identificador, String endereco,
                                   BigDecimal latitude, BigDecimal longitude,
                                   Map<String, String> componentes) {
        public EnderecoProvedor(String identificador, String endereco,
                               BigDecimal latitude, BigDecimal longitude) {
            this(identificador, endereco, latitude, longitude, Map.of());
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record RespostaNominatim(
            @JsonProperty("osm_type") String tipo,
            @JsonProperty("osm_id") Long id,
            @JsonProperty("display_name") String endereco,
            @JsonProperty("lat") String latitude,
            @JsonProperty("lon") String longitude,
            @JsonProperty("address") Map<String, String> componentes
    ) {
    }
}