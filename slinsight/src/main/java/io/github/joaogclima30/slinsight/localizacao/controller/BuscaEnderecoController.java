package io.github.joaogclima30.slinsight.localizacao.controller;

import io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoRequest;
import io.github.joaogclima30.slinsight.localizacao.dto.EnderecoEncontradoResponse;
import io.github.joaogclima30.slinsight.localizacao.service.BuscaEnderecoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import io.github.joaogclima30.slinsight.localizacao.dto.BuscaEnderecoDetalhadoRequest;

@RestController
@RequestMapping("/localizacoes")
@RequiredArgsConstructor
public class BuscaEnderecoController {

    private final BuscaEnderecoService service;
    private final io.github.joaogclima30.slinsight.localizacao.service.CepService cepService;

    @GetMapping("/cep/{cep}")
    public ResponseEntity<io.github.joaogclima30.slinsight.localizacao.dto.EnderecoCepResponse> consultarCep(
            @org.springframework.web.bind.annotation.PathVariable String cep) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(cepService.buscar(cep));
    }

    @GetMapping("/buscar-endereco")
    public ResponseEntity<List<EnderecoEncontradoResponse>> buscar(@Valid @ModelAttribute BuscaEnderecoRequest pesquisa) {
        var resultados = service.buscar(pesquisa);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(resultados);
    }

    @GetMapping("/buscar-endereco-detalhado")
    public ResponseEntity<List<EnderecoEncontradoResponse>> buscarDetalhado(
            @Valid @ModelAttribute BuscaEnderecoDetalhadoRequest pesquisa) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(service.buscarDetalhado(pesquisa));
    }
}