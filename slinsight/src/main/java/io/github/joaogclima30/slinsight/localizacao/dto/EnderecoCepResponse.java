package io.github.joaogclima30.slinsight.localizacao.dto;

public record EnderecoCepResponse(String cep, String logradouro, String bairro,
                                  String municipio, String uf, String codigoIbge) {
}
