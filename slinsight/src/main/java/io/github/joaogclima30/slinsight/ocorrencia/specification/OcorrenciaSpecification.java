package io.github.joaogclima30.slinsight.ocorrencia.specification;

import io.github.joaogclima30.slinsight.ocorrencia.model.Ocorrencia;
import io.github.joaogclima30.slinsight.ocorrencia.model.StatusOcorrencia;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.text.Normalizer;
import java.util.Locale;
import java.util.ArrayList;
import java.util.List;

public final class OcorrenciaSpecification {

    private OcorrenciaSpecification() {
    }

    public static Specification<Ocorrencia> comFiltros(Long usuarioId, Long categoriaId, StatusOcorrencia status) {
        return comFiltros(usuarioId, categoriaId, status, null);
    }

    public static Specification<Ocorrencia> comFiltros(Long usuarioId, Long categoriaId, StatusOcorrencia status, String busca) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> condicoes = new ArrayList<>();

            if (usuarioId != null) {
                condicoes.add(criteriaBuilder.equal(
                        root.get("usuario").get("id"),
                        usuarioId));
            }

            if (categoriaId != null) {
                condicoes.add(criteriaBuilder.equal(
                        root.get("categoria").get("id"),
                        categoriaId));
            }

            if (status != null) {
                condicoes.add(criteriaBuilder.equal(
                        root.get("status"),
                        status));
            }

            if (busca != null && !busca.isBlank()) {
                String termo = Normalizer.normalize(busca.strip(), Normalizer.Form.NFD)
                        .replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT);
                // O translate também remove marcas combinantes de títulos em Unicode decomposto.
                var titulo = criteriaBuilder.function("translate", String.class,
                        criteriaBuilder.lower(root.get("titulo")),
                        criteriaBuilder.literal("áàâãäéèêëíìîïóòôõöúùûüç̧̀́̂̃̈"),
                        criteriaBuilder.literal("aaaaaeeeeiiiiooooouuuuc"));
                String literal = termo.replace("!", "!!").replace("%", "!%").replace("_", "!_");
                Predicate porTitulo = criteriaBuilder.like(titulo, "%" + literal + "%", '!');
                Long protocolo = protocolo(termo);
                condicoes.add(protocolo == null ? porTitulo : criteriaBuilder.or(
                        porTitulo, criteriaBuilder.equal(root.get("id"), protocolo)));
            }

            return criteriaBuilder.and(
                    condicoes.toArray(new Predicate[0]));
        };
    }
    private static Long protocolo(String termo) {
        if (!termo.matches("#?[0-9]+")) return null;
        try {
            long id = Long.parseLong(termo.startsWith("#") ? termo.substring(1) : termo);
            return id > 0 ? id : null;
        } catch (NumberFormatException ignorado) {
            return null;
        }
    }
}
