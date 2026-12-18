package io.github.joaogclima30.slinsight.localizacao.service;

import io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoRequest;
import io.github.joaogclima30.slinsight.localizacao.dto.EnderecoEncontradoResponse;
import io.github.joaogclima30.slinsight.localizacao.geo.AreaAtendimento;
import io.github.joaogclima30.slinsight.localizacao.geocodificacao.CacheGeocodificacao;
import io.github.joaogclima30.slinsight.localizacao.geocodificacao.ClienteNominatim;
import io.github.joaogclima30.slinsight.usuario.service.UsuarioAutenticadoService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.validation.annotation.Validated;
import io.github.joaogclima30.slinsight.localizacao.geocodificacao.NomeLogradouro;

import java.util.List;
import java.util.Locale;
import java.text.Normalizer;
import io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoDetalhadoRequest;

@Service
@Validated
@RequiredArgsConstructor
public class BuscaEnderecoService {

    private final UsuarioAutenticadoService usuarioAutenticadoService;
    private final CacheGeocodificacao cache;
    private final ClienteNominatim cliente;
    private final AreaAtendimento areaAtendimento;
    private final CepService cepService;

    public List<EnderecoEncontradoResponse> buscar(@NotNull @Valid BuscaEnderecoRequest pesquisa) {
        usuarioAutenticadoService.buscar();
        var resultadoSalvo = cache.buscar(pesquisa);

        if (resultadoSalvo.isPresent()) {
            return resultadoSalvo.get();
        }

        List<EnderecoEncontradoResponse> resultados = cliente.buscar(pesquisa).stream().filter(endereco ->
                                areaAtendimento.contemNoMunicipio(
                                        pesquisa.municipio(),
                                        endereco.latitude().doubleValue(),
                                        endereco.longitude().doubleValue())).map(endereco ->
                                new EnderecoEncontradoResponse(
                                        endereco.identificador(),
                                        endereco.endereco(),
                                        pesquisa.municipio(),
                                        endereco.latitude(),
                                        endereco.longitude())).toList();

        cache.armazenar(pesquisa, resultados);

        return resultados;
    }

    public List<EnderecoEncontradoResponse> buscarDetalhado(
            @NotNull @Valid BuscaEnderecoDetalhadoRequest endereco) {
        usuarioAutenticadoService.buscar();
        var postal = cepService.buscar(endereco.cep());
        if (!postal.municipio().equals(endereco.municipio())
                || (!postal.logradouro().isBlank()
                    && !normalizarRua(postal.logradouro()).equals(normalizarRua(endereco.logradouro())))
                || (!postal.bairro().isBlank()
                    && !normalizar(postal.bairro()).equals(normalizar(endereco.bairro())))) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "O endereço não corresponde ao CEP. Consulte o CEP novamente e confira os campos.");
        }
        var pesquisa = endereco.pesquisa();
        var chave = new BuscaEnderecoRequest("cep-v3:" + endereco.cep() + ":" + pesquisa.texto(), pesquisa.municipio());
        var salvo = cache.buscar(chave);
        if (salvo.isPresent()) return salvo.get();

        String logradouro = postal.logradouro().isBlank()
                ? endereco.logradouro()
                : postal.logradouro();
        String bairro = postal.bairro().isBlank()
                ? endereco.bairro()
                : postal.bairro();
        String cep = endereco.cep();
        String cepFormatado = cep.substring(0, 5) + "-" + cep.substring(5);
        String enderecoPostal = logradouro + ", " + bairro + ", "
                + postal.municipio() + " - MA, CEP " + cepFormatado;

        var resultados = cliente.buscarPorEndereco(endereco).stream()
                .filter(item -> correspondeAoEndereco(item, endereco))
                .filter(item -> areaAtendimento.contemNoMunicipio(endereco.municipio(),
                        item.latitude().doubleValue(), item.longitude().doubleValue()))
                .map(item -> {
                    String numeroRetornado = item.componentes().get("house_number");
                    boolean numeroLocalizado = !endereco.numero().isBlank()
                            && numeroRetornado != null
                            && !numeroRetornado.isBlank()
                            && normalizar(numeroRetornado).equals(normalizar(endereco.numero()));

                    String rotulo = numeroLocalizado
                            ? logradouro + ", " + endereco.numero() + ", " + bairro + ", "
                              + postal.municipio() + " - MA, CEP " + cepFormatado
                            : enderecoPostal;

                    return new EnderecoEncontradoResponse(
                            item.identificador(),
                            rotulo,
                            endereco.municipio(),
                            item.latitude(),
                            item.longitude(),
                            numeroLocalizado);
                })
                .toList();
        cache.armazenar(chave, resultados);
        return resultados;
    }

    private boolean correspondeAoEndereco(ClienteNominatim.EnderecoProvedor item,
                                         BuscaEnderecoDetalhadoRequest pedido) {
        var partes = item.componentes();
        boolean rua = List.of("road", "pedestrian", "footway", "path", "cycleway")
                .stream().map(partes::get)
                .anyMatch(nome -> normalizarRua(nome).equals(normalizarRua(pedido.logradouro())));
        boolean bairro = List.of("suburb", "neighbourhood", "quarter", "city_district")
                .stream().map(partes::get)
                .anyMatch(nome -> normalizar(nome).equals(normalizar(pedido.bairro())));
        String numero = partes.get("house_number");
        boolean numeroCompativel = pedido.numero().isBlank() || numero == null
                || normalizar(numero).equals(normalizar(pedido.numero()));
        return rua && bairro && numeroCompativel;
    }

    private String normalizarRua(String valor) {
        return NomeLogradouro.normalizar(valor);
    }

    private String normalizar(String valor) {
        if (valor == null) return "";
        return Normalizer.normalize(valor, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", " ").strip();
    }
}