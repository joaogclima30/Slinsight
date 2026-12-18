package io.github.joaogclima30.slinsight.ocorrencia.controller;

import io.github.joaogclima30.slinsight.ocorrencia.dto.PontoOcorrenciaResponse;
import io.github.joaogclima30.slinsight.ocorrencia.repository.OcorrenciaRepository;
import io.github.joaogclima30.slinsight.usuario.service.UsuarioAutenticadoService;
import io.github.joaogclima30.slinsight.usuario.model.PerfilUsuario;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@RestController
@RequestMapping("/ocorrencias/administracao")
@RequiredArgsConstructor
public class OcorrenciaAdministracaoController {
    private final OcorrenciaRepository repository;
    private final UsuarioAutenticadoService autenticado;

    @GetMapping("/pontos")
    @Transactional(readOnly = true)
    public List<PontoOcorrenciaResponse> pontos(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim) {
        if (autenticado.buscar().getPerfil() != PerfilUsuario.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Acesso restrito a administradores");
        }
        if (inicio.getYear() < 1 || fim.getYear() > 9998 || fim.isBefore(inicio)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Período inválido");
        }
        var zona = ZoneId.of("America/Sao_Paulo");
        return repository.buscarPontosExatos(
                inicio.atStartOfDay(zona).toInstant(),
                fim.plusDays(1).atStartOfDay(zona).toInstant());
    }
}
