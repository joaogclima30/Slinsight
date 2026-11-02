package io.github.joaogclima30.slinsight.localizacao.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record BuscaEnderecoDetalhadoRequest(
        @NotBlank(message = "Informe a rua da ocorrência")
        @Size(max = 100) String logradouro,
        @Size(max = 20) String numero,
        @NotBlank(message = "Informe o bairro da ocorrência")
        @Size(max = 60) String bairro,
        @NotBlank(message = "Selecione o município")
        @Pattern(regexp = "^(São Luís|São José de Ribamar|Paço do Lumiar|Raposa)$")
        String municipio,
        @NotBlank(message = "Informe o CEP da ocorrência")
        @Pattern(regexp = "[0-9]{8}", message = "O CEP deve conter oito números")
        String cep) {

    public BuscaEnderecoDetalhadoRequest {
        logradouro = logradouro == null ? null : logradouro.strip();
        numero = numero == null ? "" : numero.strip();
        bairro = bairro == null ? null : bairro.strip();
        municipio = municipio == null ? null : municipio.strip();
        cep = cep == null ? null : cep.strip().replace("-", "");
    }

    public BuscaEnderecoRequest pesquisa() {
        String rua = numero.isBlank() ? logradouro : numero + " " + logradouro;
        return new BuscaEnderecoRequest(rua + ", " + bairro, municipio);
    }
}
