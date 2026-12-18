package io.github.joaogclima30.slinsight.usuario.dto;

import io.github.joaogclima30.slinsight.usuario.model.PerfilUsuario;

public record UsuarioAdministracaoResponse(
        Long id,
        String nome,
        String email,
        PerfilUsuario perfil,
        Boolean ativo
) {
}
