package io.github.joaogclima30.slinsight.ocorrencia.service;

import io.github.joaogclima30.slinsight.ocorrencia.dto.AreaMapaRequest;
import io.github.joaogclima30.slinsight.ocorrencia.dto.RegiaoOcorrenciaResponse;
import io.github.joaogclima30.slinsight.ocorrencia.mapa.AgrupadorOcorrenciasMapa;
import io.github.joaogclima30.slinsight.ocorrencia.mapa.GradeGeografica;
import io.github.joaogclima30.slinsight.ocorrencia.repository.OcorrenciaRepository;
import io.github.joaogclima30.slinsight.usuario.service.UsuarioAutenticadoService;
import jakarta.validation.Validator;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import io.github.joaogclima30.slinsight.localizacao.geo.AreaAtendimento;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OcorrenciaMapaService {

    private final OcorrenciaRepository repository;
    private final AgrupadorOcorrenciasMapa agrupador;
    private final UsuarioAutenticadoService usuarioAutenticadoService;
    private final Validator validator;
    private final AreaAtendimento areaAtendimento;

    public List<RegiaoOcorrenciaResponse> consultar(AreaMapaRequest area) {
        usuarioAutenticadoService.buscar();
        validarArea(area);
        var limites = GradeGeografica.expandirArea(area);
        var cobertura = areaAtendimento.limites();

        var latitudeMinima = limites.latitudeMinima()
                .max(cobertura.latitudeMinima());

        var latitudeMaxima = limites.latitudeMaxima()
                .min(cobertura.latitudeMaxima());

        var longitudeMinima = limites.longitudeMinima()
                .max(cobertura.longitudeMinima());

        var longitudeMaxima = limites.longitudeMaxima()
                .min(cobertura.longitudeMaxima());

        if (latitudeMinima.compareTo(latitudeMaxima) > 0 || longitudeMinima.compareTo(longitudeMaxima) > 0) {
            return List.of();
        }

        var pontos = repository.buscarParaMapa(latitudeMinima, latitudeMaxima, longitudeMinima, longitudeMaxima);

        var pontosAtendidos = pontos.stream().filter(ponto -> areaAtendimento.contem(ponto.getLatitude().doubleValue(),
                        ponto.getLongitude().doubleValue())).toList();

        var regioes = agrupador.agrupar(pontosAtendidos);

        return regioes.stream().filter(regiao ->
                {var celula = GradeGeografica.localizar(regiao.latitudeCentro(), regiao.longitudeCentro());
                    return celula.intersecta(area);}).toList();
    }

    private void validarArea(AreaMapaRequest area) {
        if (area == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A área do mapa é obrigatória");
        }

        var violacoes = validator.validate(area);

        if (!violacoes.isEmpty()) {
            String mensagem = violacoes.stream()
                    .map(violacao -> violacao.getMessage())
                    .distinct()
                    .sorted()
                    .collect(Collectors.joining("; "));

            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
        }
    }
}