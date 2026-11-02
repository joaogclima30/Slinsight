package io.github.joaogclima30.slinsight.localizacao.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record BuscaEnderecoRequest(

        @NotBlank(message = "Informe o endereço que deseja buscar")
        @Size(
                min = 3,
                max = 200,
                message = "A pesquisa deve ter entre 3 e 200 caracteres"
        )
        String texto,

        @NotBlank(message = "Selecione o município da pesquisa")
        @Pattern(
                regexp = "^(São Luís|São José de Ribamar|Paço do Lumiar|Raposa)$",
                message = "Selecione um dos quatro municípios atendidos"
        )
        String municipio

) {

    public BuscaEnderecoRequest {
        texto = texto == null ? null : texto.strip();
        municipio = municipio == null ? null : municipio.strip();
    }
}