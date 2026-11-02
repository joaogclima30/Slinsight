package io.github.joaogclima30.slinsight.localizacao.service;

import io.github.joaogclima30.slinsight.localizacao.dto.EnderecoCepResponse;
import io.github.joaogclima30.slinsight.localizacao.geocodificacao.ClienteViaCep;
import io.github.joaogclima30.slinsight.usuario.service.UsuarioAutenticadoService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class CepService {
    private final UsuarioAutenticadoService usuarioAutenticadoService;
    private final ClienteViaCep cliente;
    private static final Map<String, String> MUNICIPIOS = Map.of(
            "2111300", "São Luís", "2111201", "São José de Ribamar",
            "2107506", "Paço do Lumiar", "2109452", "Raposa");

    public EnderecoCepResponse buscar(String cep) {
        usuarioAutenticadoService.buscar();
        String normalizado = cep == null ? "" : cep.strip().replace("-", "");
        if (!normalizado.matches("[0-9]{8}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um CEP com oito números");
        }
        var endereco = cliente.buscar(normalizado);
        String municipio = MUNICIPIOS.get(endereco.codigoIbge());
        if (!"MA".equals(endereco.uf()) || municipio == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Este CEP está fora de São Luís, São José de Ribamar, Paço do Lumiar e Raposa");
        }
        return new EnderecoCepResponse(endereco.cep(), endereco.logradouro(), endereco.bairro(),
                municipio, endereco.uf(), endereco.codigoIbge());
    }
}
