package io.github.joaogclima30.slinsight.ocorrencia.repository;

import io.github.joaogclima30.slinsight.ocorrencia.model.Ocorrencia;
import io.github.joaogclima30.slinsight.ocorrencia.model.StatusOcorrencia;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import io.github.joaogclima30.slinsight.ocorrencia.repository.projection.OcorrenciaMapaProjection;

import java.math.BigDecimal;
import io.github.joaogclima30.slinsight.ocorrencia.dto.PontoOcorrenciaResponse;
import java.util.List;
import java.util.Optional;

public interface OcorrenciaRepository
        extends JpaRepository<Ocorrencia, Long>,
        JpaSpecificationExecutor<Ocorrencia> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Ocorrencia o where o.id = :id")
    Optional<Ocorrencia> buscarPorIdParaAtualizar(@Param("id") Long id);

    Page<Ocorrencia> findByUsuario_Id(Long usuarioId, Pageable pageable);

    Page<Ocorrencia> findByCategoria_Id(Long categoriaId, Pageable pageable);

    Page<Ocorrencia> findByStatus(StatusOcorrencia status, Pageable pageable);


    @Query("""
            select
            l.latitude as latitude,
            l.longitude as longitude,
            c.id as categoriaId,
            c.nome as categoriaNome,
            o.status as status
        from Ocorrencia o
        join o.localizacao l
        join o.categoria c
        where l.latitude >= :latitudeMinima
          and l.latitude <= :latitudeMaxima
          and l.longitude >= :longitudeMinima
          and l.longitude <= :longitudeMaxima""")
    List<OcorrenciaMapaProjection> buscarParaMapa(@Param("latitudeMinima") BigDecimal latitudeMinima,
                                                  @Param("latitudeMaxima") BigDecimal latitudeMaxima,
                                                  @Param("longitudeMinima") BigDecimal longitudeMinima,
                                                  @Param("longitudeMaxima") BigDecimal longitudeMaxima);
    @Query("""
            select new io.github.joaogclima30.slinsight.ocorrencia.dto.PontoOcorrenciaResponse(
                o.id, l.latitude, l.longitude, l.cidade, c.id, c.nome, o.status, o.criadoEm
            )
            from Ocorrencia o join o.localizacao l join o.categoria c
            where o.criadoEm >= :inicio and o.criadoEm < :fim
            order by o.id
            """)
    List<PontoOcorrenciaResponse> buscarPontosExatos(
            @Param("inicio") java.time.Instant inicio,
            @Param("fim") java.time.Instant fim);

}
